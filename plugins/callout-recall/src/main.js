const { Notice, Plugin } = require("obsidian");
const { SCAN_DELAY_MS } = require("./constants");
const { parseCards } = require("./cards");
const { schedule } = require("./fsrs");
const { today, newToday, buildQueue } = require("./queue");
const { RecallSettings, defaultData } = require("./settings");
const { ReviewModal } = require("./ui/review-modal");

module.exports = class CalloutRecall extends Plugin {
  async onload() {
    this.data = { ...defaultData(), ...(await this.loadData()) };
    this.statusEl = this.addStatusBarItem();
    this.addCommand({ id: "review", name: "Review due cards", callback: () => this.review() });
    this.addCommand({ id: "review-note", name: "Review cards in this note", callback: () => this.review(this.app.workspace.getActiveFile()?.path) });
    this.addSettingTab(new RecallSettings(this.app, this));
    this.app.workspace.onLayoutReady(() => window.setTimeout(() => this.refreshStatus(), SCAN_DELAY_MS));
  }

  async scan() {
    const cards = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      const sections = this.app.metadataCache.getFileCache(file)?.sections ?? [];
      if (!sections.some((section) => section.type === "callout")) continue;
      cards.push(...parseCards(file.path, await this.app.vault.cachedRead(file)));
    }
    return cards;
  }

  async refreshStatus() {
    const queue = buildQueue(await this.scan(), this.data, undefined, Date.now());
    this.statusEl.setText(`Recall ${queue.length}`);
  }

  async review(path) {
    const queue = buildQueue(await this.scan(), this.data, path, Date.now());
    if (!queue.length) return void new Notice("No cards to review right now");
    new ReviewModal(this, queue).open();
  }

  async grade(card, grade) {
    const state = this.data.cards[card.id];
    if (!state) this.data.newToday = { date: today(), count: newToday(this.data) + 1 };
    this.data.cards[card.id] = schedule(state, grade, Date.now());
    await this.saveData(this.data);
  }
};
