# Plan de ejecución — Ejercicio 01: tipos e identificación

## 1. Objetivo

Extender el directorio para que:

- Cada contacto sea una **persona** o una **empresa**.
- Una persona registre **nombres** y **apellidos**.
- Una empresa registre su **razón social**.
- El tipo de contacto pueda distinguirse de forma inmediata en el listado.
- Cada contacto tenga una identificación ecuatoriana válida.
- Una identificación inválida nunca llegue al repositorio ni a la base de datos
  desde los flujos de creación o edición.
- Los flujos existentes de listado, búsqueda, detalle, creación y edición sigan
  funcionando.

El trabajo se limita al ejercicio 01. La importación del ejercicio 02 y los
avatares del ejercicio 03 quedan fuera de alcance.

## 2. Definición de terminado

La tarea estará terminada cuando se cumplan todos estos criterios:

1. El formulario permite seleccionar `Persona` o `Empresa`.
2. Para una persona se solicitan nombres y apellidos; para una empresa, razón
   social.
3. El servidor valida esos campos según el tipo, sin depender únicamente de
   JavaScript o validaciones HTML.
4. Las personas aceptan:
   - cédula ecuatoriana válida de 10 dígitos; o
   - RUC válido de persona natural de 13 dígitos.
5. Las empresas aceptan un RUC ecuatoriano válido de 13 dígitos:
   - entidad privada, con tercer dígito `9`; o
   - entidad pública, con tercer dígito `6`.
6. El listado incluye una columna o insignia textual `Persona` / `Empresa`. No
   se usa solo color para comunicar el tipo.
7. Listado, resultados de búsqueda, detalle y edición presentan el nombre
   correcto:
   - persona: nombres y apellidos;
   - empresa: razón social.
8. Una creación o edición inválida responde con estado HTTP `422`, vuelve a
   mostrar el formulario, conserva los datos ingresados y explica el error.
9. Una edición inválida no modifica el contacto existente.
10. Las consultas SQL continúan parametrizadas.
11. Las pruebas Python entregadas y todas las pruebas Node pasan.
12. `contacts.db` sigue fuera de Git y la estrategia para bases existentes está
    documentada.

## 3. Estado actual y brechas

La aplicación actual:

- Guarda todos los contactos en `contacts(name, phone, email, created_at)`.
- No distingue tipos.
- Usa un único campo `name`.
- No almacena ni valida identificación.
- Inserta y actualiza directamente desde el controlador, sin validación de
  dominio.
- Ordena y busca por `name`.
- Tiene pruebas HTTP para los flujos actuales.
- Tiene un `seed.js` con contactos que no poseen tipo ni identificación.

El archivo `test_identificacion.py` agrega un contrato independiente:

- Debe existir `exercises/validacion.py`.
- Debe exportar `validar_cedula(numero)` y `validar_ruc(numero)`.
- Ambas funciones deben devolver estrictamente `True` o `False`.
- Los casos cubren formato, longitud, provincia, tercer dígito, dígito
  verificador y número de establecimiento.

## 4. Decisiones de diseño

### 4.1 Modelo de datos

Agregar a `contacts`:

- `contact_type`: `person` o `company`.
- `first_names`: nombres de una persona.
- `last_names`: apellidos de una persona.
- `company_name`: razón social de una empresa.
- `identification`: cédula o RUC, almacenado como texto.

Se conservan:

- `id`
- `phone`
- `email`
- `created_at`

La identificación debe guardarse como `TEXT`, no como número, para conservar
ceros iniciales y evitar cualquier conversión numérica.

No se agregará una restricción `UNIQUE` a `identification` en este ejercicio:
evitar duplicados es razonable, pero no fue solicitado y puede cambiar el
comportamiento funcional. Se puede incorporar después como una decisión de
producto separada.

### 4.2 Nombre de presentación

No se aceptará un `name` enviado por el cliente como fuente de verdad.

El nombre de presentación se calculará:

- Persona: `first_names + " " + last_names`.
- Empresa: `company_name`.

El repositorio puede devolverlo como alias SQL `display_name` usando `CASE`, o
la capa de presentación puede calcularlo mediante una función pura. Debe existir
una sola regla reutilizable para listado, búsqueda, detalle y títulos.

### 4.3 Relación entre tipo e identificación

La validación de contacto aplicará estas reglas:

| Tipo de contacto | Identificación admitida |
| --- | --- |
| Persona | Cédula válida de 10 dígitos |
| Persona | RUC de persona natural válido de 13 dígitos |
| Empresa | RUC privado válido, tercer dígito `9` |
| Empresa | RUC público válido, tercer dígito `6` |

Una empresa no podrá guardarse con cédula. Una persona no podrá guardarse con
un RUC de sociedad privada o entidad pública.

La identificación extranjera descrita por Oracle queda fuera de alcance porque
el ejercicio y sus pruebas exigen cédula/RUC ecuatorianos numéricos.

### 4.4 Normalización de entrada

Antes de validar:

- Aplicar `trim()` a campos de texto.
- Convertir campos opcionales vacíos a `null`.
- No eliminar guiones, espacios internos ni otros símbolos de la
  identificación.
- Exigir que la identificación contenga únicamente dígitos ASCII.

Esto evita aceptar silenciosamente un formato distinto al que se almacenará y
coincide con la regla de Oracle de caracteres exclusivamente numéricos.

### 4.5 Autoridad de validación

La validación HTML mejora la experiencia, pero el servidor es la autoridad.

El controlador validará y normalizará antes de llamar al repositorio. El
repositorio recibirá únicamente datos ya válidos y mantendrá su responsabilidad
limitada a SQL.

## 5. Reglas de identificación que se implementarán

Fuente funcional:

- Referencia Oracle:
  <https://docs.oracle.com/en/cloud/saas/financials/26b/faitx/ecuador.html>
- Casos ejecutables: `exercises/test_identificacion.py`.

Cuando haya diferencias en la explicación de un ejemplo, manda el veredicto de
los casos de prueba. En particular, `5790185783001` es inválido por provincia
`57`, aunque Oracle atribuya el ejemplo al dígito verificador.

### 5.1 Reglas comunes

- Aceptar solo strings de dígitos.
- Provincia: los dos primeros dígitos deben estar entre `01` y `24`, o ser
  `30`.
- No convertir la identificación completa a número.

### 5.2 Cédula

- Longitud exacta: 10.
- Tercer dígito: de `0` a `5`.
- Aplicar módulo 10 sobre los primeros nueve dígitos.
- Coeficientes: `2, 1, 2, 1, 2, 1, 2, 1, 2`.
- A cada producto mayor que 9 se le resta 9.
- Verificador esperado: `(10 - (suma % 10)) % 10`.
- Comparar contra el décimo dígito.

### 5.3 RUC de persona natural

- Longitud exacta: 13.
- Los primeros diez dígitos deben formar una cédula válida.
- Los últimos tres dígitos representan el establecimiento y deben ser al menos
  `001`.

### 5.4 RUC de sociedad privada

- Longitud exacta: 13.
- Tercer dígito: `9`.
- Coeficientes sobre los primeros nueve dígitos:
  `4, 3, 2, 7, 6, 5, 4, 3, 2`.
- Cálculo módulo 11:
  - residuo `0` produce verificador `0`;
  - en otro caso, el verificador es `11 - residuo`;
  - un resultado `10` no representa un dígito válido.
- Comparar contra el décimo dígito.
- Los últimos tres dígitos deben representar un establecimiento de al menos
  `001`.

### 5.5 RUC de entidad pública

- Longitud exacta: 13.
- Tercer dígito: `6`.
- Coeficientes sobre los primeros ocho dígitos:
  `3, 2, 7, 6, 5, 4, 3, 2`.
- Usar el mismo cálculo módulo 11.
- Comparar contra el noveno dígito.
- Los cuatro dígitos posteriores al verificador deben identificar un
  establecimiento válido y no ser `0000`.

### 5.6 Clasificador de RUC

Además del booleano general, la implementación Node debe poder clasificar un
RUC válido como:

- `natural`
- `private_company`
- `public_entity`

Esto permite verificar la compatibilidad con `contact_type` sin repetir el
algoritmo.

## 6. Estrategia de implementación por archivo

### Fase 1 — Validadores puros

Crear un módulo CommonJS, por ejemplo:

- `validation/ecuadorianIdentification.js`

Responsabilidades:

- `isValidProvince(number)`
- `validateCedula(number)`
- `classifyRuc(number)`
- `validateRuc(number)`

Crear:

- `validation/contactInput.js`

Responsabilidades:

- Normalizar el body del formulario.
- Validar tipo y campos condicionales.
- Validar identificación y compatibilidad con el tipo.
- Devolver una estructura estable, por ejemplo:

```js
{
  valid: false,
  data: { /* valores normalizados */ },
  errors: { identification: 'Ingrese una identificación ecuatoriana válida.' },
}
```

Crear también:

- `exercises/validacion.py`

Este archivo implementará el mismo algoritmo para satisfacer el contrato
entregado en `test_identificacion.py`. No se usará Python desde la aplicación
Node. La aplicación no debe lanzar un proceso externo por cada formulario.

Para reducir el riesgo de divergencia entre lenguajes, los mismos vectores del
oráculo Python se copiarán a pruebas unitarias Node.

### Fase 2 — Migración SQLite

Agregar una migración versionada, sin modificar `001_create_contacts.sql`.

La migración agregará los nuevos campos y las restricciones de tipo que SQLite
permita aplicar sin perder datos. La validez matemática de la identificación se
mantendrá en la aplicación; no se intentará codificar el algoritmo en un
`CHECK` SQL.

Problema de datos heredados:

- `name` no permite deducir con certeza si el contacto es persona o empresa.
- No existen identificaciones que se puedan reconstruir.
- Por tanto, no se deben inventar tipos, apellidos o identificaciones durante la
  migración.

Estrategia para este repositorio:

1. Mantener una migración aditiva y no destructiva para que una base existente
   pueda abrirse.
2. Hacer obligatorios los nuevos campos en todos los flujos de aplicación.
3. Actualizar `seed.js` para generar solo registros completos y válidos.
4. Recrear el `contacts.db` local de desarrollo después de respaldarlo si
   contiene datos útiles.
5. Si existiera una base real, exportar y enriquecer manualmente cada fila antes
   de imponer `NOT NULL`; no hay una migración automática correcta con la
   información disponible.

El README o la entrega debe indicar expresamente que el `contacts.db` local
anterior requiere recreación o una migración manual de datos.

### Fase 3 — Repositorio

Actualizar `repositories/contactsRepository.js`:

- Insertar los nuevos campos con placeholders.
- Actualizar los nuevos campos con placeholders.
- Seleccionar un `display_name` consistente.
- Ordenar por el nombre de presentación, con comparación insensible a
  mayúsculas cuando sea posible.
- Ampliar el índice Fuse para buscar por:
  - nombres;
  - apellidos;
  - razón social;
  - identificación;
  - teléfono;
  - email.
- Invalidar `fuseIndex` después de crear o editar, como ya ocurre.

No interpolar valores recibidos en sentencias SQL.

### Fase 4 — Controladores y respuestas HTTP

Actualizar `controllers/contactsController.js`:

- `new`: enviar valores iniciales del formulario.
- `create`:
  1. validar y normalizar;
  2. si falla, responder `422` y renderizar `new`;
  3. si pasa, crear y redirigir.
- `show`: usar `display_name` en el título.
- `edit`: cargar todos los campos nuevos.
- `update`:
  1. comprobar que el contacto existe;
  2. validar y normalizar;
  3. si falla, responder `422` y renderizar `edit` sin escribir;
  4. si pasa, actualizar y redirigir al detalle.

No se capturarán errores de validación como errores `500`.

### Fase 5 — Formularios

Actualizar `views/contacts/new.handlebars` y
`views/contacts/edit.handlebars` o extraer un parcial compartido para evitar que
ambos formularios diverjan.

Campos:

- Selector obligatorio de tipo.
- Grupo persona:
  - nombres;
  - apellidos.
- Grupo empresa:
  - razón social.
- Identificación.
- Teléfono.
- Email.

Comportamiento:

- Mostrar el grupo correspondiente al tipo seleccionado.
- Usar `required`, `inputmode="numeric"`, longitud máxima y ayudas de formato
  como apoyo, no como sustituto del servidor.
- Al cambiar de tipo, no enviar como válidos campos incompatibles.
- Mostrar mensajes de error junto al campo correspondiente.
- Conservar selección y valores tras un `422`.
- Mantener el escape normal de Handlebars; no usar triple-stash con datos del
  usuario.

Si se agrega JavaScript para alternar campos, el formulario debe seguir siendo
utilizable sin JavaScript, mostrando ambos grupos con instrucciones claras y
dejando que el servidor aplique la regla condicional.

### Fase 6 — Listado, búsqueda y detalle

Actualizar `views/partials/contact-rows.handlebars` para mostrar:

- Tipo textual: `Persona` o `Empresa`.
- Nombre de presentación.
- Identificación.
- Teléfono.
- Email.
- Fecha.

La distinción principal será una etiqueta textual visible. Se puede reforzar
con estilos o color, pero nunca depender exclusivamente del color.

Como el listado normal y la búsqueda usan el mismo parcial, este cambio debe
cubrir ambos resultados.

Actualizar `views/contacts/show.handlebars` para mostrar:

- Tipo.
- Nombres y apellidos, o razón social según corresponda.
- Identificación.
- Teléfono.
- Email.

### Fase 7 — Datos de ejemplo

Actualizar `seed.js`:

- Incluir personas y empresas.
- Usar nombres separados para personas.
- Usar razón social para empresas.
- Asignar identificaciones válidas y coherentes con el tipo.
- Mantener el seed repetible sobre una base vacía.

No usar datos personales reales. Los números se tomarán de los casos generados
del ejercicio o se generarán con el algoritmo y se verificarán por prueba.

## 7. Plan de pruebas

### 7.1 Pruebas Python entregadas

Ejecutar desde `exercises`:

```sh
python3 -m pytest test_identificacion.py
```

Actualmente `pytest` no está instalado en el entorno inspeccionado. Antes de
ejecutar esta parte será necesario instalarlo en un entorno virtual o usar un
entorno que ya lo incluya. No se debe instalar globalmente como parte de la
aplicación Node.

### 7.2 Pruebas unitarias Node de identificación

Agregar pruebas con `node:test` para:

- Todas las cédulas válidas e inválidas del oráculo.
- Todos los RUC válidos e inválidos del oráculo.
- Clasificación natural, privada y pública.
- Valores `null`, `undefined`, números en lugar de strings, espacios internos,
  símbolos y strings vacíos.
- Provincias `01`, `24` y `30` como límites válidos.
- Provincias `00`, `25` y `99` como inválidas.
- Establecimientos `000`/`0000` inválidos.

### 7.3 Pruebas unitarias de formulario

Cubrir:

- Persona con nombres, apellidos y cédula válida.
- Persona con RUC natural válido.
- Persona sin nombres o sin apellidos.
- Persona con RUC empresarial.
- Empresa con RUC privado.
- Empresa con RUC público.
- Empresa sin razón social.
- Empresa con cédula o RUC natural.
- Tipo desconocido.
- Identificación con separadores o longitud incorrecta.
- Normalización de espacios exteriores y opcionales vacíos.

### 7.4 Pruebas HTTP

Actualizar `test/contacts.test.js` para enviar el nuevo contrato y conservar los
casos existentes adaptados.

Agregar casos que comprueben:

1. Crear una persona válida redirige y la muestra como `Persona`.
2. Crear una empresa válida redirige y la muestra como `Empresa`.
3. El listado muestra claramente ambos tipos.
4. La persona muestra nombres y apellidos.
5. La empresa muestra razón social.
6. El detalle muestra tipo e identificación.
7. La edición carga el tipo y los campos correctos.
8. Editar de persona a empresa reemplaza los campos incompatibles.
9. Una creación inválida devuelve `422`, muestra el mensaje y no inserta.
10. Una edición inválida devuelve `422` y conserva los datos anteriores.
11. La búsqueda encuentra por nombres sin tilde, razón social e identificación.
12. Un contacto inexistente continúa devolviendo `404`.
13. Los valores HTML ingresados se muestran escapados.

Todas las pruebas HTTP seguirán usando bases temporales, nunca `contacts.db`.

### 7.5 Verificación manual

1. Recrear y sembrar la base local.
2. Iniciar con `npm start`.
3. Crear una persona con cédula válida.
4. Crear una empresa con RUC válido.
5. Confirmar en `/` que se distinguen sin abrir el detalle.
6. Intentar identificaciones con:
   - provincia inválida;
   - verificador inválido;
   - letras;
   - longitud incorrecta;
   - establecimiento `000`.
7. Confirmar que el formulario explica cada rechazo y conserva los datos.
8. Editar ambos tipos y repetir una validación inválida.
9. Buscar por apellido, razón social e identificación.

## 8. Orden recomendado de ejecución

1. Crear los validadores Python y Node.
2. Hacer pasar el oráculo Python y las pruebas unitarias Node.
3. Crear la validación de contacto por tipo.
4. Agregar la migración.
5. Adaptar el repositorio.
6. Adaptar controladores y manejo de `422`.
7. Crear el parcial compartido de formulario.
8. Actualizar listado, detalle y búsqueda.
9. Actualizar `seed.js`.
10. Adaptar y ampliar las pruebas HTTP.
11. Ejecutar todas las pruebas.
12. Recrear la base local y realizar la verificación manual.

Este orden evita modificar primero la interfaz sin tener establecidas las reglas
de dominio que realmente protegen los datos.

## 9. Comandos de verificación

Desde la raíz del repositorio:

```sh
npm test
npm run migrate
npm run seed
npm start
```

Desde `exercises`, con `pytest` disponible:

```sh
python3 -m pytest test_identificacion.py
```

Antes de sembrar una base local recreada:

```sh
cp contacts.db contacts.db.backup
rm contacts.db
npm run migrate
npm run seed
```

El respaldo solo es necesario si `contacts.db` existe y contiene información que
se quiera conservar. No se debe confirmar ni la base ni su respaldo en Git.

## 10. Riesgos y mitigaciones

### Duplicación del algoritmo entre Python y JavaScript

Riesgo: que ambos validadores produzcan resultados distintos.

Mitigación: replicar todos los vectores del oráculo en las pruebas Node y
documentar las reglas en una sola sección.

### Datos heredados incompletos

Riesgo: asignar tipos o identificaciones inventadas a contactos existentes.

Mitigación: migración no destructiva, recreación de la base local y
enriquecimiento manual para cualquier base real.

### Validación solo en el navegador

Riesgo: peticiones directas podrían guardar datos inválidos.

Mitigación: validar siempre en el controlador antes del repositorio.

### Pérdida de datos al fallar una edición

Riesgo: actualizar parcialmente o vaciar campos antes de detectar el error.

Mitigación: validar el objeto completo antes de ejecutar cualquier `UPDATE`.

### Distinción visual insuficiente

Riesgo: usar únicamente color o una convención ambigua.

Mitigación: mostrar literalmente `Persona` o `Empresa` en cada fila.

### Divergencia entre formularios

Riesgo: corregir creación y olvidar edición.

Mitigación: extraer un parcial de formulario compartido y probar ambos flujos.

## 11. Matriz de trazabilidad

| Requerimiento | Implementación | Evidencia |
| --- | --- | --- |
| Distinguir empresas y personas | `contact_type` + etiqueta en filas | Prueba HTTP con ambos tipos |
| Razón social de empresa | `company_name` obligatorio para empresa | Pruebas de creación y detalle |
| Nombres y apellidos de persona | `first_names` y `last_names` obligatorios | Pruebas de creación y edición |
| Distinguir a simple vista | Columna/insignia textual en el listado | Prueba HTML y verificación manual |
| Número de identificación | `identification` almacenado como `TEXT` | Pruebas de detalle y repositorio |
| No guardar números inválidos | Validación servidor antes de SQL | Respuesta `422` y ausencia de inserción |
| Regla ecuatoriana | Módulo 10 y módulo 11 según tipo | Oráculo Python + pruebas Node |
| Mantener búsqueda | Índice por campos nuevos e identificación | Pruebas de búsqueda |
| Mantener seguridad SQL/HTML | Placeholders y escape Handlebars | Revisión y prueba de HTML escapado |

## 12. Entregables esperados

- Migración SQL nueva.
- Validador de identificación Node.
- Validador de formulario Node.
- `exercises/validacion.py`.
- Repositorio, controlador y vistas actualizados.
- Seed compatible con el esquema nuevo.
- Pruebas unitarias Node.
- Pruebas HTTP actualizadas.
- Pruebas Python entregadas en verde.
- Nota de migración/recreación de `contacts.db`.

