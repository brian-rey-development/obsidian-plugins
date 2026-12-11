const { Component, MarkdownRenderer, Modal, Notice, Plugin, PluginSettingTab, Setting } = require("obsidian");

const CALLOUT = /^>\s*\[!(question|help|faq|definition|formula)\][+-]?[ \t]*(.*)$/i;
const FENCE = /^\s*(```|~~~)/;
const TYPE_LABELS = { question: "question", help: "question", faq: "question", definition: "definition", formula: "formula" };
const TYPE_ICONS = { question: "Q", definition: "D", formula: "ƒ" };
const DAY_MS = 86400000;
const MINUTE_MS = 60000;
const AGAIN_DELAY_MINUTES = 10;
const SCAN_DELAY_MS = 4000;
const DEFAULT_NEW_PER_DAY = 20;
const RATINGS = [
  { grade: 1, label: "Again", key: "1" },
  { grade: 2, label: "Hard", key: "2" },
  { grade: 3, label: "Good", key: "3" },
  { grade: 4, label: "Easy", key: "4" },
];

const WEIGHTS = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;
const RETENTION = 0.9;
const MAX_DIFFICULTY = 10;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const initialDifficulty = (grade) => clamp(WEIGHTS[4] - (grade - 3) * WEIGHTS[5], 1, MAX_DIFFICULTY);
const retrievability = (days, stability) => Math.pow(1 + (FACTOR * days) / stability, DECAY);
const intervalDays = (stability) => (stability / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1);

function nextDifficulty(difficulty, grade) {
  const shifted = difficulty - WEIGHTS[6] * (grade - 3);
  return clamp(WEIGHTS[7] * initialDifficulty(3) + (1 - WEIGHTS[7]) * shifted, 1, MAX_DIFFICULTY);
}

function recalledStability(difficulty, stability, recall, grade) {
  const penalty = grade === 2 ? WEIGHTS[15] : 1;
  const bonus = grade === 4 ? WEIGHTS[16] : 1;
  const gain = Math.exp(WEIGHTS[8]) * (11 - difficulty) * Math.pow(stability, -WEIGHTS[9]) * (Math.exp((1 - recall) * WEIGHTS[10]) - 1);
  return stability * (1 + gain * penalty * bonus);
}

function forgottenStability(difficulty, stability, recall) {
  const value = WEIGHTS[11] * Math.pow(difficulty, -WEIGHTS[12]) * (Math.pow(stability + 1, WEIGHTS[13]) - 1) * Math.exp((1 - recall) * WEIGHTS[14]);
  return Math.min(value, stability);
}

function schedule(state, grade, now) {
  if (!state) {
    const fresh = { s: WEIGHTS[grade - 1], d: initialDifficulty(grade), reps: 1, lapses: grade === 1 ? 1 : 0 };
    return { ...fresh, last: now, due: dueAt(fresh.s, grade, now) };
  }
  const recall = retrievability((now - state.last) / DAY_MS, state.s);
  const s = grade === 1 ? forgottenStability(state.d, state.s, recall) : recalledStability(state.d, state.s, recall, grade);
  return { s, d: nextDifficulty(state.d, grade), reps: state.reps + 1, lapses: state.lapses + (grade === 1 ? 1 : 0), last: now, due: dueAt(s, grade, now) };
}

function dueAt(stability, grade, now) {
  if (grade === 1) return now + AGAIN_DELAY_MINUTES * MINUTE_MS;
  return now + Math.max(1, Math.round(intervalDays(stability))) * DAY_MS;
}

function intervalLabel(state, grade, now) {
  const next = schedule(state, grade, now);
  const minutes = (next.due - now) / MINUTE_MS;
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const days = Math.round(minutes / 1440);
  return days < 30 ? `${days}d` : `${(days / 30).toFixed(1)}mo`;
}

function hash(text) {
  let value = 5381;
  for (const char of text) value = ((value << 5) + value + char.charCodeAt(0)) | 0;
  return Math.abs(value).toString(36);
}

function parseCards(path, text) {
  const lines = text.split("\n");
  const cards = [];
  let fenced = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (FENCE.test(lines[index])) fenced = !fenced;
    const match = fenced ? null : lines[index].match(CALLOUT);
    if (!match) continue;
    const body = [];
    while (lines[index + 1]?.startsWith(">")) body.push(lines[(index += 1)].replace(/^>\s?/, ""));
    const back = body.join("\n").trim();
    const type = TYPE_LABELS[match[1].toLowerCase()];
    if (back && match[2].trim()) cards.push({ id: hash(`${path}|${type}|${match[2].trim()}`), path, type, front: match[2].trim(), back });
  }
  return cards;
}

const today = () => new Date().toISOString().slice(0, 10);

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
    titles.createDiv({ cls: "recall-title", text: this.card.path.split("/").pop().replace(/\.md$/, "") });
    titles.createDiv({ cls: "recall-sub", text: `${this.card.type} · ${this.queue.length} left` });
  }

  render(el, text) {
    MarkdownRenderer.render(this.app, text, el, this.card.path, this.component);
  }

  flip() {
    if (!this.card) return;
    if (this.revealed) return;
    this.revealed = true;
    this.render(this.answerEl, this.card.back);
    this.actions.empty();
    const state = this.plugin.data.cards[this.card.id];
    RATINGS.forEach(({ grade, label, key }) => {
      const button = this.actions.createEl("button", { cls: `recall-rate recall-rate-${grade}` });
      button.createSpan({ text: `${key} ${label}` });
      button.createSpan({ cls: "recall-interval", text: intervalLabel(state, grade, Date.now()) });
      button.addEventListener("click", () => this.rate(grade));
    });
  }

  async rate(grade) {
    if (!this.revealed || !this.card) return;
    const card = this.queue.shift();
    await this.plugin.grade(card, grade);
    if (grade === 1) this.queue.push(card);
    this.done += 1;
    this.showFront();
  }

  showDone() {
    const box = this.contentEl.createDiv({ cls: "recall-done" });
    box.createDiv({ cls: "recall-title", text: "Done for now" });
    box.createDiv({ cls: "recall-sub", text: `${this.done} reviews` });
  }
}

module.exports = class CalloutRecall extends Plugin {
  async onload() {
    this.data = { cards: {}, newToday: { date: "", count: 0 }, newPerDay: DEFAULT_NEW_PER_DAY, ...(await this.loadData()) };
    this.library = [];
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
    this.library = cards;
    return cards;
  }

  newAllowance() {
    const used = this.data.newToday.date === today() ? this.data.newToday.count : 0;
    return Math.max(0, this.data.newPerDay - used);
  }

  buildQueue(cards, path) {
    const now = Date.now();
    const scoped = path ? cards.filter((card) => card.path === path) : cards;
    const due = scoped.filter((card) => this.data.cards[card.id]?.due <= now).sort((a, b) => this.data.cards[a.id].due - this.data.cards[b.id].due);
    const fresh = scoped.filter((card) => !this.data.cards[card.id]).slice(0, path ? undefined : this.newAllowance());
    return [...due, ...fresh];
  }

  async refreshStatus() {
    const queue = this.buildQueue(await this.scan());
    this.statusEl.setText(queue.length ? `Recall ${queue.length}` : "Recall 0");
  }

  async review(path) {
    const queue = this.buildQueue(await this.scan(), path);
    if (!queue.length) return void new Notice("No cards to review right now");
    new ReviewModal(this, queue).open();
  }

  async grade(card, grade) {
    const now = Date.now();
    if (!this.data.cards[card.id]) this.countNew();
    this.data.cards[card.id] = schedule(this.data.cards[card.id], grade, now);
    await this.saveData(this.data);
  }

  countNew() {
    const date = today();
    const count = this.data.newToday.date === date ? this.data.newToday.count : 0;
    this.data.newToday = { date, count: count + 1 };
  }
};

class RecallSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("New cards per day")
      .setDesc("Cards you have never reviewed that are added to each day's session.")
      .addText((text) =>
        text.setValue(String(this.plugin.data.newPerDay)).onChange(async (value) => {
          const amount = Number.parseInt(value, 10);
          if (Number.isNaN(amount) || amount < 0) return;
          this.plugin.data.newPerDay = amount;
          await this.plugin.saveData(this.plugin.data);
        })
      );
  }
}
