const { EditorSuggest, Modal, Notice, Plugin, PluginSettingTab, Setting } = require("obsidian");

const DEFAULT_SETTINGS = { live: true, minChars: 4 };
const MIN_TITLE_LENGTH = 3;
const MAX_SUGGESTIONS = 6;
const MAX_WORDS_BACK = 4;
const SNIPPET_RADIUS = 36;
const PROTECTED = /^---\n[\s\S]*?\n---|^[ \t]*(```|~~~)[\s\S]*?(?:\1|$(?![\s\S]))|`[^`\n]*`|\$\$[\s\S]*?\$\$|\$[^$\n]+\$|!?\[\[[^\]]*\]\]|!?\[[^\]\n]*\]\([^)\n]*\)|https?:\/\/\S+|^#{1,6}[ \t].*$/gm;
const WORD_EDGE = "[\\p{L}\\p{N}_]";
const TRAILING_WORDS = /[\p{L}\p{N}][\p{L}\p{N}'’\- ]*$/u;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const blank = (match) => " ".repeat(match.length);

function titlePattern(title) {
  return new RegExp(`(?<!${WORD_EDGE})${escapeRegex(title)}(?!${WORD_EDGE})`, "giu");
}

function findMentions(text, titles, selfPath) {
  const masked = text.replace(PROTECTED, blank);
  const taken = [];
  const mentions = [];
  for (const entry of titles) {
    if (entry.file.path === selfPath) continue;
    const match = titlePattern(entry.title).exec(masked);
    if (!match) continue;
    const range = { start: match.index, end: match.index + match[0].length };
    if (taken.some((other) => range.start < other.end && range.end > other.start)) continue;
    taken.push(range);
    mentions.push({ ...range, text: text.slice(range.start, range.end), file: entry.file });
  }
  return mentions.sort((a, b) => a.start - b.start);
}

class LinkModal extends Modal {
  constructor(plugin, editor, mentions, sourcePath) {
    super(plugin.app);
    this.plugin = plugin;
    this.editor = editor;
    this.mentions = mentions.map((mention) => ({ ...mention, on: true }));
    this.sourcePath = sourcePath;
  }

  onOpen() {
    this.titleEl.setText("Link concepts");
    const list = this.contentEl.createDiv({ cls: "autolink-list" });
    this.mentions.forEach((mention) => this.renderRow(list, mention));
    const apply = this.contentEl.createEl("button", { text: "Apply links", cls: "mod-cta" });
    apply.addEventListener("click", () => this.apply());
  }

  renderRow(list, mention) {
    const row = list.createEl("label", { cls: "autolink-row" });
    const box = row.createEl("input", { type: "checkbox" });
    box.checked = true;
    box.addEventListener("change", () => (mention.on = box.checked));
    const text = row.createDiv({ cls: "autolink-text" });
    text.createEl("strong", { text: mention.text });
    text.createSpan({ cls: "autolink-target", text: `  ${mention.file.path}` });
    text.createDiv({ cls: "autolink-snippet", text: this.snippet(mention) });
  }

  snippet(mention) {
    const doc = this.editor.getValue();
    return doc.slice(Math.max(0, mention.start - SNIPPET_RADIUS), mention.end + SNIPPET_RADIUS).replace(/\s+/g, " ");
  }

  apply() {
    const chosen = this.mentions.filter((mention) => mention.on).sort((a, b) => b.start - a.start);
    for (const mention of chosen) {
      const alias = mention.text === mention.file.basename ? undefined : mention.text;
      const link = this.app.fileManager.generateMarkdownLink(mention.file, this.sourcePath, undefined, alias);
      this.editor.replaceRange(link, this.editor.offsetToPos(mention.start), this.editor.offsetToPos(mention.end));
    }
    this.close();
  }

  onClose() {
    this.contentEl.empty();
  }
}

class LiveSuggest extends EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onTrigger(cursor, editor) {
    const { live, minChars } = this.plugin.settings;
    if (!live) return null;
    const before = editor.getLine(cursor.line).slice(0, cursor.ch);
    if (this.insideLink(before) || this.insideFence(editor, cursor.line)) return null;
    const typed = this.typedPhrase(before, minChars);
    if (!typed) return null;
    return { start: { line: cursor.line, ch: cursor.ch - typed.length }, end: cursor, query: typed };
  }

  insideLink(before) {
    return before.lastIndexOf("[[") > before.lastIndexOf("]]") || /\]\([^)]*$/.test(before);
  }

  insideFence(editor, line) {
    let fences = 0;
    for (let index = 0; index < line; index += 1) if (/^\s*(```|~~~)/.test(editor.getLine(index))) fences += 1;
    return fences % 2 === 1;
  }

  typedPhrase(before, minChars) {
    const tail = before.match(TRAILING_WORDS)?.[0];
    if (!tail) return null;
    const words = tail.split(" ");
    for (let take = Math.min(words.length, MAX_WORDS_BACK); take >= 1; take -= 1) {
      const phrase = words.slice(-take).join(" ");
      const atEdge = !before.slice(0, before.length - phrase.length).match(/[\p{L}\p{N}]$/u);
      if (atEdge && phrase.length >= minChars && this.plugin.matchesPrefix(phrase).length) return phrase;
    }
    return null;
  }

  getSuggestions({ query }) {
    return this.plugin.matchesPrefix(query).slice(0, MAX_SUGGESTIONS);
  }

  renderSuggestion(entry, el) {
    el.createEl("strong", { text: entry.title });
    el.createSpan({ cls: "autolink-target", text: `  ${entry.file.parent?.path ?? ""}` });
  }

  selectSuggestion(entry) {
    const { editor, start, end } = this.context;
    const sourcePath = this.app.workspace.getActiveFile()?.path ?? "";
    const alias = entry.title === entry.file.basename ? undefined : entry.title;
    editor.replaceRange(this.app.fileManager.generateMarkdownLink(entry.file, sourcePath, undefined, alias), start, end);
  }
}

module.exports = class AutoLinker extends Plugin {
  async onload() {
    this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };
    this.index = null;
    const stale = () => (this.index = null);
    ["create", "delete", "rename"].forEach((name) => this.registerEvent(this.app.vault.on(name, stale)));
    this.registerEvent(this.app.metadataCache.on("changed", stale));
    this.registerEditorSuggest(new LiveSuggest(this));
    this.addCommand({ id: "link-note", name: "Link concepts in this note", editorCallback: (editor, view) => this.linkNote(editor, view) });
    this.addSettingTab(new AutoLinkerSettings(this.app, this));
  }

  titles() {
    if (this.index) return this.index;
    const entries = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      const aliases = [].concat(this.app.metadataCache.getFileCache(file)?.frontmatter?.aliases ?? []);
      [file.basename, ...aliases].map(String).filter((title) => title.length >= MIN_TITLE_LENGTH).forEach((title) => entries.push({ title, file }));
    }
    this.index = entries.sort((a, b) => b.title.length - a.title.length);
    return this.index;
  }

  matchesPrefix(phrase) {
    const needle = phrase.toLowerCase();
    const current = this.app.workspace.getActiveFile()?.path;
    return this.titles().filter((entry) => entry.file.path !== current && entry.title.length > phrase.length && entry.title.toLowerCase().startsWith(needle));
  }

  linkNote(editor, view) {
    const mentions = findMentions(editor.getValue(), this.titles(), view.file?.path);
    if (!mentions.length) return void new Notice("No unlinked mentions found");
    new LinkModal(this, editor, mentions, view.file?.path ?? "").open();
  }
};

class AutoLinkerSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl, plugin } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName("Suggest links while typing")
      .setDesc("Shows a note name after you type the first letters of it.")
      .addToggle((toggle) => toggle.setValue(plugin.settings.live).onChange((value) => this.save({ live: value })));
    new Setting(containerEl)
      .setName("Letters before suggesting")
      .addText((text) =>
        text.setValue(String(plugin.settings.minChars)).onChange((value) => {
          const amount = Number.parseInt(value, 10);
          if (amount >= 2) this.save({ minChars: amount });
        })
      );
  }

  save(patch) {
    Object.assign(this.plugin.settings, patch);
    return this.plugin.saveData(this.plugin.settings);
  }
}
