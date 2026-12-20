const { Notice, Plugin } = require("obsidian");
const { DEFAULT_SETTINGS, INDEX_EVENTS } = require("./constants");
const { findMentions } = require("./mentions");
const { buildTitleIndex, matchPrefix } = require("./titles");
const { AutoLinkerSettings } = require("./settings");
const { LinkModal } = require("./ui/link-modal");
const { LiveSuggest } = require("./ui/live-suggest");

module.exports = class AutoLinker extends Plugin {
  async onload() {
    this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };
    this.index = null;
    const invalidate = () => (this.index = null);
    INDEX_EVENTS.forEach((name) => this.registerEvent(this.app.vault.on(name, invalidate)));
    this.registerEvent(this.app.metadataCache.on("changed", invalidate));
    this.registerEditorSuggest(new LiveSuggest(this));
    this.addCommand({ id: "link-note", name: "Link concepts in this note", editorCallback: (editor, view) => this.linkNote(editor, view) });
    this.addSettingTab(new AutoLinkerSettings(this.app, this));
  }

  titles() {
    this.index ??= buildTitleIndex(this.app);
    return this.index;
  }

  matchesPrefix(phrase) {
    return matchPrefix(this.titles(), phrase, this.app.workspace.getActiveFile()?.path);
  }

  linkNote(editor, view) {
    const mentions = findMentions(editor.getValue(), this.titles(), view.file?.path);
    if (!mentions.length) return void new Notice("No unlinked mentions found");
    new LinkModal(this, editor, mentions, view.file?.path ?? "").open();
  }
};
