const { validateContactInput } = require('../validation/contactInput');

function createContactsController({ contactsRepository }) {
  return {
    index(req, res) {
      const contacts = contactsRepository.listContacts();
      res.render('contacts/index', { title: 'Directorio', contacts });
    },

    search(req, res) {
      const q = (req.query.q || '').trim();
      const contacts = q
        ? contactsRepository.searchContacts(q)
        : contactsRepository.listContacts();
      res.render('contacts/search-results', { layout: false, contacts });
    },

    new(req, res) {
      res.render('contacts/new', {
        title: 'Añadir contacto',
        values: {},
        errors: {},
      });
    },

    create(req, res) {
      const { valid, data, errors } = validateContactInput(req.body);

      if (!valid) {
        return res.status(422).render('contacts/new', {
          title: 'Añadir contacto',
          values: data,
          errors,
        });
      }

      contactsRepository.createContact(data);
      return res.redirect('/');
    },

    show(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      return res.render('contacts/show', { title: contact.display_name, contact });
    },

    edit(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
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
        },
        errors: {},
      });
    },

    update(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      const { valid, data, errors } = validateContactInput(req.body);

      if (!valid) {
        return res.status(422).render('contacts/edit', {
          title: 'Editar contacto',
          contact,
          values: data,
          errors,
        });
      }

      contactsRepository.updateContact(req.params.id, data);
      return res.redirect(`/contacts/${req.params.id}`);
    },
  };
}

module.exports = createContactsController;
