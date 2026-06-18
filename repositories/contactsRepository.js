const Fuse = require('fuse.js');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

const SELECT_ALL = `
  SELECT *,
    CASE contact_type
      WHEN 'person'  THEN first_names || ' ' || last_names
      WHEN 'company' THEN company_name
      ELSE name
    END AS display_name
  FROM contacts
  ORDER BY
    CASE contact_type
      WHEN 'person'  THEN LOWER(first_names || ' ' || last_names)
      WHEN 'company' THEN LOWER(company_name)
      ELSE LOWER(name)
    END
`;

const SELECT_BY_ID = `
  SELECT *,
    CASE contact_type
      WHEN 'person'  THEN first_names || ' ' || last_names
      WHEN 'company' THEN company_name
      ELSE name
    END AS display_name
  FROM contacts
  WHERE id = ?
`;

function createContactsRepository(db) {
  let fuseIndex = null;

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

    createContact({ contact_type, first_names, last_names, company_name, identification, phone, email }) {
      const displayName = contact_type === 'person'
        ? `${first_names} ${last_names}`
        : company_name;

      const result = db.prepare(`
        INSERT INTO contacts (name, contact_type, first_names, last_names, company_name, identification, phone, email)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        displayName,
        contact_type,
        first_names || null,
        last_names || null,
        company_name || null,
        identification,
        phone || null,
        email || null,
      );

      fuseIndex = null;
      return result.lastInsertRowid;
    },

    searchContacts(q) {
      const normalizedQ = normalize(q);
      if (!normalizedQ) return this.listContacts();

      const fuse = fuseIndex ?? buildIndex();
      return fuse.search(normalizedQ).map(r => r.item);
    },

    updateContact(id, { contact_type, first_names, last_names, company_name, identification, phone, email }) {
      const displayName = contact_type === 'person'
        ? `${first_names} ${last_names}`
        : company_name;

      const result = db.prepare(`
        UPDATE contacts
        SET name = ?, contact_type = ?, first_names = ?, last_names = ?,
            company_name = ?, identification = ?, phone = ?, email = ?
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
        id,
      );

      fuseIndex = null;
      return result;
    },
  };
}

module.exports = createContactsRepository;
