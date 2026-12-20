const { Component, MarkdownRenderer, Modal } = require("obsidian");
const { GRADE_AGAIN, NOTE_EXTENSION, RATINGS, TYPE_ICONS } = require("../constants");
const { intervalLabel } = require("../fsrs");

class ReviewModal extends Modal {
  constructor(plugin, queue) {
    super(plugin.app);
    this.plugin = plugin;
    this.queue = queue;
    this.component = new Component();
    this.done = 0;
    this.registerKeys();
  }

  registerKeys() {
    this.scope.register([], " ", () => this.flip());
    this.scope.register([], "Enter", () => this.flip());
    RATINGS.forEach(({ grade, key }) => this.scope.register([], key, () => this.rate(grade)));
  }

  onOpen() {
    this.component.load();
    this.modalEl.addClass("recall-modal");
    this.showFront();
  }

  onClose() {
    this.component.unload();
    this.contentEl.empty();
    this.plugin.refreshStatus();
  }

  get card() {
    return this.queue[0];
  }

  showFront() {
    this.revealed = false;
    this.contentEl.empty();
    if (!this.card) return this.showDone();
    this.renderHeader();
    const body = this.contentEl.createDiv({ cls: "recall-body" });
    this.render(body.createDiv({ cls: "recall-front" }), this.card.front);
    this.answerEl = body.createDiv({ cls: "recall-answer" });
    this.actions = body.createDiv({ cls: "recall-actions" });
    const show = this.actions.createEl("button", { text: "Show answer", cls: "mod-cta" });
    show.addEventListener("click", () => this.flip());
  }

  renderHeader() {
    const head = this.contentEl.createDiv({ cls: `recall-head recall-${this.card.type}` });
    head.createDiv({ cls: "recall-icon", text: TYPE_ICONS[this.card.type] });
    const titles = head.createDiv({ cls: "recall-titles" });
    titles.createDiv({ cls: "recall-title", text: this.card.path.split("/").pop().replace(NOTE_EXTENSION, "") });
    titles.createDiv({ cls: "recall-sub", text: `${this.card.type} · ${this.queue.length} left` });
  }

  render(el, text) {
    MarkdownRenderer.render(this.app, text, el, this.card.path, this.component);
  }

  flip() {
    if (!this.card || this.revealed) return;
    this.revealed = true;
    this.render(this.answerEl, this.card.back);
    this.actions.empty();
    const state = this.plugin.data.cards[this.card.id];
    RATINGS.forEach((rating) => this.renderRating(rating, state));
  }

  renderRating({ grade, label, key }, state) {
    const button = this.actions.createEl("button", { cls: `recall-rate recall-rate-${grade}` });
    button.createSpan({ text: `${key} ${label}` });
    button.createSpan({ cls: "recall-interval", text: intervalLabel(state, grade, Date.now()) });
    button.addEventListener("click", () => this.rate(grade));
  }

  async rate(grade) {
    if (!this.revealed || !this.card) return;
    const card = this.queue.shift();
    await this.plugin.grade(card, grade);
    if (grade === GRADE_AGAIN) this.queue.push(card);
    this.done += 1;
    this.showFront();
  }

  showDone() {
    const box = this.contentEl.createDiv({ cls: "recall-done" });
    box.createDiv({ cls: "recall-title", text: "Done for now" });
    box.createDiv({ cls: "recall-sub", text: `${this.done} reviews` });
  }
}

module.exports = { ReviewModal };
