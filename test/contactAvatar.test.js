const assert = require('node:assert/strict');
const test = require('node:test');

const {
  AVATAR_COLOR_COUNT,
  getAvatarColorIndex,
  getContactInitials,
  presentContactAvatar,
} = require('../presentation/contactAvatar');

test('persona usa inicial de nombres y apellidos', () => {
  assert.equal(getContactInitials({
    contact_type: 'person',
    first_names: 'Juan Carlos',
    last_names: 'Pérez Gómez',
  }), 'JP');
});

test('empresa usa las dos primeras palabras de la razón social', () => {
  assert.equal(getContactInitials({
    contact_type: 'company',
    company_name: 'Acme Servicios Integrales',
  }), 'AS');
});

test('nombre de una palabra usa sus dos primeros caracteres', () => {
  assert.equal(getContactInitials({
    contact_type: 'company',
    company_name: 'Éxito',
  }), 'ÉX');
});

test('registro heredado usa el nombre disponible', () => {
  assert.equal(getContactInitials({ display_name: 'Ana Torres' }), 'AT');
  assert.equal(getContactInitials({ name: 'Solo' }), 'SO');
  assert.equal(getContactInitials({}), '?');
});

test('iniciales ignoran espacios y símbolos iniciales', () => {
  assert.equal(getContactInitials({
    contact_type: 'company',
    company_name: '  #Árbol   & Norte  ',
  }), 'ÁN');
});

test('color es determinista y normaliza mayúsculas y espacios', () => {
  const first = getAvatarColorIndex('Ada Lovelace');
  const second = getAvatarColorIndex('  ADA   LOVELACE ');

  assert.equal(first, second);
  assert.equal(first, getAvatarColorIndex('Ada Lovelace'));
});

test('color siempre pertenece a la paleta', () => {
  for (const name of ['Ada', 'José Pérez', 'Acme S.A.', '北京 公司', '']) {
    const index = getAvatarColorIndex(name);
    assert.ok(index >= 0);
    assert.ok(index < AVATAR_COLOR_COUNT);
  }
});

test('presentación combina iniciales, color y estado de foto', () => {
  const avatar = presentContactAvatar({
    contact_type: 'person',
    first_names: 'Ada',
    last_names: 'Lovelace',
    has_avatar: 1,
    avatar_version: 4,
  });

  assert.equal(avatar.initials, 'AL');
  assert.match(avatar.colorClass, /^avatar--color-\d$/);
  assert.equal(avatar.hasPhoto, true);
  assert.equal(avatar.version, 4);
});
