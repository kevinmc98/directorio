const assert = require('node:assert/strict');
const test = require('node:test');
const { validateContactInput } = require('../validation/contactInput');

// --- Persona válida ---

test('persona con cédula válida es aceptada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '1712345675',
    phone: '099-123-4567',
    email: 'juan@example.com',
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
  assert.equal(result.data.contact_type, 'person');
  assert.equal(result.data.first_names, 'Juan');
  assert.equal(result.data.company_name, null);
});

test('persona con RUC natural válido es aceptada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'María',
    last_names: 'López',
    identification: '1712345675001',
    phone: '',
    email: '',
  });
  assert.equal(result.valid, true);
  assert.equal(result.data.phone, null);
  assert.equal(result.data.email, null);
});

// --- Persona inválida ---

test('persona sin nombres es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: '',
    last_names: 'López',
    identification: '1712345675',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.first_names);
});

test('persona sin apellidos es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: '',
    identification: '1712345675',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.last_names);
});

test('persona con RUC empresarial es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '1790085783001',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});

// --- Empresa válida ---

test('empresa con RUC privado es aceptada', () => {
  const result = validateContactInput({
    contact_type: 'company',
    company_name: 'Acme S.A.',
    identification: '1790085783001',
  });
  assert.equal(result.valid, true);
  assert.equal(result.data.company_name, 'Acme S.A.');
  assert.equal(result.data.first_names, null);
  assert.equal(result.data.last_names, null);
});

test('empresa con RUC público es aceptada', () => {
  const result = validateContactInput({
    contact_type: 'company',
    company_name: 'Municipio',
    identification: '1760001040001',
  });
  assert.equal(result.valid, true);
});

// --- Empresa inválida ---

test('empresa sin razón social es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'company',
    company_name: '',
    identification: '1790085783001',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.company_name);
});

test('empresa con cédula es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'company',
    company_name: 'Acme',
    identification: '1712345675',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});

test('empresa con RUC natural es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'company',
    company_name: 'Acme',
    identification: '1712345675001',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});

// --- Tipo desconocido ---

test('tipo desconocido es rechazado', () => {
  const result = validateContactInput({
    contact_type: 'otro',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '1712345675',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.contact_type);
});

test('tipo vacío es rechazado', () => {
  const result = validateContactInput({
    contact_type: '',
    identification: '1712345675',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.contact_type);
});

// --- Identificación ---

test('identificación con separadores es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '171-234-5675',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});

test('identificación con longitud incorrecta es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '12345',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});

test('identificación vacía es rechazada', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});

// --- Normalización ---

test('espacios exteriores se eliminan', () => {
  const result = validateContactInput({
    contact_type: ' person ',
    first_names: '  Juan  ',
    last_names: '  Pérez  ',
    identification: ' 1712345675 ',
    phone: '  099-123  ',
    email: '  a@b.com  ',
  });
  assert.equal(result.valid, true);
  assert.equal(result.data.first_names, 'Juan');
  assert.equal(result.data.last_names, 'Pérez');
  assert.equal(result.data.identification, '1712345675');
  assert.equal(result.data.phone, '099-123');
  assert.equal(result.data.email, 'a@b.com');
});

test('opcionales vacíos se convierten a null', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '1712345675',
    phone: '   ',
    email: '',
  });
  assert.equal(result.valid, true);
  assert.equal(result.data.phone, null);
  assert.equal(result.data.email, null);
});

test('dirección se normaliza y se conserva', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '1712345675',
    address: '  Av. Amazonas N34-120  ',
  });

  assert.equal(result.valid, true);
  assert.equal(result.data.address, 'Av. Amazonas N34-120');
});

test('identificación puede quedar pendiente solo cuando se autoriza explícitamente', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '',
  }, {
    allowMissingIdentification: true,
  });

  assert.equal(result.valid, true);
  assert.equal(result.data.identification, null);
});

test('identificación presente se valida aunque pueda quedar pendiente', () => {
  const result = validateContactInput({
    contact_type: 'person',
    first_names: 'Juan',
    last_names: 'Pérez',
    identification: '0000000000',
  }, {
    allowMissingIdentification: true,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.identification);
});
