const { createConnection } = require('./db/connection');
const { migrate } = require('./db/migrate');
const createContactsRepository = require('./repositories/contactsRepository');

const contacts = [
  // Personas con cédula
  { contact_type: 'person', first_names: 'Alejandro',  last_names: 'Mora',      identification: '0110000007', phone: '099-123-4501', email: 'alejandro.mora@email.com' },
  { contact_type: 'person', first_names: 'Valeria',    last_names: 'Suárez',    identification: '0110002110', phone: '098-234-5612', email: 'valeria.suarez@email.com' },
  { contact_type: 'person', first_names: 'Diego',      last_names: 'Herrera',   identification: '0110004223', phone: '097-345-6723', email: 'diego.herrera@email.com' },
  { contact_type: 'person', first_names: 'Camila',     last_names: 'Torres',    identification: '0110006335', phone: '099-456-7834', email: 'camila.torres@email.com' },
  { contact_type: 'person', first_names: 'Sebastián',  last_names: 'Vega',      identification: '0110008448', phone: '098-567-8945', email: 'sebastian.vega@email.com' },
  { contact_type: 'person', first_names: 'Lucía',      last_names: 'Mendoza',   identification: '0110010550', phone: '097-678-9056', email: 'lucia.mendoza@email.com' },
  { contact_type: 'person', first_names: 'Andrés',     last_names: 'Castillo',  identification: '0110012663', phone: '099-789-0167', email: 'andres.castillo@email.com' },
  { contact_type: 'person', first_names: 'Isabella',   last_names: 'Romero',    identification: '0110014776', phone: '098-890-1278', email: 'isabella.romero@email.com' },
  { contact_type: 'person', first_names: 'Mateo',      last_names: 'Jiménez',   identification: '0110016888', phone: '097-901-2389', email: 'mateo.jimenez@email.com' },
  { contact_type: 'person', first_names: 'Gabriela',   last_names: 'Flores',    identification: '0110018991', phone: '099-012-3490', email: 'gabriela.flores@email.com' },
  { contact_type: 'person', first_names: 'Felipe',     last_names: 'Guerrero',  identification: '0110021102', phone: '098-123-4501', email: 'felipe.guerrero@email.com' },
  { contact_type: 'person', first_names: 'Natalia',    last_names: 'Vargas',    identification: '0110023215', phone: '097-234-5612', email: 'natalia.vargas@email.com' },
  { contact_type: 'person', first_names: 'Rodrigo',    last_names: 'Palacios',  identification: '0110025327', phone: '099-345-6723', email: 'rodrigo.palacios@email.com' },
  { contact_type: 'person', first_names: 'Sofía',      last_names: 'Navarro',   identification: '0110027430', phone: '098-456-7834', email: 'sofia.navarro@email.com' },
  { contact_type: 'person', first_names: 'Cristian',   last_names: 'Lozano',    identification: '0110029543', phone: '097-567-8945', email: 'cristian.lozano@email.com' },
  { contact_type: 'person', first_names: 'Daniela',    last_names: 'Ramos',     identification: '0110031655', phone: '099-678-9056', email: 'daniela.ramos@email.com' },
  { contact_type: 'person', first_names: 'Pablo',      last_names: 'Espinoza',  identification: '0110033768', phone: '098-789-0167', email: 'pablo.espinoza@email.com' },
  { contact_type: 'person', first_names: 'Andrea',     last_names: 'Salazar',   identification: '0110035870', phone: '097-890-1278', email: 'andrea.salazar@email.com' },
  { contact_type: 'person', first_names: 'Jorge',      last_names: 'Medina',    identification: '0110037983', phone: '099-901-2389', email: 'jorge.medina@email.com' },
  { contact_type: 'person', first_names: 'Carolina',   last_names: 'Paredes',   identification: '0110040094', phone: '098-012-3490', email: 'carolina.paredes@email.com' },
  { contact_type: 'person', first_names: 'Tomás',      last_names: 'Aguirre',   identification: '0110042207', phone: '097-123-4501', email: 'tomas.aguirre@email.com' },
  { contact_type: 'person', first_names: 'Paola',      last_names: 'Ortega',    identification: '0110044310', phone: '099-234-5612', email: 'paola.ortega@email.com' },
  { contact_type: 'person', first_names: 'Esteban',    last_names: 'Cárdenas',  identification: '0110046422', phone: '098-345-6723', email: 'esteban.cardenas@email.com' },
  { contact_type: 'person', first_names: 'Mariana',    last_names: 'Benítez',   identification: '0110048535', phone: '097-456-7834', email: 'mariana.benitez@email.com' },
  { contact_type: 'person', first_names: 'Nicolás',    last_names: 'Delgado',   identification: '0110050648', phone: '099-567-8945', email: 'nicolas.delgado@email.com' },
  { contact_type: 'person', first_names: 'Fernanda',   last_names: 'Ríos',      identification: '0110052750', phone: '098-678-9056', email: 'fernanda.rios@email.com' },
  { contact_type: 'person', first_names: 'Álvaro',     last_names: 'Córdova',   identification: '0110054863', phone: '097-789-0167', email: 'alvaro.cordova@email.com' },
  { contact_type: 'person', first_names: 'Verónica',   last_names: 'Ibarra',    identification: '0110056975', phone: '099-890-1278', email: 'veronica.ibarra@email.com' },
  { contact_type: 'person', first_names: 'Ricardo',    last_names: 'Sandoval',  identification: '0110059086', phone: '098-901-2389', email: 'ricardo.sandoval@email.com' },
  { contact_type: 'person', first_names: 'Patricia',   last_names: 'Molina',    identification: '0110061199', phone: '097-012-3490', email: 'patricia.molina@email.com' },
  { contact_type: 'person', first_names: 'Javier',     last_names: 'Cabrera',   identification: '0110063302', phone: '099-123-4502', email: 'javier.cabrera@email.com' },
  { contact_type: 'person', first_names: 'Claudia',    last_names: 'Arévalo',   identification: '0110065414', phone: '098-234-5613', email: 'claudia.arevalo@email.com' },
  { contact_type: 'person', first_names: 'Mauricio',   last_names: 'Serrano',   identification: '0110067527', phone: '097-345-6724', email: 'mauricio.serrano@email.com' },
  { contact_type: 'person', first_names: 'Lorena',     last_names: 'Cáceres',   identification: '0110069630', phone: '099-456-7835', email: 'lorena.caceres@email.com' },
  { contact_type: 'person', first_names: 'Hugo',       last_names: 'Montoya',   identification: '0110071743', phone: '098-567-8946', email: 'hugo.montoya@email.com' },
  { contact_type: 'person', first_names: 'Silvia',     last_names: 'Andrade',   identification: '0110073855', phone: '097-678-9057', email: 'silvia.andrade@email.com' },
  { contact_type: 'person', first_names: 'Ernesto',    last_names: 'Peña',      identification: '0110075967', phone: '099-789-0168', email: 'ernesto.pena@email.com' },
  { contact_type: 'person', first_names: 'Karla',      last_names: 'Zambrano',  identification: '0110078078', phone: '098-890-1279', email: 'karla.zambrano@email.com' },
  { contact_type: 'person', first_names: 'Manuel',     last_names: 'Tapia',     identification: '0110080181', phone: '097-901-2390', email: 'manuel.tapia@email.com' },
  { contact_type: 'person', first_names: 'Elena',      last_names: 'Acosta',    identification: '0110082294', phone: '099-012-3491', email: 'elena.acosta@email.com' },

  // Empresas con RUC de sociedad privada
  { contact_type: 'company', company_name: 'Constructora Andina S.A.',       identification: '0191000005001', phone: '02-234-5678', email: 'info@constructoraandina.com' },
  { contact_type: 'company', company_name: 'Importadora del Pacífico Cía.',  identification: '0191013174001', phone: '04-345-6789', email: 'ventas@importpacifico.com' },
  { contact_type: 'company', company_name: 'TecnoSoluciones Ecuador S.A.',   identification: '0191026349001', phone: '02-456-7890', email: 'soporte@tecnosoluciones.ec' },
  { contact_type: 'company', company_name: 'Alimentos Frescos del Valle',    identification: '0191039513001', phone: '03-567-8901', email: 'pedidos@frescosvalle.com' },
  { contact_type: 'company', company_name: 'Transportes Sierra Norte Cía.',  identification: '0191052684001', phone: '06-678-9012', email: 'logistica@sierranorte.com' },
  { contact_type: 'company', company_name: 'Farmacéutica Nacional S.A.',     identification: '0191065859001', phone: '02-789-0123', email: 'contacto@farmanacional.ec' },
  { contact_type: 'company', company_name: 'Editorial Costa Litoral',        identification: '0191079027001', phone: '04-890-1234', email: 'info@costalitoral.com' },
  { contact_type: 'company', company_name: 'Servicios Ambientales del Sur',  identification: '0191092198001', phone: '07-901-2345', email: 'consultas@ambientalsur.ec' },

  // Empresas con RUC de entidad pública
  { contact_type: 'company', company_name: 'Municipio de Cuenca',            identification: '0161000050001', phone: '07-284-1900', email: 'info@cuenca.gob.ec' },
  { contact_type: 'company', company_name: 'Empresa Pública de Agua',        identification: '0161311720001', phone: '07-283-1500', email: 'atencion@aguapublica.gob.ec' },
];

const db = createConnection();
migrate(db);

const contactsRepository = createContactsRepository(db);

const insertAll = db.transaction((rows) => {
  for (const c of rows) {
    contactsRepository.createContact(c);
  }
});

insertAll(contacts);
db.close();
console.log(`${contacts.length} contactos insertados.`);
