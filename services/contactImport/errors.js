class ContactImportError extends Error {
  constructor(message, code = 'INVALID_IMPORT') {
    super(message);
    this.name = 'ContactImportError';
    this.code = code;
  }
}

module.exports = { ContactImportError };
