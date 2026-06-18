const express = require('express');
const path = require('path');
const multer = require('multer');
const { avatarUpload } = require('../middleware/avatarUpload');

function createContactsRoutes(contactsController) {
  const router = express.Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 2 * 1024 * 1024,
      files: 1,
    },
    fileFilter(req, file, callback) {
      if (path.extname(file.originalname).toLowerCase() !== '.csv') {
        const error = new Error('El archivo debe tener extensión .csv.');
        error.code = 'INVALID_FILE_TYPE';
        return callback(error);
      }
      return callback(null, true);
    },
  });

  function uploadCsv(req, res, next) {
    upload.single('contacts_file')(req, res, (error) => {
      if (error) {
        return contactsController.importUploadError(req, res, error);
      }
      return next();
    });
  }

  router.get('/', contactsController.index);
  router.get('/contacts/import', contactsController.showImportForm);
  router.post('/contacts/import', uploadCsv, contactsController.importContacts);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', avatarUpload, contactsController.create);
  router.get('/contacts/:id/avatar', contactsController.avatar);
  router.post('/contacts/:id/avatar', avatarUpload, contactsController.uploadAvatar);
  router.post('/contacts/:id/avatar/delete', contactsController.deleteAvatar);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', avatarUpload, contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
