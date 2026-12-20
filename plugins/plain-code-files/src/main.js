const { Plugin, TFolder } = require("obsidian");
const { CodeFileView } = require("./code-view");
const {
  COMMAND_ID,
  MODES,
  NEW_FILE_ICON,
  NEW_FILE_TITLE,
  NEW_ITEMS_SECTION,
  VIEW_TYPE,
} = require("./constants");
const { createFile } = require("./file-creation");
const { NewFileModal } = require("./new-file-modal");

module.exports = class PlainCodeFiles extends Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new CodeFileView(leaf));
    this.addedExtensions = (await this.loadData())?.extensions ?? [];
    [...Object.keys(MODES), ...this.addedExtensions].forEach((ext) => this.claimExtension(ext));
    this.addCommand({
      id: COMMAND_ID,
      name: NEW_FILE_TITLE,
      callback: () => this.promptNewFile(this.activeFolder()),
    });
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, target) => this.addNewFileItem(menu, target))
    );
  }

  claimExtension(extension) {
    if (this.app.viewRegistry.getTypeByExtension(extension)) return false;
    this.registerExtensions([extension], VIEW_TYPE);
    return true;
  }

  addNewFileItem(menu, target) {
    if (!(target instanceof TFolder)) return;
    menu.addItem((item) =>
      item
        .setTitle(NEW_FILE_TITLE)
        .setIcon(NEW_FILE_ICON)
        .setSection(NEW_ITEMS_SECTION)
        .onClick(() => this.promptNewFile(target))
    );
  }

  activeFolder() {
    const activePath = this.app.workspace.getActiveFile()?.path ?? "";
    return this.app.fileManager.getNewFileParent(activePath);
  }

  promptNewFile(folder) {
    new NewFileModal(this.app, (name) => createFile(this, folder, name)).open();
  }

  async supportExtension(extension) {
    if (!this.claimExtension(extension)) return;
    this.addedExtensions = [...new Set([...this.addedExtensions, extension])];
    await this.saveData({ extensions: this.addedExtensions });
  }
};
