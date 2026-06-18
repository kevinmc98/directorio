const multer = require('multer');

const { MAX_AVATAR_BYTES } = require('../validation/avatarImage');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
}).single('avatar');

function messageForMulterError(error) {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return 'La imagen no puede superar 2 MiB.';
  }

  if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
    return 'Adjunte una sola imagen en el campo de avatar.';
  }

  return 'No se pudo procesar el archivo adjunto.';
}

function avatarUpload(req, res, next) {
  upload(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      req.avatarUploadError = messageForMulterError(error);
      return next();
    }

    return next(error);
  });
}

module.exports = { avatarUpload };
