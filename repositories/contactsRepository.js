const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

const CONTACT_COLUMNS = `
    id,
    name,
    phone,
    email,
    address,
    created_at,
    contact_type,
    first_names,
    last_names,
    company_name,
    identification,
    CASE
      WHEN avatar_data IS NOT NULL AND avatar_mime IS NOT NULL THEN 1
      ELSE 0
    END AS has_avatar,
    avatar_version
`;

const DISPLAY_NAME = `
    CASE contact_type
      WHEN 'person'  THEN TRIM(COALESCE(first_names, '') || ' ' || COALESCE(last_names, ''))
      WHEN 'company' THEN company_name
      ELSE name
    END
`;

const SELECT_ALL = `
  SELECT
    ${CONTACT_COLUMNS},
    ${DISPLAY_NAME} AS display_name
  FROM contacts
  ORDER BY
    LOWER(${DISPLAY_NAME})
`;

const SELECT_BY_ID = `
  SELECT
    ${CONTACT_COLUMNS},
    ${DISPLAY_NAME} AS display_name
  FROM contacts
  WHERE id = ?
`;

function createContactsRepository(db) {
  let fuseIndex = null;
  const insertContact = db.prepare(`
    INSERT INTO contacts (
      name, contact_type, first_names, last_names, company_name,
      identification, phone, email, address
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  function contactValues({
    contact_type,
    first_names,
    last_names,
    company_name,
    identification,
    phone,
    email,
    address,
  }) {
    const displayName = contact_type === 'person'
      ? [first_names, last_names].filter(Boolean).join(' ')
      : company_name;

    return [
      displayName,
      contact_type,
      first_names || null,
      last_names || null,
      company_name || null,
      identification || null,
      phone || null,
      email || null,
      address || null,
    ];
  }

  function buildIndex() {
    const contacts = db.prepare(SELECT_ALL).all();
    fuseIndex = new Fuse(contacts, {
      keys: [
        { name: 'first_names',   getFn: c => normalize(c.first_names) },
        { name: 'last_names',    getFn: c => normalize(c.last_names) },
        { name: 'company_name',  getFn: c => normalize(c.company_name) },
        { name: 'identification', getFn: c => normalize(c.identification) },
        { name: 'phone',         getFn: c => normalize(c.phone) },
        { name: 'email',         getFn: c => normalize(c.email) },
        { name: 'address',       getFn: c => normalize(c.address) },
        { name: 'name',          getFn: c => normalize(c.name) },
      ],
      threshold: 0.4,
    });
    return fuseIndex;
  }

  return {
    listContacts() {
      return db.prepare(SELECT_ALL).all();
    },

    findContactById(id) {
      return db.prepare(SELECT_BY_ID).get(id);
    },

    findContactAvatarById(id) {
      return db.prepare(`
        SELECT avatar_data, avatar_mime, avatar_version
        FROM contacts
        WHERE id = ?
      `).get(id);
    },

    createContact({
      contact_type,
      first_names,
      last_names,
      company_name,
      identification,
      phone,
      email,
      address,
    }) {
      const result = insertContact.run(...contactValues({
        contact_type,
        first_names,
        last_names,
        company_name,
        identification,
        phone,
        email,
        address,
      }));

      fuseIndex = null;
      return result.lastInsertRowid;
    },

    searchContacts(q) {
      const normalizedQ = normalize(q);
      if (!normalizedQ) return this.listContacts();

      const fuse = fuseIndex ?? buildIndex();
      return fuse.search(normalizedQ).map(r => r.item);
    },

    updateContact(id, {
      contact_type,
      first_names,
      last_names,
      company_name,
      identification,
      phone,
      email,
      address,
    }) {
      const displayName = contact_type === 'person'
        ? `${first_names} ${last_names}`
        : company_name;

      const result = db.prepare(`
        UPDATE contacts
        SET name = ?, contact_type = ?, first_names = ?, last_names = ?,
            company_name = ?, identification = ?, phone = ?, email = ?, address = ?
        WHERE id = ?
      `).run(
        displayName,
        contact_type,
        first_names || null,
        last_names || null,
        company_name || null,
        identification,
        phone || null,
        email || null,
        address || null,
        id,
      );

      fuseIndex = null;
      return result;
    },

    updateContactAvatar(id, { data, mime }) {
      return db.prepare(`
        UPDATE contacts
        SET avatar_data = ?, avatar_mime = ?, avatar_version = avatar_version + 1
        WHERE id = ?
      `).run(data, mime, id);
    },

    deleteContactAvatar(id) {
      return db.prepare(`
        UPDATE contacts
        SET avatar_data = NULL, avatar_mime = NULL, avatar_version = avatar_version + 1
        WHERE id = ?
      `).run(id);
    },

    importContacts(rows, classifyRows) {
      const runImport = db.transaction((sourceRows) => {
        const existingContacts = db.prepare(SELECT_ALL).all();
        const result = classifyRows(sourceRows, existingContacts);

        for (const contact of result.contactsToInsert) {
          insertContact.run(...contactValues(contact));
        }

        const { contactsToInsert, ...summary } = result;
        return summary;
      });

      const result = runImport(rows);
      if (result.imported > 0) fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
