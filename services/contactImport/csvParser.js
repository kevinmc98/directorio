const { parse } = require('csv-parse/sync');
const { ContactImportError } = require('./errors');

const MAX_ROWS = 5000;

function cleanHeader(value) {
  return String(value || '').replace(/^\uFEFF/, '').trim();
}

function parseCsv(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ContactImportError('El archivo CSV está vacío.', 'EMPTY_FILE');
  }

  let headers = [];
  let records;

  try {
    records = parse(buffer.toString('utf8'), {
      bom: true,
      columns(rawHeaders) {
        headers = rawHeaders.map(cleanHeader);
        return headers;
      },
      skip_empty_lines: true,
      relax_column_count: false,
      trim: false,
    });
  } catch (error) {
    throw new ContactImportError(
      `No se pudo interpretar el CSV: ${error.message}`,
      'MALFORMED_CSV',
    );
  }

  if (headers.length === 0 || headers.every(header => !header)) {
    throw new ContactImportError('El CSV no contiene encabezados.', 'MISSING_HEADERS');
  }

  if (records.length === 0) {
    throw new ContactImportError('El CSV no contiene contactos.', 'EMPTY_CSV');
  }

  if (records.length > MAX_ROWS) {
    throw new ContactImportError(
      `El CSV supera el máximo de ${MAX_ROWS} contactos por importación.`,
      'TOO_MANY_ROWS',
    );
  }

  return {
    headers,
    records: records.map((record, index) => ({
      line: index + 2,
      record,
    })),
  };
}

module.exports = { parseCsv, MAX_ROWS };
