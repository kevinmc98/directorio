const { validateContactInput } = require('../validation/contactInput');
const {
  presentContact,
  presentContacts,
} = require('../presentation/contactAvatar');
const {
  AvatarValidationError,
  validateAvatarImage,
} = require('../validation/avatarImage');
const { ContactImportError } = require('../services/contactImport/errors');

function createContactsController({ contactsRepository, contactImportService }) {
  function renderNotFound(res) {
    return res.status(404).render('error', {
      title: 'Contacto no encontrado',
      message: 'Contacto no encontrado',
    });
  }

  function renderContact(res, contact, options = {}) {
    const presentedContact = presentContact(contact);

    return res.status(options.status || 200).render('contacts/show', {
      title: presentedContact.display_name,
      contact: presentedContact,
      avatarError: options.avatarError,
    });
  }

  return {
    index(req, res) {
      const q = (req.query.q || '').trim();
      const contacts = presentContacts(q
        ? contactsRepository.searchContacts(q)
        : contactsRepository.listContacts());
      res.render('contacts/index', { title: 'Directorio', contacts, q });
    },

    search(req, res) {
      const q = (req.query.q || '').trim();
      const contacts = presentContacts(q
        ? contactsRepository.searchContacts(q)
        : contactsRepository.listContacts());
      res.render('contacts/search-results', { layout: false, contacts });
    },

    new(req, res) {
      res.render('contacts/new', {
        title: 'Añadir contacto',
        values: {},
        errors: {},
      });
    },

    showImportForm(req, res) {
      return res.render('contacts/import', {
        title: 'Importar contactos',
      });
    },

    importContacts(req, res, next) {
      if (!req.file) {
        return res.status(422).render('contacts/import', {
          title: 'Importar contactos',
          error: 'Seleccione un archivo CSV.',
        });
      }

      try {
        const result = contactImportService.importBuffer(req.file.buffer, {
          filename: req.file.originalname,
        });

        return res.render('contacts/import-result', {
          title: 'Resultado de importación',
          result,
        });
      } catch (error) {
        if (error instanceof ContactImportError) {
          return res.status(422).render('contacts/import', {
            title: 'Importar contactos',
            error: error.message,
          });
        }

        return next(error);
      }
    },

    importUploadError(req, res, error) {
      const fileTooLarge = error.code === 'LIMIT_FILE_SIZE';
      return res.status(fileTooLarge ? 413 : 422).render('contacts/import', {
        title: 'Importar contactos',
        error: fileTooLarge
          ? 'El archivo supera el límite de 2 MB.'
          : error.message,
      });
    },

    create(req, res) {
      if (req.avatarUploadError) {
        const { valid, data, errors } = validateContactInput(req.body);
        errors.avatar = req.avatarUploadError;
        return res.status(422).render('contacts/new', {
          title: 'Añadir contacto',
          values: valid ? data : req.body,
          errors,
        });
      }

      const { valid, data, errors } = validateContactInput(req.body);

      if (!valid) {
        return res.status(422).render('contacts/new', {
          title: 'Añadir contacto',
          values: data,
          errors,
        });
      }

      const contactId = contactsRepository.createContact(data);

      if (req.file) {
        try {
          const avatar = validateAvatarImage(req.file);
          contactsRepository.updateContactAvatar(contactId, avatar);
        } catch (error) {
          if (error instanceof AvatarValidationError) {
            return res.status(422).render('contacts/new', {
              title: 'Añadir contacto',
              values: data,
              errors: { avatar: error.message },
            });
          }
          throw error;
        }
      }

      return res.redirect('/');
    },

    show(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      return renderContact(res, contact);
    },

    edit(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      return res.render('contacts/edit', {
        title: 'Editar contacto',
        contact,
        values: {
          contact_type: contact.contact_type,
          first_names: contact.first_names,
          last_names: contact.last_names,
          company_name: contact.company_name,
          identification: contact.identification,
          phone: contact.phone,
          email: contact.email,
          address: contact.address,
        },
        errors: {},
        identificationOptional: !contact.identification,
      });
    },

    update(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      if (req.avatarUploadError) {
        const { valid, data, errors } = validateContactInput(req.body, {
          allowMissingIdentification: !contact.identification,
        });
        errors.avatar = req.avatarUploadError;
        return res.status(422).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          values: valid ? data : req.body,
          errors,
          identificationOptional: !contact.identification,
        });
      }

      const { valid, data, errors } = validateContactInput(req.body, {
        allowMissingIdentification: !contact.identification,
      });

      if (!valid) {
        return res.status(422).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          values: data,
          errors,
          identificationOptional: !contact.identification,
        });
      }

      contactsRepository.updateContact(req.params.id, data);

      if (req.file) {
        try {
          const avatar = validateAvatarImage(req.file);
          contactsRepository.updateContactAvatar(req.params.id, avatar);
        } catch (error) {
          if (error instanceof AvatarValidationError) {
            return res.status(422).render('contacts/edit', {
              title: 'Editar contacto',
              contact,
              values: data,
              errors: { avatar: error.message },
              identificationOptional: !contact.identification,
            });
          }
          throw error;
        }
      }

      return res.redirect(`/contacts/${req.params.id}`);
    },

    avatar(req, res) {
      const avatar = contactsRepository.findContactAvatarById(req.params.id);

      if (!avatar || !avatar.avatar_data || !avatar.avatar_mime) {
        return res.status(404).end();
      }

      res.set({
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Type': avatar.avatar_mime,
        'X-Content-Type-Options': 'nosniff',
      });
      return res.send(avatar.avatar_data);
    },

    uploadAvatar(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      if (req.avatarUploadError) {
        return renderContact(res, contact, {
          status: 422,
          avatarError: req.avatarUploadError,
        });
      }

      try {
        const avatar = validateAvatarImage(req.file);
        contactsRepository.updateContactAvatar(req.params.id, avatar);
        return res.redirect(`/contacts/${req.params.id}`);
      } catch (error) {
        if (error instanceof AvatarValidationError) {
          return renderContact(res, contact, {
            status: 422,
            avatarError: error.message,
          });
        }

        throw error;
      }
    },

    deleteAvatar(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return renderNotFound(res);
      }

      contactsRepository.deleteContactAvatar(req.params.id);
      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
