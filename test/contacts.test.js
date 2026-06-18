const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');

function createTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-test-'));
  const dbPath = path.join(dir, 'contacts.db');
  const app = createApp({ dbPath });

  return {
    app,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

const VALID_PERSON = {
  contact_type: 'person',
  first_names: 'Ada',
  last_names: 'Lovelace',
  identification: '1712345675',
  phone: '123',
  email: 'ada@example.com',
};

const VALID_COMPANY = {
  contact_type: 'company',
  company_name: 'Acme S.A.',
  identification: '1790085783001',
  phone: '456',
  email: 'info@acme.com',
};

// --- Listado ---

test('GET / renders the contacts index', async () => {
  const { app, close } = createTestApp();
  try {
    const response = await request(app).get('/');
    assert.equal(response.status, 200);
    assert.match(response.text, /Directorio/);
    assert.match(response.text, /Añadir contacto/);
  } finally {
    close();
  }
});

// --- Crear persona ---

test('POST /contacts crea persona válida y redirige', async () => {
  const { app, close } = createTestApp();
  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(VALID_PERSON);

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');
    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.match(indexResponse.text, /Persona/);
  } finally {
    close();
  }
});

// --- Crear empresa ---

test('POST /contacts crea empresa válida y redirige', async () => {
  const { app, close } = createTestApp();
  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(VALID_COMPANY);

    assert.equal(createResponse.status, 302);

    const indexResponse = await request(app).get('/');
    assert.match(indexResponse.text, /Acme S\.A\./);
    assert.match(indexResponse.text, /Empresa/);
  } finally {
    close();
  }
});

// --- Listado con ambos tipos ---

test('El listado muestra ambos tipos claramente', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);
    await request(app).post('/contacts').type('form').send(VALID_COMPANY);

    const res = await request(app).get('/');
    assert.match(res.text, /Persona/);
    assert.match(res.text, /Empresa/);
    assert.match(res.text, /Ada Lovelace/);
    assert.match(res.text, /Acme S\.A\./);
  } finally {
    close();
  }
});

// --- Detalle ---

test('GET /contacts/:id muestra tipo e identificación de persona', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);

    const res = await request(app).get('/contacts/1');
    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
    assert.match(res.text, /Persona/);
    assert.match(res.text, /1712345675/);
    assert.match(res.text, /Nombres/);
    assert.match(res.text, /Apellidos/);
  } finally {
    close();
  }
});

test('GET /contacts/:id muestra razón social de empresa', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_COMPANY);

    const res = await request(app).get('/contacts/1');
    assert.equal(res.status, 200);
    assert.match(res.text, /Empresa/);
    assert.match(res.text, /Razón social/);
    assert.match(res.text, /Acme S\.A\./);
    assert.match(res.text, /1790085783001/);
  } finally {
    close();
  }
});

// --- Edición ---

test('GET /contacts/:id/edit carga tipo y campos correctos', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);

    const res = await request(app).get('/contacts/1/edit');
    assert.equal(res.status, 200);
    assert.match(res.text, /Editar contacto/);
    assert.match(res.text, /Ada/);
    assert.match(res.text, /Lovelace/);
    assert.match(res.text, /1712345675/);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit actualiza persona y redirige', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send({
        ...VALID_PERSON,
        first_names: 'Grace',
        last_names: 'Hopper',
      });

    assert.equal(updateResponse.status, 302);
    assert.equal(updateResponse.headers.location, '/contacts/1');

    const detailResponse = await request(app).get('/contacts/1');
    assert.match(detailResponse.text, /Grace Hopper/);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit puede cambiar de persona a empresa', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send(VALID_COMPANY);

    assert.equal(updateResponse.status, 302);

    const detailResponse = await request(app).get('/contacts/1');
    assert.match(detailResponse.text, /Empresa/);
    assert.match(detailResponse.text, /Acme S\.A\./);
  } finally {
    close();
  }
});

// --- Validación en creación ---

test('Creación inválida devuelve 422 y no inserta', async () => {
  const { app, close } = createTestApp();
  try {
    const res = await request(app)
      .post('/contacts')
      .type('form')
      .send({
        contact_type: 'person',
        first_names: 'Juan',
        last_names: 'Pérez',
        identification: '0000000000',
      });

    assert.equal(res.status, 422);
    assert.match(res.text, /identificación/i);

    const indexRes = await request(app).get('/');
    assert.doesNotMatch(indexRes.text, /Juan/);
  } finally {
    close();
  }
});

test('Creación sin tipo devuelve 422', async () => {
  const { app, close } = createTestApp();
  try {
    const res = await request(app)
      .post('/contacts')
      .type('form')
      .send({
        contact_type: '',
        first_names: 'Juan',
        last_names: 'Pérez',
        identification: '1712345675',
      });

    assert.equal(res.status, 422);
    assert.match(res.text, /tipo/i);
  } finally {
    close();
  }
});

// --- Validación en edición ---

test('Edición inválida devuelve 422 y conserva datos anteriores', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);

    const updateRes = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send({
        contact_type: 'person',
        first_names: 'Otro',
        last_names: 'Nombre',
        identification: '0000000000',
      });

    assert.equal(updateRes.status, 422);

    const detailRes = await request(app).get('/contacts/1');
    assert.match(detailRes.text, /Ada Lovelace/);
    assert.doesNotMatch(detailRes.text, /Otro Nombre/);
  } finally {
    close();
  }
});

// --- Búsqueda ---

test('Búsqueda encuentra por apellido sin tilde', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({
      ...VALID_PERSON,
      first_names: 'Andrés',
      last_names: 'García',
      identification: '1700102039',
    });

    const res = await request(app).get('/contacts/search?q=garcia');
    assert.equal(res.status, 200);
    assert.match(res.text, /García/);
  } finally {
    close();
  }
});

test('Búsqueda encuentra por razón social', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_COMPANY);

    const res = await request(app).get('/contacts/search?q=acme');
    assert.equal(res.status, 200);
    assert.match(res.text, /Acme/);
  } finally {
    close();
  }
});

test('Búsqueda encuentra por identificación', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);

    const res = await request(app).get('/contacts/search?q=1712345675');
    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('Búsqueda con q vacío devuelve todos', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send(VALID_PERSON);
    await request(app).post('/contacts').type('form').send(VALID_COMPANY);

    const res = await request(app).get('/contacts/search?q=');
    assert.match(res.text, /Ada Lovelace/);
    assert.match(res.text, /Acme/);
  } finally {
    close();
  }
});

// --- 404 ---

test('GET /contacts/:id devuelve 404 para contacto inexistente', async () => {
  const { app, close } = createTestApp();
  try {
    const res = await request(app).get('/contacts/999');
    assert.equal(res.status, 404);
    assert.match(res.text, /Contacto no encontrado/);
  } finally {
    close();
  }
});

// --- Escape HTML ---

test('Valores HTML se muestran escapados', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({
        contact_type: 'person',
        first_names: '<script>alert(1)</script>',
        last_names: 'Test',
        identification: '1712345675',
      });

    const res = await request(app).get('/contacts/1');
    assert.doesNotMatch(res.text, /<script>alert\(1\)<\/script>/);
    assert.match(res.text, /&lt;script&gt;/);
  } finally {
    close();
  }
});
