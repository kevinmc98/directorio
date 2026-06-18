const { parseCsv } = require('./csvParser');
const { mapRecords } = require('./mappers');
const { classifyImportRows } = require('./deduplication');

function createContactImportService({ contactsRepository }) {
  return {
    importBuffer(buffer, { filename = 'contactos.csv' } = {}) {
      const parsedCsv = parseCsv(buffer);
      const { format, rows } = mapRecords(parsedCsv);
      const result = contactsRepository.importContacts(rows, classifyImportRows);

      return {
        ...result,
        filename,
        format,
        formatLabel: format === 'google' ? 'Google CSV' : 'CSV del directorio',
      };
    },
  };
}

module.exports = createContactImportService;
