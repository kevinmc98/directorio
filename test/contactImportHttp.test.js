const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');

function createTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-import-test-'));
  const app = createApp({ dbPath: path.join(dir, 'contacts.db') });

  return {
    app,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

const SMALL_CSV = Buffer.from([
  'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
  'persona,Ana,Pérez,,0991234567,ana@example.com,"Quito, Ecuador"',
].join('\n'));

test('GET /contacts/import muestra el formulario', async () => {
  const { app, close } = createTestApp();
  try {
    const response = await request(app).get('/contacts/import');
    assert.equal(response.status, 200);
    assert.match(response.text, /Importar contactos/);
    assert.match(response.text, /Google CSV/);
  } finally {
    close();
  }
});

test('POST /contacts/import exige un archivo', async () => {
  const { app, close } = createTestApp();
  try {
    const response = await request(app).post('/contacts/import');
    assert.equal(response.status, 422);
    assert.match(response.text, /Seleccione un archivo CSV/);
  } finally {
    close();
  }
});

test('POST /contacts/import rechaza extensiones distintas de CSV', async () => {
  const { app, close } = createTestApp();
  try {
    const response = await request(app)
      .post('/contacts/import')
      .attach('contacts_file', SMALL_CSV, 'contactos.txt');

    assert.equal(response.status, 422);
    assert.match(response.text, /extensión \.csv/);
  } finally {
    close();
  }
});

test('POST /contacts/import rechaza archivos mayores a 2 MB', async () => {
  const { app, close } = createTestApp();
  try {
    const response = await request(app)
      .post('/contacts/import')
      .attach('contacts_file', Buffer.alloc((2 * 1024 * 1024) + 1, 'a'), 'grande.csv');

    assert.equal(response.status, 413);
    assert.match(response.text, /límite de 2 MB/);
  } finally {
    close();
  }
});

test('POST /contacts/import carga CSV y muestra el resumen', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).get('/contacts/search?q=Quito');

    const response = await request(app)
      .post('/contacts/import')
      .attach('contacts_file', SMALL_CSV, 'contactos.csv');

    assert.equal(response.status, 200);
    assert.match(response.text, /CSV del directorio/);
    assert.match(response.text, /<td>1<\/td>/);

    const detail = await request(app).get('/contacts/1');
    assert.equal(detail.status, 200);
    assert.match(detail.text, /Ana Pérez/);
    assert.match(detail.text, /Pendiente/);
    assert.match(detail.text, /Quito, Ecuador/);

    const search = await request(app).get('/contacts/search?q=Quito');
    assert.equal(search.status, 200);
    assert.match(search.text, /Ana Pérez/);
  } finally {
    close();
  }
});

test('un contacto importado puede editarse sin inventar identificación', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app)
      .post('/contacts/import')
      .attach('contacts_file', SMALL_CSV, 'contactos.csv');

    const response = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send({
        contact_type: 'person',
        first_names: 'Ana María',
        last_names: 'Pérez',
        identification: '',
        phone: '0991234567',
        email: 'ana@example.com',
        address: 'Cuenca',
      });

    assert.equal(response.status, 302);
    const detail = await request(app).get('/contacts/1');
    assert.match(detail.text, /Ana María Pérez/);
    assert.match(detail.text, /Pendiente/);
    assert.match(detail.text, /Cuenca/);
  } finally {
    close();
  }
});

test('incidencias de importación escapan contenido HTML', async () => {
  const { app, close } = createTestApp();
  try {
    const maliciousCsv = Buffer.from([
      'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
      'persona,<script>alert(1)</script>,Prueba,,,,Quito',
    ].join('\n'));

    const response = await request(app)
      .post('/contacts/import')
      .attach('contacts_file', maliciousCsv, 'contactos.csv');

    assert.equal(response.status, 200);
    assert.doesNotMatch(response.text, /<script>alert\(1\)<\/script>/);
    assert.match(response.text, /&lt;script&gt;/);
  } finally {
    close();
  }
});
