const path = require('path');
const express = require('express');
const { engine } = require('express-handlebars');

const { createConnection } = require('./db/connection');
const { migrate } = require('./db/migrate');
const createContactsRepository = require('./repositories/contactsRepository');
const createContactsController = require('./controllers/contactsController');
const createContactsRoutes = require('./routes/contactsRoutes');
const createContactImportService = require('./services/contactImport/importContacts');

function createApp(options = {}) {
  const db = options.db || createConnection(options.dbPath);
  migrate(db);

  const app = express();
  const contactsRepository = createContactsRepository(db);
  const contactImportService = createContactImportService({ contactsRepository });
  const contactsController = createContactsController({
    contactsRepository,
    contactImportService,
  });

  app.engine('handlebars', engine({
    defaultLayout: 'main',
    helpers: {
      defaultValue(value) {
        return value || '—';
      },
      formatDate(value) {
        return value ? String(value).slice(0, 10) : '—';
      },
      eq(a, b) {
        return a === b;
      },
      contactTypeLabel(type) {
        if (type === 'person') return 'Persona';
        if (type === 'company') return 'Empresa';
        return '—';
      },
      identificationValue(value) {
        return value || 'Pendiente';
      },
    },
  }));
  app.set('view engine', 'handlebars');
  app.set('views', path.join(__dirname, 'views'));

  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.urlencoded({ extended: false }));
  app.use('/', createContactsRoutes(contactsController));

  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Página no encontrada',
      message: 'La página solicitada no existe.',
    });
  });

  app.locals.db = db;

  return app;
}

module.exports = { createApp };
