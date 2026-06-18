const { validateCedula, classifyRuc } = require('./ecuadorianIdentification');

function validateContactInput(body, options = {}) {
  const errors = {};
  const { allowMissingIdentification = false } = options;

  const contactType = (body.contact_type || '').trim();
  const firstName = (body.first_names || '').trim();
  const lastName = (body.last_names || '').trim();
  const companyName = (body.company_name || '').trim();
  const identification = (body.identification || '').trim();
  const phone = (body.phone || '').trim() || null;
  const email = (body.email || '').trim() || null;
  const address = (body.address || '').trim() || null;

  if (contactType !== 'person' && contactType !== 'company') {
    errors.contact_type = 'Seleccione un tipo de contacto válido.';
  }

  if (contactType === 'person') {
    if (!firstName) {
      errors.first_names = 'Ingrese los nombres.';
    }
    if (!lastName) {
      errors.last_names = 'Ingrese los apellidos.';
    }
  }

  if (contactType === 'company') {
    if (!companyName) {
      errors.company_name = 'Ingrese la razón social.';
    }
  }

  if (!identification && !allowMissingIdentification) {
    errors.identification = 'Ingrese la identificación.';
  } else if (contactType === 'person') {
    if (identification) {
      const isCedula = validateCedula(identification);
      const rucType = classifyRuc(identification);
      if (!isCedula && rucType !== 'natural') {
        errors.identification = 'Ingrese una cédula válida o RUC de persona natural.';
      }
    }
  } else if (contactType === 'company') {
    if (identification) {
      const rucType = classifyRuc(identification);
      if (rucType !== 'private_company' && rucType !== 'public_entity') {
        errors.identification = 'Ingrese un RUC de empresa válido.';
      }
    }
  }

  const data = {
    contact_type: contactType || null,
    first_names: contactType === 'person' ? firstName : null,
    last_names: contactType === 'person' ? lastName : null,
    company_name: contactType === 'company' ? companyName : null,
    identification: identification || null,
    phone,
    email,
    address,
  };

  const valid = Object.keys(errors).length === 0;

  return { valid, data, errors };
}

module.exports = { validateContactInput };
