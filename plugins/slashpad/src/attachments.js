const { Notice } = require("obsidian");
const { SVG_FOLDER, IMAGE_FOLDER, UNSORTED_FOLDERS, IMAGE_EXTENSIONS } = require("./constants");
const { ensureFolder } = require("./vault-folders");

function targetFolder(file) {
  if (file.extension === "svg") return SVG_FOLDER;
  return IMAGE_EXTENSIONS.includes(file.extension) ? IMAGE_FOLDER : null;
}

async function sortAttachment(app, file) {
  if (!file.extension || !UNSORTED_FOLDERS.includes(file.parent?.path)) return;
  const folder = targetFolder(file);
  if (!folder || folder === file.parent.path) return;
  try {
    await ensureFolder(app.vault, folder);
    await app.fileManager.renameFile(file, `${folder}/${file.name}`);
  } catch (error) {
    new Notice(`Slashpad: could not move ${file.name} (${error.message})`);
  }
}

module.exports = { sortAttachment };
