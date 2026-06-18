const { ContactImportError } = require('./errors');
const { cleanText, normalizeText } = require('./normalization');

const LOCAL_HEADERS = [
  'tipo',
  'nombres',
  'apellidos',
  'razon_social',
  'telefono',
  'email',
  'direccion',
];

function normalizedHeader(value) {
  return normalizeText(value).replace(/\s+/g, ' ');
}

function detectFormat(headers) {
  const normalized = new Set(headers.map(normalizedHeader));
  const isLocal = LOCAL_HEADERS.every(header => normalized.has(header));

  if (isLocal) return 'local';

  const hasGoogleName = headers.some(header => (
    /^(name|first name|given name|last name|family name|organization name)$/i.test(header)
    || /^organization \d+ - name$/i.test(header)
  ));
  const hasGoogleContactData = headers.some(header => (
    /^(e-?mail|phone) \d+ - value$/i.test(header)
    || /^address \d+ - (formatted|street|city|region|postal code|country)$/i.test(header)
    || /^(e-?mail|phone|address)$/i.test(header)
  ));

  if (hasGoogleName && hasGoogleContactData) return 'google';

  throw new ContactImportError(
    'El formato del CSV no es reconocido. Use el archivo del ejercicio o una exportación Google CSV.',
    'UNKNOWN_FORMAT',
  );
}

function getField(record, names) {
  const entries = Object.entries(record);
  for (const name of names) {
    const match = entries.find(([header]) => header.toLowerCase() === name.toLowerCase());
    if (match && cleanText(match[1])) return cleanText(match[1]);
  }
  return '';
}

function firstMatchingField(record, pattern) {
  for (const [header, value] of Object.entries(record)) {
    pattern.lastIndex = 0;
    if (pattern.test(header) && cleanText(value)) {
      return cleanText(value);
    }
  }
  return '';
}

function googleAddress(record) {
  const formatted = firstMatchingField(record, /^address \d+ - formatted$/i);
  if (formatted) return formatted;

  const groups = new Map();
  for (const [header, value] of Object.entries(record)) {
    const match = header.match(
      /^address (\d+) - (street|city|region|postal code|country)$/i,
    );
    if (!match || !cleanText(value)) continue;

    const index = Number(match[1]);
    if (!groups.has(index)) groups.set(index, []);
    groups.get(index).push(cleanText(value));
  }

  const firstGroup = [...groups.entries()].sort((a, b) => a[0] - b[0])[0];
  return firstGroup ? firstGroup[1].join(', ') : '';
}

function mapLocalRecord(record) {
  const type = normalizeText(record.tipo);

  return {
    contact_type: type === 'persona'
      ? 'person'
      : type === 'empresa'
        ? 'company'
        : type,
    first_names: cleanText(record.nombres),
    last_names: cleanText(record.apellidos),
    company_name: cleanText(record.razon_social),
    identification: cleanText(record.identificacion),
    phone: cleanText(record.telefono),
    email: cleanText(record.email),
    address: cleanText(record.direccion),
  };
}

function mapGoogleRecord(record) {
  let firstNames = getField(record, ['First Name', 'Given Name']);
  const lastNames = getField(record, ['Last Name', 'Family Name']);
  const companyName = firstMatchingField(record, /^organization \d+ - name$/i)
    || getField(record, ['Organization Name']);

  if (!firstNames && !lastNames) {
    firstNames = getField(record, ['Name']);
  }

  const hasPersonalName = Boolean(firstNames || lastNames);

  return {
    contact_type: hasPersonalName ? 'person' : 'company',
    first_names: firstNames,
    last_names: lastNames,
    company_name: hasPersonalName ? '' : companyName,
    identification: '',
    phone: firstMatchingField(record, /^phone \d+ - value$/i)
      || getField(record, ['Phone']),
    email: firstMatchingField(record, /^e-?mail \d+ - value$/i)
      || getField(record, ['Email', 'E-mail']),
    address: googleAddress(record) || getField(record, ['Address']),
  };
}

function mapRecords(parsedCsv) {
  const format = detectFormat(parsedCsv.headers);
  const mapper = format === 'local' ? mapLocalRecord : mapGoogleRecord;

  return {
    format,
    rows: parsedCsv.records.map(({ line, record }) => ({
      line,
      data: mapper(record),
    })),
  };
}

module.exports = {
  detectFormat,
  mapLocalRecord,
  mapGoogleRecord,
  mapRecords,
};
