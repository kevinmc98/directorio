const {
  contactDisplayName,
  normalizeEmail,
  normalizePhone,
  normalizeText,
} = require('./normalization');
const { validateImportRow } = require('./validation');

function createIndexes() {
  return {
    identification: new Map(),
    nameEmail: new Map(),
    namePhone: new Map(),
    emailPhone: new Map(),
  };
}

function addToIndex(index, key, reference) {
  if (!key) return;
  if (!index.has(key)) index.set(key, new Set());
  index.get(key).add(reference);
}

function contactKeys(contact) {
  const name = normalizeText(contactDisplayName(contact));
  const identification = normalizeText(contact.identification);
  const email = normalizeEmail(contact.email);
  const phone = normalizePhone(contact.phone);

  return {
    name,
    identification,
    nameEmail: name && email ? `${name}|${email}` : '',
    namePhone: name && phone ? `${name}|${phone}` : '',
    emailPhone: email && phone ? `${email}|${phone}` : '',
  };
}

function indexContact(indexes, contact, reference) {
  const keys = contactKeys(contact);
  addToIndex(indexes.identification, keys.identification, reference);
  addToIndex(indexes.nameEmail, keys.nameEmail, reference);
  addToIndex(indexes.namePhone, keys.namePhone, reference);
  addToIndex(indexes.emailPhone, keys.emailPhone, reference);
}

function describeReference(reference) {
  return contactDisplayName(reference.contact) || 'contacto existente';
}

function findDuplicate(indexes, contact) {
  const keys = contactKeys(contact);

  if (keys.identification) {
    const identificationMatches = indexes.identification.get(keys.identification);
    if (identificationMatches && identificationMatches.size > 0) {
      const compatible = [...identificationMatches].filter(reference => (
        contactKeys(reference.contact).name === keys.name
      ));

      if (compatible.length === identificationMatches.size) {
        return {
          status: 'duplicate',
          reason: `Identificación ya registrada para ${describeReference(compatible[0])}.`,
        };
      }

      return {
        status: 'conflict',
        reason: 'La identificación coincide con un contacto de nombre diferente.',
      };
    }
  }

  const matches = new Set();
  for (const [indexName, key] of [
    ['nameEmail', keys.nameEmail],
    ['namePhone', keys.namePhone],
    ['emailPhone', keys.emailPhone],
  ]) {
    if (!key) continue;
    const references = indexes[indexName].get(key);
    if (references) {
      for (const reference of references) matches.add(reference);
    }
  }

  if (matches.size === 1) {
    const [reference] = matches;
    return {
      status: 'duplicate',
      reason: `Ya existe un contacto equivalente: ${describeReference(reference)}.`,
    };
  }

  if (matches.size > 1) {
    return {
      status: 'conflict',
      reason: 'Los datos coinciden con más de un contacto existente.',
    };
  }

  return null;
}

function classifyImportRows(rows, existingContacts) {
  const indexes = createIndexes();
  const contactsToInsert = [];
  const incidents = [];
  let duplicateCount = 0;
  let conflictCount = 0;
  let invalidCount = 0;

  for (const contact of existingContacts) {
    indexContact(indexes, contact, {
      key: `existing:${contact.id}`,
      contact,
    });
  }

  for (const row of rows) {
    const validation = validateImportRow(row);

    if (!validation.valid) {
      invalidCount += 1;
      incidents.push({
        line: row.line,
        name: validation.displayName,
        category: 'Inválido',
        reason: validation.errors.join(' '),
      });
      continue;
    }

    const duplicate = findDuplicate(indexes, validation.data);
    if (duplicate) {
      if (duplicate.status === 'conflict') {
        conflictCount += 1;
      } else {
        duplicateCount += 1;
      }

      incidents.push({
        line: row.line,
        name: validation.displayName,
        category: duplicate.status === 'conflict' ? 'Conflicto' : 'Duplicado',
        reason: duplicate.reason,
      });
      continue;
    }

    contactsToInsert.push(validation.data);
    indexContact(indexes, validation.data, {
      key: `row:${row.line}`,
      contact: validation.data,
    });
  }

  return {
    totalRows: rows.length,
    imported: contactsToInsert.length,
    duplicates: duplicateCount,
    conflicts: conflictCount,
    invalid: invalidCount,
    incidents,
    contactsToInsert,
  };
}

module.exports = {
  classifyImportRows,
  contactKeys,
};
