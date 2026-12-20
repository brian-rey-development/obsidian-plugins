async function ensureFolder(vault, path) {
  if (!vault.getAbstractFileByPath(path)) await vault.createFolder(path);
}

module.exports = { ensureFolder };
