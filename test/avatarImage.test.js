const assert = require('node:assert/strict');
const test = require('node:test');

const {
  AvatarValidationError,
  detectImageMime,
  validateAvatarImage,
} = require('../validation/avatarImage');

const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const WEBP = Buffer.from('RIFF0000WEBPVP8 ', 'ascii');

test('detecta firmas PNG, JPEG y WebP', () => {
  assert.equal(detectImageMime(PNG), 'image/png');
  assert.equal(detectImageMime(JPEG), 'image/jpeg');
  assert.equal(detectImageMime(WEBP), 'image/webp');
});

test('acepta imagen cuya firma y MIME coinciden', () => {
  const result = validateAvatarImage({ buffer: PNG, mimetype: 'image/png' });

  assert.equal(result.data, PNG);
  assert.equal(result.mime, 'image/png');
});

test('rechaza archivo vacío o ausente', () => {
  assert.throws(() => validateAvatarImage(), AvatarValidationError);
  assert.throws(
    () => validateAvatarImage({ buffer: Buffer.alloc(0), mimetype: 'image/png' }),
    AvatarValidationError,
  );
});

test('rechaza SVG y contenido que no es imagen', () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

  assert.throws(
    () => validateAvatarImage({ buffer: svg, mimetype: 'image/svg+xml' }),
    AvatarValidationError,
  );
  assert.throws(
    () => validateAvatarImage({ buffer: Buffer.from('texto'), mimetype: 'image/png' }),
    AvatarValidationError,
  );
});

test('rechaza MIME que no coincide con la firma', () => {
  assert.throws(
    () => validateAvatarImage({ buffer: JPEG, mimetype: 'image/png' }),
    AvatarValidationError,
  );
});
