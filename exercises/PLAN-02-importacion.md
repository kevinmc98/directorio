# Plan del ejercicio 2: importación de contactos

## 1. Objetivo

Permitir que Coordinación cargue contactos en bloque desde:

1. El archivo `exercises/contactos.csv`.
2. Un archivo **Google CSV** exportado desde Google Contacts.

La importación debe:

- aceptar personas y empresas;
- conservar nombre, teléfono, email y dirección;
- evitar crear contactos duplicados;
- informar cuántas filas fueron importadas, omitidas o rechazadas;
- mantener el funcionamiento actual de creación, listado, detalle, edición y búsqueda.

## 2. Hallazgos del análisis

### 2.1. Archivo entregado

`exercises/contactos.csv` es un CSV UTF-8 válido con:

- 200 filas de datos;
- 148 personas;
- 52 empresas;
- columnas `tipo`, `nombres`, `apellidos`, `razon_social`, `telefono`,
  `email` y `direccion`;
- 29 contactos sin email;
- ningún contacto sin teléfono;
- ningún contacto sin dirección;
- ninguna fila exactamente repetida;
- dos números telefónicos repetidos entre contactos con nombres diferentes.

El parser debe respetar campos entre comillas porque algunas direcciones contienen
comas.

### 2.2. Diferencias con el modelo actual

- La tabla `contacts` no tiene una columna para dirección.
- El CSV no contiene cédula ni RUC.
- El formulario actual exige una identificación válida para toda creación y
  edición.
- La columna `identification` de SQLite permite `NULL`, por lo que técnicamente es
  posible importar registros históricos sin identificación.
- No existe soporte para `multipart/form-data` ni una dependencia para procesar
  CSV.
- `better-sqlite3` permite ejecutar toda la carga dentro de una transacción
  síncrona.

### 2.3. Estado de pruebas

Las pruebas unitarias de validación se ejecutan, pero el worktree todavía no tiene
su propio `node_modules`. Reutilizar el de otro worktree tampoco funciona con el
Node actual porque el binario nativo de `better-sqlite3` fue compilado para otra
versión de Node.

Antes de implementar y verificar será necesario ejecutar `npm install` dentro de
`directorio_secundario`.

## 3. Decisiones de alcance recomendadas

### 3.1. Integración con Google

La primera versión admitirá el archivo **Google CSV** que el usuario puede
exportar desde Google Contacts. La pantalla de importación incluirá instrucciones
breves para:

1. entrar a Google Contacts;
2. seleccionar Exportar;
3. elegir Google CSV;
4. cargar el archivo resultante en el directorio.

Esto cubre el traslado solicitado sin introducir autenticación externa ni guardar
tokens de acceso.

La conexión directa con Google People API queda fuera de esta primera versión.
Esa alternativa requiere configurar un proyecto de Google Cloud, OAuth 2.0,
consentimiento, almacenamiento seguro de tokens y lectura paginada mediante
`people.connections.list`.

Referencias:

- [Exportar, crear copias de seguridad o restaurar contactos](https://support.google.com/contacts/answer/7199294?hl=es)
- [Google People API: leer y administrar contactos](https://developers.google.com/people/v1/contacts)
- [`people.connections.list`](https://developers.google.com/people/api/rest/v1/people.connections/list)

### 3.2. Contactos importados sin identificación

El CSV entregado y los contactos de Google normalmente no incluyen una cédula o
RUC ecuatoriano. Rechazar esas filas haría imposible cumplir el ejercicio.

Se recomienda aplicar esta regla:

- la creación manual continúa exigiendo identificación válida;
- la importación permite `identification = NULL`;
- si una fuente futura incluye identificación, se valida con las reglas actuales;
- en listado y detalle se muestra `Pendiente` cuando la identificación no existe;
- al editar un contacto importado, una identificación vacía puede mantenerse,
  pero cualquier valor ingresado debe ser válido.

Esta es una excepción explícita para datos históricos. No se deben inventar
identificaciones.

### 3.3. Dirección

Se agregará `address TEXT` a `contacts`. El dato se incluirá también en:

- creación y edición manual;
- detalle del contacto;
- índice de búsqueda;
- mapeo de ambos formatos CSV.

No es necesario mostrar la dirección en la tabla principal para evitar ensanchar
demasiado el listado.

### 3.4. Carga parcial controlada

Una fila inválida no debe impedir cargar las demás. El proceso:

1. analiza y normaliza todas las filas;
2. clasifica cada una como válida, duplicada, conflictiva o inválida;
3. inserta las válidas en una sola transacción;
4. si ocurre un error de base de datos, revierte todas las inserciones;
5. muestra un resumen con el número de línea y motivo de cada fila no insertada.

## 4. Diseño funcional

### 4.1. Pantalla de importación

Agregar `GET /contacts/import` con:

- selector de archivo;
- formatos admitidos;
- límite de tamaño;
- explicación de cómo exportar desde Google;
- aviso sobre la identificación pendiente;
- botón `Importar contactos`.

Agregar un enlace `Importar contactos` junto a `Añadir contacto` en el índice.

### 4.2. Recepción del archivo

Agregar `POST /contacts/import` usando `multipart/form-data`.

Usar:

- `multer` con almacenamiento en memoria;
- límite recomendado de 2 MB;
- un solo archivo por solicitud;
- extensión `.csv`;
- rechazo claro de archivos vacíos, demasiado grandes o con formato no
  reconocido.

El contenido no se guardará en disco.

### 4.3. Formatos admitidos

#### CSV del ejercicio

| Columna CSV | Campo interno |
| --- | --- |
| `tipo` | `contact_type` (`persona` → `person`, `empresa` → `company`) |
| `nombres` | `first_names` |
| `apellidos` | `last_names` |
| `razon_social` | `company_name` |
| `telefono` | `phone` |
| `email` | `email` |
| `direccion` | `address` |

#### Google CSV

Detectar el formato por sus encabezados y tomar el primer valor disponible de los
campos numerados:

| Columna Google CSV | Campo interno |
| --- | --- |
| `First Name` / `Given Name` | `first_names` |
| `Last Name` / `Family Name` | `last_names` |
| `Organization Name` / `Organization 1 - Name` | `company_name` |
| `Phone 1 - Value`, `Phone 2 - Value`, etc. | primer `phone` no vacío |
| `E-mail 1 - Value`, `E-mail 2 - Value`, etc. | primer `email` no vacío |
| `Address 1 - Formatted` o campos equivalentes | primer `address` no vacío |

Reglas para determinar el tipo:

- si hay nombres o apellidos, importar como persona;
- si no hay nombre personal y existe organización, importar como empresa;
- si no existe ninguno de los dos, rechazar la fila.

La aplicación solo almacena un teléfono, un email y una dirección. En esta
versión se conservará el primer valor no vacío de cada grupo.

### 4.4. Normalización

Crear funciones reutilizables y deterministas para:

- eliminar BOM del encabezado;
- recortar espacios exteriores;
- colapsar espacios repetidos en nombres;
- comparar emails en minúsculas;
- comparar teléfonos usando solo dígitos;
- considerar `+593...` y su forma nacional `0...` equivalentes para detectar
  duplicados;
- comparar nombres sin distinguir mayúsculas, minúsculas ni tildes;
- conservar el texto original limpio para mostrarlo, sin convertir
  automáticamente empresas o acrónimos a título.

### 4.5. Validación de filas

Separar la validación de importación de `validateContactInput`, porque sus reglas
no son idénticas a las del formulario.

Cada fila debe cumplir:

- tipo reconocido;
- persona con al menos nombres o apellidos;
- empresa con razón social;
- al menos teléfono o email;
- email con formato válido cuando exista;
- identificación válida para el tipo cuando exista;
- campos limitados a longitudes razonables antes de llegar a SQLite.

Las filas inválidas se omiten y aparecen en el resultado con su línea y motivo.

### 4.6. Detección de duplicados

No se debe usar solo el nombre: el archivo contiene personas diferentes con el
mismo nombre. Tampoco se debe usar solo el teléfono: el archivo contiene dos
números compartidos por contactos con nombres diferentes.

Una fila será duplicada cuando coincida con un contacto existente o con una fila
anterior del mismo archivo por alguna de estas claves:

1. misma identificación no vacía;
2. mismo nombre normalizado y mismo email normalizado;
3. mismo nombre normalizado y mismo teléfono normalizado;
4. mismo email y mismo teléfono normalizados, aunque el nombre tenga una
   variación.

Donde `nombre` significa:

- `first_names + last_names` para persona;
- `company_name` para empresa.

Reglas adicionales:

- una coincidencia de identificación con nombres incompatibles se reporta como
  conflicto y no se inserta;
- compartir solamente email o teléfono con otro nombre no basta para declarar
  duplicado;
- las filas duplicadas se omiten, no actualizan ni mezclan automáticamente datos
  del contacto existente;
- importar dos veces el mismo archivo debe insertar cero contactos en la segunda
  ejecución.

La detección y la inserción deben formar parte de la misma transacción para que el
resultado sea consistente.

### 4.7. Resultado

Después de procesar, renderizar una vista con:

- nombre del archivo;
- filas leídas;
- contactos importados;
- duplicados omitidos;
- conflictos omitidos;
- filas inválidas;
- tabla de incidencias con línea, nombre y motivo;
- enlaces para volver al directorio o cargar otro archivo.

No mostrar contenido sin escapar proveniente del CSV.

## 5. Diseño técnico por capa

### Dependencias

Actualizar `package.json` y `package-lock.json`:

- `multer` para recibir archivos;
- `csv-parse` para interpretar CSV correctamente.

### Base de datos

Crear `db/migrations/003_add_contact_address.sql`:

```sql
ALTER TABLE contacts ADD COLUMN address TEXT;
```

No crear restricciones `UNIQUE` simples sobre teléfono o email porque pueden ser
compartidos y porque los valores existentes tienen formatos diferentes.

### Parser y servicio

Crear:

- `services/contactImport/csvParser.js`: lectura segura y detección de formato;
- `services/contactImport/mappers.js`: mapeo del CSV local y Google CSV;
- `services/contactImport/normalization.js`: claves canónicas;
- `services/contactImport/validation.js`: validación por fila;
- `services/contactImport/importContacts.js`: deduplicación, transacción y
  resumen.

Mantener el parser independiente de Express y SQLite para poder probarlo en forma
unitaria.

### Repositorio

Extender `repositories/contactsRepository.js` para:

- incluir `address` al crear y actualizar;
- incluir `address` en el índice Fuse;
- exponer los datos necesarios para construir las claves de duplicados;
- insertar un conjunto de contactos dentro de una transacción;
- invalidar el índice Fuse una sola vez al finalizar una carga exitosa.

No ejecutar una consulta completa por cada regla y cada fila. Cargar las claves
existentes una vez, mantener conjuntos en memoria durante el lote y usar
sentencias preparadas para insertar.

### Controlador y rutas

Agregar al controlador:

- `showImportForm`;
- `importContacts`.

Agregar las rutas `/contacts/import` antes de `/contacts/:id` para evitar que
Express interprete `import` como un identificador.

Inyectar el servicio de importación desde `app.js`, conservando el patrón factory
que ya usa la aplicación.

### Validación del CRUD

Extender `validation/contactInput.js` para aceptar una opción explícita como
`allowMissingIdentification`, con valor `false` por defecto:

- creación manual: `false`;
- edición de un contacto que ya fue importado sin identificación: `true`;
- si se recibe una identificación no vacía, siempre debe validarse;
- incluir `address` normalizada en los datos devueltos.

De esta forma la excepción de datos históricos no debilita accidentalmente la
creación manual.

### Vistas

Crear:

- `views/contacts/import.handlebars`;
- `views/contacts/import-result.handlebars`.

Actualizar:

- `views/contacts/index.handlebars`;
- `views/partials/contact-form.handlebars`;
- `views/contacts/show.handlebars`;
- `views/contacts/edit.handlebars` si necesita contexto para la excepción de
  identificación pendiente.

## 6. Orden de implementación

### Fase 1: entorno y modelo

1. Ejecutar `npm install` en el worktree.
2. Agregar las dependencias de carga y CSV.
3. Crear y probar la migración de `address`.
4. Integrar dirección en CRUD, detalle y búsqueda.

### Fase 2: núcleo de importación

1. Implementar normalización.
2. Implementar detección y mapeo de formatos.
3. Implementar validación de filas.
4. Implementar claves y clasificación de duplicados.
5. Implementar inserción transaccional y resumen.

### Fase 3: HTTP y vistas

1. Agregar middleware de archivo con límites.
2. Agregar rutas y acciones del controlador.
3. Crear formulario y vista de resultados.
4. Agregar acceso desde el índice.
5. Incluir instrucciones para exportar Google CSV.

### Fase 4: verificación

1. Ejecutar pruebas unitarias.
2. Ejecutar pruebas HTTP con base temporal.
3. Probar el archivo completo de 200 filas.
4. Reimportar el mismo archivo.
5. Probar manualmente un Google CSV pequeño.
6. Revisar escape HTML, límites y mensajes de error.

## 7. Plan de pruebas

### Parser y mapeo

- reconoce el CSV del ejercicio;
- reconoce Google CSV;
- admite BOM y finales de línea distintos;
- conserva direcciones con comas;
- rechaza encabezados desconocidos;
- rechaza CSV mal formado;
- selecciona el primer teléfono, email y dirección de Google;
- clasifica correctamente personas y empresas.

### Validación

- rechaza tipo desconocido;
- rechaza persona sin nombre;
- rechaza empresa sin razón social;
- rechaza fila sin teléfono ni email;
- permite identificación ausente en importación;
- valida identificación presente con las reglas ecuatorianas;
- reporta el número de línea correcto.

### Duplicados

- detecta identificación repetida;
- detecta email equivalente por mayúsculas y minúsculas cuando coincide el
  nombre;
- detecta teléfonos equivalentes con espacios, guiones y prefijo `+593`;
- detecta duplicados dentro del mismo archivo;
- detecta duplicados contra la base existente;
- no confunde dos contactos de nombre diferente que comparten teléfono;
- importar el mismo archivo dos veces no crea filas nuevas;
- un conflicto no actualiza el registro existente.

### Repositorio y transacción

- inserta todas las filas válidas;
- conserva dirección;
- revierte el lote ante un error de SQLite;
- invalida el índice de búsqueda después de importar;
- los contactos importados aparecen en listado, detalle y búsqueda.

### HTTP

- `GET /contacts/import` muestra el formulario;
- solicitud sin archivo devuelve `422`;
- archivo no CSV devuelve `422`;
- archivo demasiado grande devuelve `413`;
- carga válida muestra el resumen;
- carga mixta inserta las válidas y reporta las inválidas;
- los valores HTML del CSV se muestran escapados;
- todas las pruebas usan una base temporal, nunca `contacts.db`.

### Regresión

- creación y edición manual siguen validando cédula/RUC;
- listado distingue persona y empresa;
- detalle y búsqueda siguen funcionando;
- `npm test` termina sin fallos.

## 8. Criterios de aceptación

1. Desde la interfaz se puede cargar `exercises/contactos.csv`.
2. En una base vacía se procesan sus 200 filas sin perder dirección.
3. La pantalla informa importados, duplicados, conflictos e inválidos.
4. Volver a cargar el mismo archivo no crea copias.
5. Los contactos que ya existían antes de la carga tampoco se duplican.
6. Se puede cargar un Google CSV con personas y organizaciones.
7. Los contactos sin identificación quedan marcados como pendientes, no reciben
   valores inventados y siguen siendo visibles.
8. Un archivo inválido no causa un error 500 ni deja una carga parcialmente
   confirmada por un fallo de base de datos.
9. Las consultas continúan parametrizadas y los datos del CSV se escapan al
   renderizarse.
10. La suite completa pasa usando una base SQLite temporal.

## 9. Riesgos y límites conocidos

- Google puede agregar nuevas columnas a sus exportaciones. La detección debe
  depender de las columnas necesarias, no de una lista exacta completa.
- Un Google CSV puede contener varios teléfonos, emails o direcciones; el modelo
  actual solo conservará el primero.
- Sin identificación no existe una clave perfecta de persona. La política
  propuesta prioriza evitar falsos positivos y documenta los conflictos.
- No habrá sincronización continua con Google: cada actualización requiere una
  nueva exportación e importación.
- Una integración OAuth futura debe reutilizar el mismo mapeo, validación y
  deduplicación, cambiando únicamente el adaptador de entrada.

## 10. Resultado esperado del cambio

El usuario tendrá un flujo de importación simple y auditable para el archivo
entregado y para Google Contacts, sin romper las reglas estrictas de
identificación aplicadas a contactos creados manualmente. La lógica de archivos,
normalización, validación y persistencia permanecerá separada para que una futura
integración directa con Google no obligue a reescribir el núcleo de importación.
