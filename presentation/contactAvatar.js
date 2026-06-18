const AVATAR_COLOR_COUNT = 10;

function getDisplayName(contact = {}) {
  if (contact.contact_type === 'person') {
    return [contact.first_names, contact.last_names].filter(Boolean).join(' ').trim();
  }

  if (contact.contact_type === 'company') {
    return String(contact.company_name || '').trim();
  }

  return String(contact.display_name || contact.name || '').trim();
}

function getCharacters(value) {
  return Array.from(String(value || '').normalize('NFC'))
    .filter(character => /[\p{L}\p{N}]/u.test(character));
}

function firstCharacter(value) {
  return getCharacters(value)[0] || '';
}

function initialsFromName(value) {
  const words = String(value || '')
    .trim()
    .split(/\s+/u)
    .map(word => getCharacters(word).join(''))
    .filter(Boolean);

  if (words.length >= 2) {
    return `${firstCharacter(words[0])}${firstCharacter(words[1])}`;
  }

  return getCharacters(words[0]).slice(0, 2).join('');
}

function getContactInitials(contact = {}) {
  let initials = '';

  if (contact.contact_type === 'person') {
    initials = `${firstCharacter(contact.first_names)}${firstCharacter(contact.last_names)}`;
  } else if (contact.contact_type === 'company') {
    initials = initialsFromName(contact.company_name);
  }

  if (!initials) {
    initials = initialsFromName(getDisplayName(contact));
  }

  return initials ? initials.toLocaleUpperCase('es') : '?';
}

function normalizeColorSource(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/gu, ' ')
    .toLocaleLowerCase('es');
}

function getAvatarColorIndex(displayName, colorCount = AVATAR_COLOR_COUNT) {
  if (!Number.isInteger(colorCount) || colorCount <= 0) {
    throw new RangeError('colorCount debe ser un entero positivo.');
  }

  let hash = 2166136261;

  for (const character of normalizeColorSource(displayName)) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0) % colorCount;
}

function presentContactAvatar(contact = {}) {
  const displayName = getDisplayName(contact);
  const colorIndex = getAvatarColorIndex(displayName);

  return {
    initials: getContactInitials(contact),
    colorClass: `avatar--color-${colorIndex}`,
    hasPhoto: Boolean(contact.has_avatar),
    version: Number(contact.avatar_version) || 0,
  };
}

function presentContact(contact) {
  return {
    ...contact,
    avatar: presentContactAvatar(contact),
  };
}

function presentContacts(contacts) {
  return contacts.map(presentContact);
}

module.exports = {
  AVATAR_COLOR_COUNT,
  getAvatarColorIndex,
  getContactInitials,
  presentContact,
  presentContactAvatar,
  presentContacts,
};
