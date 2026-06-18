const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

class AvatarValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AvatarValidationError';
  }
}

function hasBytes(buffer, offset, bytes) {
  return bytes.every((byte, index) => buffer[offset + index] === byte);
}

function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  if (buffer.length >= 8 && hasBytes(buffer, 0, [
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ])) {
    return 'image/png';
  }

  if (buffer.length >= 3 && hasBytes(buffer, 0, [0xff, 0xd8, 0xff])) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function validateAvatarImage(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AvatarValidationError('Seleccione una imagen para el avatar.');
  }

  if (file.buffer.length > MAX_AVATAR_BYTES) {
    throw new AvatarValidationError('La imagen no puede superar 2 MiB.');
  }

  if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
    throw new AvatarValidationError('Use una imagen PNG, JPEG o WebP.');
  }

  const detectedMime = detectImageMime(file.buffer);

  if (!detectedMime || detectedMime !== file.mimetype) {
    throw new AvatarValidationError('El contenido del archivo no corresponde a una imagen válida.');
  }

  return {
    data: file.buffer,
    mime: detectedMime,
  };
}

module.exports = {
  ALLOWED_IMAGE_MIMES,
  AvatarValidationError,
  MAX_AVATAR_BYTES,
  detectImageMime,
  validateAvatarImage,
};
