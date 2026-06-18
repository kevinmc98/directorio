function isDigitsOnly(value) {
  return typeof value === 'string' && /^\d+$/.test(value);
}

function isValidProvince(numero) {
  const prov = parseInt(numero.slice(0, 2), 10);
  return (prov >= 1 && prov <= 24) || prov === 30;
}

function checkMod10(digitos) {
  const coefs = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let prod = parseInt(digitos[i], 10) * coefs[i];
    if (prod > 9) prod -= 9;
    suma += prod;
  }
  return (10 - (suma % 10)) % 10;
}

function checkMod11Private(digitos) {
  const coefs = [4, 3, 2, 7, 6, 5, 4, 3, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    suma += parseInt(digitos[i], 10) * coefs[i];
  }
  const residuo = suma % 11;
  if (residuo === 0) return 0;
  const resultado = 11 - residuo;
  return resultado === 10 ? -1 : resultado;
}

function checkMod11Public(digitos) {
  const coefs = [3, 2, 7, 6, 5, 4, 3, 2];
  let suma = 0;
  for (let i = 0; i < 8; i++) {
    suma += parseInt(digitos[i], 10) * coefs[i];
  }
  const residuo = suma % 11;
  if (residuo === 0) return 0;
  const resultado = 11 - residuo;
  return resultado === 10 ? -1 : resultado;
}

function validateCedula(numero) {
  if (!isDigitsOnly(numero)) return false;
  if (numero.length !== 10) return false;
  if (!isValidProvince(numero)) return false;
  if (parseInt(numero[2], 10) > 5) return false;
  return checkMod10(numero) === parseInt(numero[9], 10);
}

function classifyRuc(numero) {
  if (!isDigitsOnly(numero)) return null;
  if (numero.length !== 13) return null;
  if (!isValidProvince(numero)) return null;

  const tercero = parseInt(numero[2], 10);

  if (tercero <= 5) {
    if (!validateCedula(numero.slice(0, 10))) return null;
    if (parseInt(numero.slice(10), 10) < 1) return null;
    return 'natural';
  }

  if (tercero === 6) {
    const esperado = checkMod11Public(numero);
    if (esperado === -1 || esperado !== parseInt(numero[8], 10)) return null;
    if (parseInt(numero.slice(9), 10) < 1) return null;
    return 'public_entity';
  }

  if (tercero === 9) {
    const esperado = checkMod11Private(numero);
    if (esperado === -1 || esperado !== parseInt(numero[9], 10)) return null;
    if (parseInt(numero.slice(10), 10) < 1) return null;
    return 'private_company';
  }

  return null;
}

function validateRuc(numero) {
  return classifyRuc(numero) !== null;
}

module.exports = {
  isValidProvince,
  validateCedula,
  classifyRuc,
  validateRuc,
};
