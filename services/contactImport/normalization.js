function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim().replace(/\s+/g, ' ');
}

function normalizeText(value) {
  return cleanText(value)
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase();
}

function normalizeEmail(value) {
  return cleanText(value).toLowerCase();
}

function normalizePhone(value) {
  const digits = cleanText(value).replace(/\D/g, '');
  if (digits.startsWith('593') && digits.length >= 11) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

function contactDisplayName(contact) {
  if (contact.contact_type === 'company') {
    return cleanText(contact.company_name || contact.name);
  }

  return cleanText([
    contact.first_names,
    contact.last_names,
  ].filter(Boolean).join(' ') || contact.name);
}

module.exports = {
  cleanText,
  normalizeText,
  normalizeEmail,
  normalizePhone,
  contactDisplayName,
};
