const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');
const { MAX_AVATAR_BYTES } = require('../validation/avatarImage');

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const SECOND_PNG = Buffer.concat([PNG, Buffer.from([0x00])]);

const VALID_PERSON = {
  contact_type: 'person',
  first_names: 'Ada',
  last_names: 'Lovelace',
  identification: '1712345675',
  phone: '123',
  email: 'ada@example.com',
};

function createTestContext() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-avatar-test-'));
  const dbPath = path.join(dir, 'contacts.db');
  let app = createApp({ dbPath });

  return {
    get app() {
      return app;
    },
    reopen() {
      app.locals.db.close();
      app = createApp({ dbPath });
    },
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

async function createPerson(app) {
  const response = await request(app)
    .post('/contacts')
    .type('form')
    .send(VALID_PERSON);

  assert.equal(response.status, 302);
}

function colorClass(html, size) {
  return html.match(new RegExp(`avatar--${size} (avatar--color-\\d)`))?.[1];
}

test('listado, búsqueda y detalle muestran iniciales y color estable', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);

    const firstIndex = await request(context.app).get('/');
    const secondIndex = await request(context.app).get('/');
    const search = await request(context.app).get('/contacts/search?q=ada');
    const detail = await request(context.app).get('/contacts/1');

    assert.match(firstIndex.text, />AL<\/span>/);
    assert.match(search.text, />AL<\/span>/);
    assert.match(detail.text, />AL<\/span>/);

    const firstColor = colorClass(firstIndex.text, 'small');
    assert.ok(firstColor);
    assert.equal(firstColor, colorClass(secondIndex.text, 'small'));
    assert.equal(firstColor, colorClass(search.text, 'small'));
    assert.equal(firstColor, colorClass(detail.text, 'large'));
  } finally {
    context.close();
  }
});

test('sube, entrega y persiste una foto en SQLite', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);

    const upload = await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', PNG, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });

    assert.equal(upload.status, 302);
    assert.equal(upload.headers.location, '/contacts/1');

    const detail = await request(context.app).get('/contacts/1');
    assert.match(detail.text, /\/contacts\/1\/avatar\?v=1/);

    let image = await request(context.app).get('/contacts/1/avatar');
    assert.equal(image.status, 200);
    assert.equal(image.headers['content-type'], 'image/png');
    assert.equal(image.headers['x-content-type-options'], 'nosniff');
    assert.deepEqual(image.body, PNG);

    context.reopen();
    image = await request(context.app).get('/contacts/1/avatar');
    assert.equal(image.status, 200);
    assert.deepEqual(image.body, PNG);
  } finally {
    context.close();
  }
});

test('reemplazar foto incrementa la versión y entrega los nuevos bytes', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);

    await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', PNG, {
        filename: 'first.png',
        contentType: 'image/png',
      });

    const replacement = await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', SECOND_PNG, {
        filename: 'second.png',
        contentType: 'image/png',
      });

    assert.equal(replacement.status, 302);

    const detail = await request(context.app).get('/contacts/1');
    assert.match(detail.text, /\/contacts\/1\/avatar\?v=2/);

    const image = await request(context.app).get('/contacts/1/avatar');
    assert.deepEqual(image.body, SECOND_PNG);
  } finally {
    context.close();
  }
});

test('eliminar foto restaura el fallback de iniciales', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);
    await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', PNG, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });

    const deletion = await request(context.app).post('/contacts/1/avatar/delete');
    assert.equal(deletion.status, 302);

    const detail = await request(context.app).get('/contacts/1');
    assert.match(detail.text, />AL<\/span>/);
    assert.doesNotMatch(detail.text, /data-avatar-image/);

    const image = await request(context.app).get('/contacts/1/avatar');
    assert.equal(image.status, 404);
  } finally {
    context.close();
  }
});

test('archivo inválido devuelve 422 y conserva la foto anterior', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);
    await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', PNG, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });

    const invalid = await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', Buffer.from('no es una imagen'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });

    assert.equal(invalid.status, 422);
    assert.match(invalid.text, /no corresponde a una imagen válida/i);

    const image = await request(context.app).get('/contacts/1/avatar');
    assert.deepEqual(image.body, PNG);
  } finally {
    context.close();
  }
});

test('archivo mayor a 2 MiB devuelve 422', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);
    const oversized = Buffer.alloc(MAX_AVATAR_BYTES + 1);
    PNG.copy(oversized);

    const response = await request(context.app)
      .post('/contacts/1/avatar')
      .attach('avatar', oversized, {
        filename: 'large.png',
        contentType: 'image/png',
      });

    assert.equal(response.status, 422);
    assert.match(response.text, /no puede superar 2 MiB/i);
  } finally {
    context.close();
  }
});

test('carga sin archivo devuelve 422', async () => {
  const context = createTestContext();

  try {
    await createPerson(context.app);

    const response = await request(context.app)
      .post('/contacts/1/avatar')
      .field('description', 'sin archivo');

    assert.equal(response.status, 422);
    assert.match(response.text, /Seleccione una imagen/i);
  } finally {
    context.close();
  }
});

test('rutas de avatar devuelven 404 para contacto inexistente', async () => {
  const context = createTestContext();

  try {
    const image = await request(context.app).get('/contacts/999/avatar');
    const upload = await request(context.app)
      .post('/contacts/999/avatar')
      .attach('avatar', PNG, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });
    const deletion = await request(context.app).post('/contacts/999/avatar/delete');

    assert.equal(image.status, 404);
    assert.equal(upload.status, 404);
    assert.equal(deletion.status, 404);
  } finally {
    context.close();
  }
});
