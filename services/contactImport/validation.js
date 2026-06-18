const { validateCedula, classifyRuc } = require('../../validation/ecuadorianIdentification');
const { cleanText, contactDisplayName } = require('./normalization');

const LIMITS = {
  first_names: 200,
  last_names: 200,
  company_name: 250,
  identification: 13,
  phone: 60,
  email: 320,
  address: 500,
};

function validateIdentification(contactType, identification) {
  if (!identification) return null;

  if (contactType === 'person') {
    const valid = validateCedula(identification)
      || classifyRuc(identification) === 'natural';
    return valid ? null : 'La identificación no es una cédula o RUC de persona natural válido.';
  }

  if (contactType === 'company') {
    const type = classifyRuc(identification);
    const valid = type === 'private_company' || type === 'public_entity';
    return valid ? null : 'La identificación no es un RUC de empresa válido.';
  }

  return null;
}

function validateImportRow(row) {
  const source = row.data || {};
  const data = {
    contact_type: cleanText(source.contact_type),
    first_names: cleanText(source.first_names) || null,
    last_names: cleanText(source.last_names) || null,
    company_name: cleanText(source.company_name) || null,
    identification: cleanText(source.identification) || null,
    phone: cleanText(source.phone) || null,
    email: cleanText(source.email) || null,
    address: cleanText(source.address) || null,
  };
  const errors = [];

  if (!['person', 'company'].includes(data.contact_type)) {
    errors.push('El tipo de contacto no es reconocido.');
  } else if (data.contact_type === 'person' && !data.first_names && !data.last_names) {
    errors.push('La persona no tiene nombres ni apellidos.');
  } else if (data.contact_type === 'company' && !data.company_name) {
    errors.push('La empresa no tiene razón social.');
  }

  if (!data.phone && !data.email) {
    errors.push('El contacto no tiene teléfono ni email.');
  }

  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push('El email no tiene un formato válido.');
  }

  for (const [field, maxLength] of Object.entries(LIMITS)) {
    if (data[field] && data[field].length > maxLength) {
      errors.push(`El campo ${field} supera ${maxLength} caracteres.`);
    }
  }

  const identificationError = validateIdentification(
    data.contact_type,
    data.identification,
  );
  if (identificationError) errors.push(identificationError);

  return {
    valid: errors.length === 0,
    data,
    errors,
    displayName: contactDisplayName(data) || '(sin nombre)',
  };
}

module.exports = { validateImportRow, LIMITS };
