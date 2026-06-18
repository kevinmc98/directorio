const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const { createConnection } = require('../db/connection');
const { migrate } = require('../db/migrate');
const createContactsRepository = require('../repositories/contactsRepository');
const createContactImportService = require('../services/contactImport/importContacts');
const { ContactImportError } = require('../services/contactImport/errors');

function createImportContext() {
  const db = createConnection(':memory:');
  migrate(db);
  const contactsRepository = createContactsRepository(db);
  const service = createContactImportService({ contactsRepository });

  return {
    db,
    contactsRepository,
    service,
    close() {
      db.close();
    },
  };
}

function localCsv(rows) {
  return Buffer.from([
    'tipo,nombres,apellidos,razon_social,telefono,email,direccion',
    ...rows,
  ].join('\n'));
}

test('importa las 200 filas del CSV del ejercicio y conserva dirección', () => {
  const context = createImportContext();
  try {
    const file = fs.readFileSync(path.join(__dirname, '../exercises/contactos.csv'));
    const result = context.service.importBuffer(file, { filename: 'contactos.csv' });

    assert.equal(result.format, 'local');
    assert.equal(result.totalRows, 200);
    assert.equal(result.imported, 200);
    assert.equal(result.duplicates, 0);
    assert.equal(result.invalid, 0);

    const stored = context.db.prepare(`
      SELECT contact_type, first_names, last_names, address, identification
      FROM contacts
      WHERE email = ?
    `).get('jperez@gmail.com');

    assert.equal(stored.contact_type, 'person');
    assert.equal(stored.first_names, 'Juan Carlos');
    assert.equal(stored.last_names, 'Pérez Moncayo');
    assert.equal(stored.address, 'Av. Amazonas N34-120 y Atahualpa');
    assert.equal(stored.identification, null);
  } finally {
    context.close();
  }
});

test('reimportar el mismo archivo no crea duplicados', () => {
  const context = createImportContext();
  try {
    const file = fs.readFileSync(path.join(__dirname, '../exercises/contactos.csv'));
    context.service.importBuffer(file);
    const second = context.service.importBuffer(file);

    assert.equal(second.imported, 0);
    assert.equal(second.duplicates, 200);
    assert.equal(context.db.prepare('SELECT COUNT(*) AS count FROM contacts').get().count, 200);
  } finally {
    context.close();
  }
});

test('importa personas y organizaciones desde Google CSV', () => {
  const context = createImportContext();
  try {
    const googleCsv = Buffer.from([
      'Name,Given Name,Family Name,Organization 1 - Name,E-mail 1 - Value,Phone 1 - Value,Address 1 - Formatted',
      'Ada Lovelace,Ada,Lovelace,,ada@example.com,+593 99 123 4567,"Quito, Ecuador"',
      ',,,Acme S.A.,info@acme.com,02 345 6789,"Guayaquil, Ecuador"',
    ].join('\n'));

    const result = context.service.importBuffer(googleCsv, {
      filename: 'google-contacts.csv',
    });

    assert.equal(result.format, 'google');
    assert.equal(result.imported, 2);

    const contacts = context.contactsRepository.listContacts();
    assert.equal(contacts[0].display_name, 'Acme S.A.');
    assert.equal(contacts[0].contact_type, 'company');
    assert.equal(contacts[1].display_name, 'Ada Lovelace');
    assert.equal(contacts[1].address, 'Quito, Ecuador');
  } finally {
    context.close();
  }
});

test('normaliza nombre y teléfono ecuatoriano al detectar duplicados', () => {
  const context = createImportContext();
  try {
    const first = localCsv([
      'persona,María,Pérez,,+593 99 123 4567,uno@example.com,Quito',
    ]);
    const second = localCsv([
      'persona,MARIA,PEREZ,,0991234567,dos@example.com,Quito',
    ]);

    assert.equal(context.service.importBuffer(first).imported, 1);
    const result = context.service.importBuffer(second);
    assert.equal(result.imported, 0);
    assert.equal(result.duplicates, 1);
  } finally {
    context.close();
  }
});

test('no marca duplicados por compartir solo un teléfono con otro nombre', () => {
  const context = createImportContext();
  try {
    const file = localCsv([
      'persona,Ana,Pérez,,0991234567,ana@example.com,Quito',
      'persona,Beatriz,López,,0991234567,bea@example.com,Cuenca',
    ]);

    const result = context.service.importBuffer(file);
    assert.equal(result.imported, 2);
    assert.equal(result.duplicates, 0);
  } finally {
    context.close();
  }
});

test('carga filas válidas y reporta filas inválidas con su línea', () => {
  const context = createImportContext();
  try {
    const file = localCsv([
      'persona,Ana,Pérez,,0991234567,ana@example.com,Quito',
      'persona,Sin,Contacto,,,,Quito',
      'empresa,,,,0990000000,empresa@example.com,Guayaquil',
    ]);

    const result = context.service.importBuffer(file);
    assert.equal(result.imported, 1);
    assert.equal(result.invalid, 2);
    assert.deepEqual(result.incidents.map(item => item.line), [3, 4]);
  } finally {
    context.close();
  }
});

test('identificación repetida con otro nombre se reporta como conflicto', () => {
  const context = createImportContext();
  try {
    context.contactsRepository.createContact({
      contact_type: 'person',
      first_names: 'Ana',
      last_names: 'Pérez',
      identification: '1712345675',
      phone: '0991234567',
      email: 'ana@example.com',
    });

    const result = context.contactsRepository.importContacts([
      {
        line: 2,
        data: {
          contact_type: 'person',
          first_names: 'Beatriz',
          last_names: 'López',
          identification: '1712345675',
          phone: '0987654321',
          email: 'bea@example.com',
        },
      },
    ], require('../services/contactImport/deduplication').classifyImportRows);

    assert.equal(result.imported, 0);
    assert.equal(result.conflicts, 1);
  } finally {
    context.close();
  }
});

test('rechaza formatos desconocidos y CSV mal formado', () => {
  const context = createImportContext();
  try {
    assert.throws(
      () => context.service.importBuffer(Buffer.from('foo,bar\n1,2')),
      ContactImportError,
    );
    assert.throws(
      () => context.service.importBuffer(Buffer.from('tipo,nombres\n"sin cierre')),
      ContactImportError,
    );
  } finally {
    context.close();
  }
});

test('la inserción por lote revierte todos los cambios si SQLite falla', () => {
  const context = createImportContext();
  try {
    assert.throws(() => context.contactsRepository.importContacts([], () => ({
      totalRows: 1,
      imported: 2,
      duplicates: 0,
      conflicts: 0,
      invalid: 0,
      incidents: [],
      contactsToInsert: [
        {
          contact_type: 'person',
          first_names: 'Válido',
          last_names: 'Temporal',
          phone: '0991111111',
        },
        {
          contact_type: 'company',
          company_name: null,
          phone: '0992222222',
        },
      ],
    })));

    assert.equal(context.db.prepare('SELECT COUNT(*) AS count FROM contacts').get().count, 0);
  } finally {
    context.close();
  }
});
