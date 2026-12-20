const { EditorSuggest, Modal, Notice, Plugin, PluginSettingTab, Setting } = require("obsidian");

const DEFAULT_SETTINGS = { live: true, minChars: 4 };
const MIN_TITLE_LENGTH = 3;
const MIN_CHARS_SETTING = 2;
const MAX_SUGGESTIONS = 6;
const MAX_WORDS_BACK = 4;
const SNIPPET_RADIUS = 36;
const INDEX_EVENTS = ["create", "delete", "rename"];

const WORD_EDGE = "[\\p{L}\\p{N}_]";
const TRAILING_WORDS = /[\p{L}\p{N}][\p{L}\p{N}'’\- ]*$/u;
const WORD_CHAR_END = /[\p{L}\p{N}]$/u;
const FENCE_LINE = /^\s*(```|~~~)/;
const OPEN_MARKDOWN_LINK = /\]\([^)]*$/;
const PROTECTED_PATTERNS = [
  /^---\n[\s\S]*?\n---/,
  /^[ \t]*(```|~~~)[\s\S]*?(?:\1|$(?![\s\S]))/,
  /`[^`\n]*`/,
  /\$\$[\s\S]*?\$\$/,
  /\$[^$\n]+\$/,
  /!?\[\[[^\]]*\]\]/,
  /!?\[[^\]\n]*\]\([^)\n]*\)/,
  /https?:\/\/\S+/,
  /^#{1,6}[ \t].*$/,
];
const PROTECTED = new RegExp(PROTECTED_PATTERNS.map((pattern) => pattern.source).join("|"), "gm");

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const blank = (match) => " ".repeat(match.length);
const byStart = (a, b) => a.start - b.start;
const overlaps = (a, b) => a.start < b.end && a.end > b.start;
const aliasFor = (text, file) => (text === file.basename ? undefined : text);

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
    if (taken.some((other) => overlaps(range, other))) continue;
    taken.push(range);
    mentions.push({ ...range, text: text.slice(range.start, range.end), file: entry.file });
  }
  return mentions.sort(byStart);
}

function insideLink(before) {
  return before.lastIndexOf("[[") > before.lastIndexOf("]]") || OPEN_MARKDOWN_LINK.test(before);
}

function insideFence(editor, line) {
  let fences = 0;
  for (let index = 0; index < line; index += 1) if (FENCE_LINE.test(editor.getLine(index))) fences += 1;
  return fences % 2 === 1;
}

function fileTitles(app, file) {
  const aliases = [].concat(app.metadataCache.getFileCache(file)?.frontmatter?.aliases ?? []);
  return [file.basename, ...aliases].map(String).filter((title) => title.length >= MIN_TITLE_LENGTH);
}

function markdownLink(app, file, text, sourcePath) {
  return app.fileManager.generateMarkdownLink(file, sourcePath, undefined, aliasFor(text, file));
}

class LinkModal extends Modal {
  constructor(plugin, editor, mentions, sourcePath) {
    super(plugin.app);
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
    for (const { start, end, text, file } of chosen) {
      const link = markdownLink(this.app, file, text, this.sourcePath);
      this.editor.replaceRange(link, this.editor.offsetToPos(start), this.editor.offsetToPos(end));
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
    if (insideLink(before) || insideFence(editor, cursor.line)) return null;
    const typed = this.typedPhrase(before, minChars);
    if (!typed) return null;
    return { start: { line: cursor.line, ch: cursor.ch - typed.length }, end: cursor, query: typed };
  }

  typedPhrase(before, minChars) {
    const tail = before.match(TRAILING_WORDS)?.[0];
    if (!tail) return null;
    const words = tail.split(" ");
    for (let take = Math.min(words.length, MAX_WORDS_BACK); take >= 1; take -= 1) {
      const phrase = words.slice(-take).join(" ");
      if (this.isSuggestible(before, phrase, minChars)) return phrase;
    }
    return null;
  }

  isSuggestible(before, phrase, minChars) {
    const atEdge = !WORD_CHAR_END.test(before.slice(0, before.length - phrase.length));
    return atEdge && phrase.length >= minChars && this.plugin.matchesPrefix(phrase).length > 0;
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
    editor.replaceRange(markdownLink(this.app, entry.file, entry.title, sourcePath), start, end);
  }
}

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
      .addText((text) => text.setValue(String(plugin.settings.minChars)).onChange((value) => this.saveMinChars(value)));
  }

  saveMinChars(value) {
    const amount = Number.parseInt(value, 10);
    if (amount >= MIN_CHARS_SETTING) this.save({ minChars: amount });
  }

  save(patch) {
    Object.assign(this.plugin.settings, patch);
    return this.plugin.saveData(this.plugin.settings);
  }
}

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
    if (this.index) return this.index;
    const entries = this.app.vault.getMarkdownFiles().flatMap((file) => fileTitles(this.app, file).map((title) => ({ title, file })));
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
