const { NAME_LENGTH, FNV_OFFSET, FNV_PRIME, HASH_LENGTH } = require("./constants");

function slugify(text) {
  const plain = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return plain.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, NAME_LENGTH).replace(/-+$/, "");
}

function hashText(text) {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME) >>> 0;
  }
  return hash.toString(16).padStart(HASH_LENGTH, "0");
}

module.exports = { slugify, hashText };
