const { Plugin, TFile, normalizePath } = require("obsidian");
const { ATTEMPT_EVENT, DEFAULT_NOTE, SAVE_DELAY_MS, NEW_NOTE_HEADER } = require("./constants");
const { openEntry, withFixed } = require("./entries");
const { openRow, fixedLine, markedTitles, composeBody, replaceBlock, folderOf } = require("./note");
const { MistakeLogSettings } = require("./settings");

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
    else this.data.open[key] = openEntry(attempt, previous);
    if (attempt.correct && !previous) return;
    await this.saveData(this.data);
    this.scheduleWrite();
  }

  markFixed(key, previous) {
    if (!previous) return;
    delete this.data.open[key];
    this.data.fixed = withFixed(this.data.fixed, key, previous);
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
      for (const title of markedTitles(text)) found.push({ file, title });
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
        return openRow(where, entry);
      });
  }

  async markedLines(notePath) {
    const marked = await this.collectMarked(notePath);
    return marked.map(({ file, title }) => `- ${this.link(file, notePath, title || file.basename)}`);
  }

  async buildBody(notePath) {
    return composeBody({
      openRows: this.openRows(notePath),
      markedLines: await this.markedLines(notePath),
      fixedLines: this.data.fixed.map(fixedLine),
    });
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
