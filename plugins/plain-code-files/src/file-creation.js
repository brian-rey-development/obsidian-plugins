const { Notice } = require("obsidian");
const { nameProblem } = require("./file-names");

async function createFile(plugin, folder, name) {
  if (!name) return;
  const problem = nameProblem(name);
  if (problem) return new Notice(problem);
  const { app } = plugin;
  const path = folder.isRoot() ? name : `${folder.path}/${name}`;
  if (await app.vault.adapter.exists(path)) return new Notice(`${name} already exists`);
  try {
    const file = await app.vault.create(path, "");
    await plugin.supportExtension(file.extension);
    await app.workspace.getLeaf(true).openFile(file);
  } catch (error) {
    new Notice(`Could not create ${name}. ${error.message}`);
  }
}

module.exports = { createFile };
