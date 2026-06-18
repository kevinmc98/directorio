# Plan de ejecución — Ejercicio 03: avatares

## 1. Objetivo

Extender el directorio para que cada contacto tenga un avatar visible en:

- el listado principal;
- los resultados de búsqueda; y
- la ficha de detalle.

El avatar siempre tendrá un fallback de iniciales y color determinista. De
forma opcional, el usuario podrá subir una foto para reemplazar visualmente ese
fallback.

El trabajo se limita al ejercicio 03. No se cambiarán las reglas de tipos,
identificación ni búsqueda, salvo lo necesario para presentar el avatar.

## 2. Definición de terminado

La tarea estará terminada cuando se cumplan todos estos criterios:

1. Todos los contactos muestran un avatar, incluso si nunca se subió una foto.
2. Una persona usa la inicial de sus nombres y la inicial de sus apellidos; por
   ejemplo, `Juan Pérez` produce `JP`.
3. Una empresa usa las primeras letras de su razón social.
4. Un nombre de una sola palabra produce hasta sus dos primeros caracteres.
5. El color se obtiene mediante una función determinista basada en el nombre de
   presentación. No se usa `Math.random()`, fecha, sesión ni estado global.
6. El mismo nombre produce las mismas iniciales y el mismo color en listado,
   búsqueda, detalle, recargas y procesos distintos.
7. El usuario puede subir o reemplazar una foto desde la ficha de un contacto.
8. Solo se aceptan archivos PNG, JPEG o WebP de hasta **2 MiB**.
9. El servidor valida tamaño y firma binaria; no confía únicamente en extensión
   o `Content-Type` enviado por el navegador.
10. Una carga inválida responde `422`, explica el problema y no reemplaza la
    foto existente.
11. La foto sobrevive al reinicio de la aplicación porque se persiste en
    SQLite.
12. Si no existe una foto válida o esta no puede cargarse, las iniciales siguen
    disponibles como fallback visual.
13. Ninguna funcionalidad de avatar depende de S3, Gravatar, un CDN u otro
    servicio externo.
14. Las consultas SQL continúan parametrizadas.
15. Las pruebas usan bases SQLite temporales, no `contacts.db`.
16. Todas las pruebas existentes y las nuevas pruebas de avatar pasan.

## 3. Estado actual y brechas

La aplicación actual:

- no tiene columnas de avatar;
- no acepta formularios `multipart/form-data`;
- no tiene middleware para cargas de archivos;
- selecciona contactos con `SELECT *`, lo que cargaría innecesariamente el
  BLOB de cada foto si se agregara sin modificar las consultas;
- comparte las filas del listado y de búsqueda mediante
  `views/partials/contact-rows.handlebars`;
- no tiene carpeta local de assets;
- carga Water.css y HTMX desde CDNs externos;
- usa bases temporales en las pruebas HTTP, lo que facilita verificar la
  persistencia del BLOB sin tocar datos locales.

Los dos recursos CDN existentes contradicen una lectura literal de “la app se
basta a sí misma”. Como parte de este ejercicio se reemplazarán por assets
locales mínimos; no se introducirá una nueva dependencia remota para el avatar.

## 4. Decisiones de diseño

### 4.1 Persistencia de la foto

Se guardará la foto como **BLOB en SQLite**, junto con su MIME canónico.

Justificación: para este directorio pequeño, un BLOB mantiene la aplicación
autocontenida, evita sincronizar archivos con filas y hace que respaldo,
migración y pruebas temporales usen una única fuente de datos.

Trade-off aceptado: SQLite y sus respaldos crecerán con las imágenes. El límite
de 2 MiB por archivo reduce ese impacto. Si el volumen de contactos creciera de
forma importante, se debería reevaluar el almacenamiento en disco u objetos.

### 4.2 Campos de base de datos

Agregar mediante una nueva migración:

- `avatar_data BLOB`: contenido de la foto o `NULL`.
- `avatar_mime TEXT`: MIME detectado por el servidor o `NULL`.
- `avatar_version INTEGER NOT NULL DEFAULT 0`: versión para invalidar caché al
  reemplazar o eliminar una foto.

No se guardarán iniciales ni color en la base. Ambos se derivan del nombre de
presentación para evitar datos duplicados o desactualizados.

### 4.3 Flujo de carga

La foto se gestionará con un formulario independiente en la ficha de detalle:

```text
POST /contacts/:id/avatar
```

El formulario usará `multipart/form-data` y contendrá un solo campo `avatar`.
La creación y edición de los datos del contacto conservarán sus formularios
actuales `application/x-www-form-urlencoded`.

Esta separación evita mezclar errores de validación de contacto con errores de
archivo, no obliga a mantener archivos temporales tras un `422` y permite subir
la foto una vez que el contacto ya tiene un identificador.

También se ofrecerá una acción para eliminar la foto y volver explícitamente a
las iniciales:

```text
POST /contacts/:id/avatar/delete
```

### 4.4 Entrega de la imagen

La foto se servirá desde:

```text
GET /contacts/:id/avatar
```

La respuesta:

- consultará únicamente `avatar_data` y `avatar_mime`;
- enviará el `Content-Type` canónico almacenado;
- enviará `X-Content-Type-Options: nosniff`;
- responderá `404` si el contacto o la foto no existe;
- usará `avatar_version` en la URL generada por la vista para evitar mostrar una
  foto anterior después de reemplazarla.

No se incrustarán BLOBs como data URLs en el HTML. Esto mantendrá livianos el
listado y los resultados de búsqueda.

### 4.5 Límite y formatos

El límite será **2 MiB (2 × 1024 × 1024 bytes)** por contacto.

Formatos admitidos:

- PNG;
- JPEG;
- WebP.

No se admitirá SVG porque puede contener contenido activo. Tampoco se confiará
en el nombre del archivo. La validación comprobará la firma binaria y devolverá
el MIME detectado:

- PNG: firma estándar de ocho bytes;
- JPEG: bytes iniciales `FF D8 FF`;
- WebP: contenedor `RIFF` con marca `WEBP`.

La carga se mantendrá en memoria y estará limitada por middleware antes de
llegar al repositorio. No se crearán archivos temporales en disco.

### 4.6 Iniciales

Crear una función pura que reciba un contacto y aplique estas reglas:

- Persona:
  - primer carácter alfanumérico de `first_names`;
  - primer carácter alfanumérico de `last_names`.
- Empresa:
  - primer carácter alfanumérico de las dos primeras palabras de
    `company_name`.
- Nombre de una sola palabra:
  - sus dos primeros caracteres alfanuméricos.
- Registro heredado o incompleto:
  - usar `display_name` o `name`;
  - si tampoco existe un carácter utilizable, mostrar `?`.

Las iniciales se convertirán a mayúsculas y se renderizarán con el escape normal
de Handlebars.

### 4.7 Color determinista

Crear una función hash pura y estable sobre el nombre de presentación:

1. aplicar `trim()`;
2. colapsar espacios consecutivos;
3. normalizar a minúsculas;
4. recorrer los puntos de código con un hash entero definido en JavaScript;
5. aplicar módulo sobre una paleta fija de clases CSS.

La paleta tendrá entre 8 y 12 combinaciones de fondo y texto con contraste
legible. La vista recibirá una clase como `avatar--color-3`, no un color libre
derivado de entrada del usuario.

El color cambiará si cambia el nombre, porque el requisito define el nombre como
la fuente del color.

### 4.8 Fallback permanente

El parcial siempre renderizará la capa de iniciales. Cuando haya foto, la imagen
se colocará encima.

Un script local y pequeño ocultará la etiqueta `<img>` si ocurre un error de
carga, dejando visibles las iniciales que ya están en el HTML. Así, una ruta de
imagen fallida no deja un hueco ni un icono roto como única representación.

La imagen tendrá texto alternativo y las iniciales no dependerán solo del color
para comunicar identidad.

## 5. Estrategia de implementación por archivo

### Fase 1 — Utilidades puras de presentación

Crear un módulo CommonJS, por ejemplo:

- `presentation/contactAvatar.js`

Responsabilidades:

- `getContactInitials(contact)`
- `getAvatarColorIndex(displayName)`
- `presentContactAvatar(contact)`
- `presentContact(contact)`
- `presentContacts(contacts)`

El resultado esperado para cada contacto será estable, por ejemplo:

```js
{
  ...contact,
  avatar: {
    initials: 'JP',
    colorClass: 'avatar--color-3',
    hasPhoto: true,
    version: 2,
  },
}
```

Los controladores usarán esta capa antes de renderizar. El repositorio seguirá
ocupándose de datos y SQL, no de reglas visuales.

### Fase 2 — Migración SQLite

Agregar:

- `db/migrations/003_add_contact_avatar.sql`

La migración será aditiva y no destructiva. Todos los contactos existentes
quedarán con `avatar_data = NULL`, por lo que mostrarán iniciales sin requerir
backfill.

No se modificará `001_create_contacts.sql` ni `002_add_contact_type_and_identification.sql`.

### Fase 3 — Recepción y validación del archivo

Agregar `multer` como dependencia de producción y crear, por ejemplo:

- `middleware/avatarUpload.js`
- `validation/avatarImage.js`

El middleware:

- usará almacenamiento en memoria;
- aceptará un solo archivo;
- limitará el archivo a 2 MiB;
- convertirá errores de tamaño o cantidad en respuestas controladas.

El validador:

- rechazará un archivo vacío;
- detectará el formato por firma binaria;
- devolverá el MIME canónico;
- rechazará cualquier contenido que no sea PNG, JPEG o WebP.

Los errores esperados de usuario producirán `422`, no `500`.

### Fase 4 — Repositorio

Actualizar `repositories/contactsRepository.js`:

- reemplazar `SELECT *` por listas explícitas de columnas;
- incluir en listado y detalle:
  - una expresión `has_avatar`;
  - `avatar_version`;
- no incluir `avatar_data` en `listContacts()`, `searchContacts()` ni en la
  consulta general de detalle;
- agregar `findContactAvatarById(id)`;
- agregar `updateContactAvatar(id, { data, mime })`;
- agregar `deleteContactAvatar(id)`;
- incrementar `avatar_version` al subir, reemplazar o eliminar;
- mantener todos los valores en placeholders SQL.

La actualización de datos, MIME y versión se hará en una sola sentencia para no
dejar una combinación parcial.

El índice Fuse seguirá trabajando sin el BLOB. Subir o eliminar una foto no
requiere reconstruir el índice porque no cambia ningún campo buscable.

### Fase 5 — Controlador y rutas

Actualizar `controllers/contactsController.js` para:

- presentar avatares en `index`, `search`, `show` y, si se muestra vista previa,
  `edit`;
- agregar una acción que entregue la imagen;
- agregar una acción que valide y guarde la carga;
- agregar una acción que elimine la foto;
- devolver `404` para contactos inexistentes;
- devolver `422` con un mensaje visible para archivos inválidos;
- redirigir al detalle después de subir, reemplazar o eliminar correctamente.

Actualizar `routes/contactsRoutes.js` con rutas específicas antes de
`/contacts/:id` cuando corresponda:

```text
GET  /contacts/:id/avatar
POST /contacts/:id/avatar
POST /contacts/:id/avatar/delete
```

El middleware de carga se aplicará solo al `POST` de avatar.

### Fase 6 — Vistas y estilos

Crear:

- `views/partials/contact-avatar.handlebars`
- `public/styles.css`
- `public/app.js`

El parcial de avatar:

- siempre incluirá las iniciales;
- incluirá `<img>` solo cuando `hasPhoto` sea verdadero;
- generará la URL con `avatar_version`;
- usará dimensiones consistentes para listado y detalle;
- incluirá texto alternativo útil.

Actualizar:

- `views/partials/contact-rows.handlebars`
- `views/contacts/index.handlebars`
- `views/contacts/show.handlebars`
- `views/layouts/main.handlebars`

Cambios visibles:

- agregar una columna de avatar al listado y a los resultados de búsqueda;
- mostrar un avatar de mayor tamaño en el detalle;
- agregar el formulario de carga/reemplazo en el detalle;
- mostrar la acción de eliminar solo cuando haya foto;
- mostrar errores de carga cerca del formulario.

Registrar `express.static()` en `app.js` para servir `public/`.

### Fase 7 — Eliminar dependencias de CDN

Para cumplir que la app se baste a sí misma:

- eliminar Water.css de `cdn.jsdelivr.net`;
- eliminar HTMX de `unpkg.com`;
- cubrir los estilos necesarios en `public/styles.css`;
- reemplazar la búsqueda incremental por JavaScript local en `public/app.js`, o
  conservar una búsqueda HTML convencional si se prioriza aún más la
  simplicidad.

La opción recomendada es un `fetch()` local con mejora progresiva:

- sin JavaScript, el formulario de búsqueda hace una petición normal;
- con JavaScript, actualiza `#contacts-body` usando el endpoint existente.

Si el endpoint `/contacts/search` necesita soportar ambos modos, el controlador
puede decidir entre parcial y página completa mediante una cabecera explícita,
sin depender de una librería externa.

## 6. Manejo de errores

Errores previstos:

| Caso | Respuesta |
| --- | --- |
| Contacto inexistente | `404` |
| No se adjunta archivo | `422` |
| Archivo mayor a 2 MiB | `422` |
| Más de un archivo | `422` |
| MIME declarado no admitido | `422` |
| Firma binaria no admitida o inconsistente | `422` |
| Error inesperado de SQLite | middleware de error / `500` |

Una carga inválida no debe borrar ni reemplazar una foto existente. El
repositorio se llamará únicamente después de completar todas las validaciones.

Para mostrar el error, el controlador volverá a renderizar el detalle con el
contacto presentado y un objeto `avatarError`, conservando estado HTTP `422`.

## 7. Plan de pruebas

### 7.1 Pruebas unitarias de iniciales

Agregar, por ejemplo:

- `test/contactAvatar.test.js`

Cubrir:

- `Juan Pérez` produce `JP`;
- nombres compuestos usan nombres y apellidos, no las dos primeras palabras;
- una empresa de dos o más palabras usa las dos primeras iniciales;
- una sola palabra usa hasta sus dos primeros caracteres;
- espacios repetidos y exteriores no alteran el resultado;
- letras acentuadas y caracteres Unicode se manejan de forma estable;
- un registro heredado usa `display_name` o `name`;
- un registro sin nombre produce `?`.

### 7.2 Pruebas unitarias de color

Cubrir:

- el mismo nombre produce el mismo índice repetidamente;
- mayúsculas y espacios exteriores no cambian el índice;
- el índice siempre cae dentro de la paleta;
- una selección de nombres produce valores válidos sin usar aleatoriedad;
- listado y detalle usan la misma función.

No se probará que dos nombres diferentes siempre tengan colores distintos,
porque una paleta finita admite colisiones.

### 7.3 Pruebas unitarias de imagen

Cubrir:

- PNG válido;
- JPEG válido;
- WebP válido;
- MIME declarado falso con contenido no válido;
- extensión válida con bytes inválidos;
- SVG rechazado;
- archivo vacío rechazado;
- resultado con MIME canónico.

### 7.4 Pruebas HTTP

Ampliar `test/contacts.test.js` o crear `test/contactAvatarHttp.test.js` para
comprobar:

1. El listado muestra iniciales para una persona sin foto.
2. El listado muestra iniciales para una empresa sin foto.
3. La búsqueda conserva el avatar.
4. El detalle muestra las mismas iniciales y clase de color que el listado.
5. Dos recargas producen la misma clase de color.
6. Subir una imagen válida responde con redirección.
7. Después de subirla, listado y detalle renderizan la URL de foto.
8. `GET /contacts/:id/avatar` devuelve exactamente los bytes y el MIME
   esperados.
9. La foto sigue disponible mediante una nueva petición a la misma base
   temporal.
10. Reemplazar la foto incrementa `avatar_version` y devuelve los nuevos bytes.
11. Eliminar la foto restaura las iniciales.
12. Un archivo demasiado grande devuelve `422`.
13. Un archivo disfrazado de imagen devuelve `422`.
14. Una carga inválida conserva la foto anterior.
15. Un contacto o avatar inexistente devuelve `404`.
16. La respuesta de imagen incluye `X-Content-Type-Options: nosniff`.
17. Los nombres ingresados se mantienen escapados en HTML.

Las imágenes de prueba serán buffers mínimos definidos dentro de `test/`; no se
usarán fotos personales ni servicios de red.

### 7.5 Verificación de regresión

Ejecutar todas las pruebas existentes para confirmar que continúan funcionando:

- creación;
- listado;
- búsqueda;
- detalle;
- edición;
- validación de tipo e identificación.

La incorporación del avatar no debe cambiar el contrato de los formularios de
contacto existentes.

### 7.6 Verificación manual

1. Iniciar la aplicación sin conexión a internet.
2. Abrir el listado y confirmar que estilos y búsqueda no dependen de CDNs.
3. Confirmar iniciales de una persona y una empresa.
4. Recargar varias veces y verificar que el color no cambia.
5. Abrir el detalle y comprobar que coincide con el listado.
6. Subir un PNG, JPEG o WebP menor a 2 MiB.
7. Recargar y reiniciar el servidor; confirmar que la foto persiste.
8. Reemplazar la foto y comprobar que no aparece la versión anterior.
9. Intentar un archivo de texto renombrado como `.png`.
10. Intentar una imagen mayor a 2 MiB.
11. Confirmar que ambos rechazos muestran un mensaje y conservan la foto
    anterior.
12. Eliminar la foto y confirmar el retorno inmediato a las iniciales.

## 8. Orden recomendado de ejecución

1. Crear pruebas unitarias de iniciales, color y firmas de imagen.
2. Implementar las utilidades puras hasta hacer pasar esas pruebas.
3. Agregar la migración de avatar.
4. Adaptar las consultas para excluir el BLOB de listados y búsqueda.
5. Implementar operaciones de repositorio para obtener, guardar y eliminar
   fotos.
6. Agregar `multer`, sus límites y el manejo controlado de errores.
7. Implementar rutas y acciones del controlador.
8. Crear el parcial de avatar y agregarlo a listado, búsqueda y detalle.
9. Agregar estilos y fallback local ante errores de imagen.
10. Retirar los recursos CDN y conservar la búsqueda con assets locales.
11. Agregar pruebas HTTP de carga, persistencia, reemplazo y fallback.
12. Ejecutar la suite completa y realizar la verificación manual sin conexión.

## 9. Comandos de verificación

Desde la raíz del repositorio:

```sh
npm install
npm test
npm run migrate
npm start
```

Verificación de que no queden referencias externas en las vistas o assets:

```sh
rg 'https?://' views public app.js
```

El resultado esperado es no encontrar dependencias de ejecución externas. Los
enlaces documentales, si existieran fuera de esos archivos, no afectan que la
aplicación funcione de forma autocontenida.

