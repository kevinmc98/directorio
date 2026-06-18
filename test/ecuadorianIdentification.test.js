const assert = require('node:assert/strict');
const test = require('node:test');
const {
  isValidProvince,
  validateCedula,
  classifyRuc,
  validateRuc,
} = require('../validation/ecuadorianIdentification');

// --- Oracle vectors (from exercises/test_identificacion.py) ---

const CEDULAS_VALIDAS = [
  '1712345675',
  '1700102039',
  '1804455663',
  '0109988774',
  '2212345678',
  '0500123492',
];

const CEDULAS_INVALIDAS = [
  '1712345670',   // dígito verificador incorrecto
  '0012345675',   // provincia 00
  '2512345675',   // provincia 25
  '1762345675',   // tercer dígito 6
  '171234567',    // 9 dígitos
  '17123456755',  // 11 dígitos
  '17123456X5',   // carácter no numérico
];

const RUCS_VALIDOS = [
  '1790085783001',  // sociedad privada
  '1760001040001',  // entidad pública
  '1790001237001',  // sociedad privada
  '0991122338001',  // sociedad privada
  '0162345670001',  // entidad pública
  '1712345675001',  // persona natural
  '1700102039001',  // persona natural
];

const RUCS_INVALIDOS = [
  'AR1234567',       // no numérico
  '5790185783001',   // provincia 57
  '4750185783001',   // provincia 47
  '17900857A3001',   // carácter no numérico
  '179008578300',    // 12 dígitos
  '17900857830011',  // 14 dígitos
  '9990085783001',   // provincia 99
  '1790001239001',   // verificador incorrecto
  '1790001237000',   // establecimiento 000
  '1770085783001',   // tercer dígito 7
];

// --- Cédulas ---

for (const num of CEDULAS_VALIDAS) {
  test(`validateCedula acepta ${num}`, () => {
    assert.equal(validateCedula(num), true);
  });
}

for (const num of CEDULAS_INVALIDAS) {
  test(`validateCedula rechaza ${num}`, () => {
    assert.equal(validateCedula(num), false);
  });
}

// --- RUC ---

for (const num of RUCS_VALIDOS) {
  test(`validateRuc acepta ${num}`, () => {
    assert.equal(validateRuc(num), true);
  });
}

for (const num of RUCS_INVALIDOS) {
  test(`validateRuc rechaza ${num}`, () => {
    assert.equal(validateRuc(num), false);
  });
}

// --- Clasificación ---

test('classifyRuc identifica persona natural', () => {
  assert.equal(classifyRuc('1712345675001'), 'natural');
});

test('classifyRuc identifica sociedad privada', () => {
  assert.equal(classifyRuc('1790085783001'), 'private_company');
});

test('classifyRuc identifica entidad pública', () => {
  assert.equal(classifyRuc('1760001040001'), 'public_entity');
});

test('classifyRuc devuelve null para RUC inválido', () => {
  assert.equal(classifyRuc('1770085783001'), null);
});

// --- Valores extremos y tipos incorrectos ---

test('validateCedula rechaza null', () => {
  assert.equal(validateCedula(null), false);
});

test('validateCedula rechaza undefined', () => {
  assert.equal(validateCedula(undefined), false);
});

test('validateCedula rechaza número', () => {
  assert.equal(validateCedula(1712345675), false);
});

test('validateCedula rechaza string vacío', () => {
  assert.equal(validateCedula(''), false);
});

test('validateCedula rechaza espacios internos', () => {
  assert.equal(validateCedula('171 234 5675'), false);
});

test('validateRuc rechaza null', () => {
  assert.equal(validateRuc(null), false);
});

test('validateRuc rechaza número', () => {
  assert.equal(validateRuc(1790085783001), false);
});

// --- Provincias límite ---

test('isValidProvince acepta 01', () => {
  assert.equal(isValidProvince('01'), true);
});

test('isValidProvince acepta 24', () => {
  assert.equal(isValidProvince('24'), true);
});

test('isValidProvince acepta 30', () => {
  assert.equal(isValidProvince('30'), true);
});

test('isValidProvince rechaza 00', () => {
  assert.equal(isValidProvince('00'), false);
});

test('isValidProvince rechaza 25', () => {
  assert.equal(isValidProvince('25'), false);
});

test('isValidProvince rechaza 99', () => {
  assert.equal(isValidProvince('99'), false);
});

// --- Establecimientos inválidos ---

test('validateRuc rechaza establecimiento 000 en privada', () => {
  assert.equal(validateRuc('1790001237000'), false);
});

test('validateRuc rechaza establecimiento 0000 en pública', () => {
  assert.equal(validateRuc('0162345670000'), false);
});
