const { Plugin, PluginSettingTab, Setting, TFile, normalizePath } = require("obsidian");

const ATTEMPT_EVENT = "study:attempt";
const DEFAULT_NOTE = "Study/Mistakes.md";
const START_MARK = "<!-- mistake-log:start -->";
const END_MARK = "<!-- mistake-log:end -->";
const MARKED_CALLOUT = /^>\s*\[!(?:mistake|failure|fail)\][+-]?[ \t]*(.*)$/gim;
const SAVE_DELAY_MS = 800;
const FIXED_LIMIT = 20;
const DAY_FORMAT = new Intl.DateTimeFormat("en-CA");
const TABLE_HEADER = ["| Exercise | Your answer | Expected | Tries | Last |", "|---|---|---|---|---|"];
const EMPTY_OPEN = "Nothing open.";
const EMPTY_MARKED = "None.";
const EMPTY_FIXED = "None yet.";
const NEW_NOTE_HEADER = "---\ntype: study-log\n---\n# Mistakes\n\n";

const day = (time) => DAY_FORMAT.format(new Date(time));
const cell = (text) => String(text).replace(/\|/g, "\\|").replace(/\n/g, " ");
const orPlaceholder = (lines, placeholder) => (lines.length ? lines : [placeholder]);

const replaceBlock = (text, body) => {
  const start = text.indexOf(START_MARK);
  const end = text.indexOf(END_MARK);
  if (start === -1 || end < start) return `${text.trimEnd()}\n\n${body}\n`;
  return text.slice(0, start) + body + text.slice(end + END_MARK.length);
};

const folderOf = (path) => path.split("/").slice(0, -1).join("/");

class MistakeLogSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Mistakes note")
      .setDesc("The plugin only rewrites the part between its two markers.")
      .addText((text) =>
        text.setValue(this.plugin.data.notePath).onChange(async (value) => {
          this.plugin.data.notePath = value.trim() || DEFAULT_NOTE;
          await this.plugin.saveData(this.plugin.data);
        })
      );
  }
}

module.exports = class MistakeLog extends Plugin {
  async onload() {
    this.data = { notePath: DEFAULT_NOTE, open: {}, fixed: [], ...(await this.loadData()) };
    this.registerEvent(this.app.workspace.on(ATTEMPT_EVENT, (attempt) => this.onAttempt(attempt)));
    this.addCommand({ id: "update", name: "Update mistakes note", callback: () => this.writeNote() });
    this.addCommand({ id: "open", name: "Open mistakes note", callback: () => this.openNote() });
    this.addSettingTab(new MistakeLogSettings(this.app, this));
  }

  onunload() {
    window.clearTimeout(this.timer);
  }

  async onAttempt(attempt) {
    const key = `${attempt.path}::${attempt.id}`;
    const previous = this.data.open[key];
    if (attempt.correct) this.markFixed(key, previous);
    else this.data.open[key] = this.openEntry(attempt, previous);
    if (attempt.correct && !previous) return;
    await this.saveData(this.data);
    this.scheduleWrite();
  }

  openEntry(attempt, previous) {
    const now = Date.now();
    return {
      path: attempt.path,
      title: attempt.title,
      given: attempt.given,
      expected: attempt.expected,
      tries: (previous?.tries ?? 0) + 1,
      first: previous?.first ?? now,
      last: now,
    };
  }

  markFixed(key, previous) {
    if (!previous) return;
    delete this.data.open[key];
    const rest = this.data.fixed.filter((entry) => entry.key !== key);
    this.data.fixed = [{ ...previous, key, fixedAt: Date.now() }, ...rest].slice(0, FIXED_LIMIT);
  }

  scheduleWrite() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.writeNote(), SAVE_DELAY_MS);
  }

  async collectMarked(notePath) {
    const found = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (file.path === notePath) continue;
      const sections = this.app.metadataCache.getFileCache(file)?.sections ?? [];
      if (!sections.some((section) => section.type === "callout")) continue;
      const text = await this.app.vault.cachedRead(file);
      for (const match of text.matchAll(MARKED_CALLOUT)) found.push({ file, title: match[1].trim() });
    }
    return found;
  }

  link(file, notePath, alias) {
    return this.app.fileManager.generateMarkdownLink(file, notePath, undefined, alias);
  }

  openRows(notePath) {
    return Object.values(this.data.open)
      .sort((a, b) => b.last - a.last)
      .map((entry) => {
        const file = this.app.vault.getAbstractFileByPath(entry.path);
        const where = file instanceof TFile ? this.link(file, notePath, entry.title) : entry.title;
        return `| ${where} | ${cell(entry.given)} | ${cell(entry.expected)} | ${entry.tries} | ${day(entry.last)} |`;
      });
  }

  async markedLines(notePath) {
    const marked = await this.collectMarked(notePath);
    return marked.map(({ file, title }) => `- ${this.link(file, notePath, title || file.basename)}`);
  }

  fixedLines() {
    return this.data.fixed.map((entry) => `- ${entry.title} (${day(entry.fixedAt)})`);
  }

  async buildBody(notePath) {
    const open = this.openRows(notePath);
    const table = open.length ? [...TABLE_HEADER, ...open] : [EMPTY_OPEN];
    const marked = orPlaceholder(await this.markedLines(notePath), EMPTY_MARKED);
    const fixed = orPlaceholder(this.fixedLines(), EMPTY_FIXED);
    return [START_MARK, "## To review", "", ...table, "", "## Marked mistakes", "", ...marked, "", "## Fixed", "", ...fixed, END_MARK].join("\n");
  }

  async ensureFolder(path) {
    const folder = folderOf(path);
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
  }

  async writeNote() {
    const notePath = normalizePath(this.data.notePath);
    const body = await this.buildBody(notePath);
    const file = this.app.vault.getAbstractFileByPath(notePath);
    if (!(file instanceof TFile)) {
      await this.ensureFolder(notePath);
      await this.app.vault.create(notePath, `${NEW_NOTE_HEADER}${body}\n`);
      return;
    }
    await this.app.vault.process(file, (text) => replaceBlock(text, body));
  }

  async openNote() {
    await this.writeNote();
    const file = this.app.vault.getAbstractFileByPath(normalizePath(this.data.notePath));
    if (file instanceof TFile) await this.app.workspace.getLeaf(true).openFile(file);
  }
};
