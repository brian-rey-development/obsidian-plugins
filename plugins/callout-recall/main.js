const { Component, MarkdownRenderer, Modal, Notice, Plugin, PluginSettingTab, Setting } = require("obsidian");

const CALLOUT = /^>\s*\[!(question|help|faq|definition|formula)\][+-]?[ \t]*(.*)$/i;
const FENCE = /^\s*(```|~~~)/;
const QUOTE_PREFIX = /^>\s?/;
const NOTE_EXTENSION = /\.md$/;
const TYPE_LABELS = { question: "question", help: "question", faq: "question", definition: "definition", formula: "formula" };
const TYPE_ICONS = { question: "Q", definition: "D", formula: "ƒ" };

const MINUTE_MS = 60000;
const DAY_MS = 86400000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;
const DAYS_PER_MONTH = 30;
const AGAIN_DELAY_MINUTES = 10;
const SCAN_DELAY_MS = 4000;
const DEFAULT_NEW_PER_DAY = 20;

const GRADE_AGAIN = 1;
const GRADE_HARD = 2;
const GRADE_GOOD = 3;
const GRADE_EASY = 4;
const RATINGS = [
  { grade: GRADE_AGAIN, label: "Again", key: "1" },
  { grade: GRADE_HARD, label: "Hard", key: "2" },
  { grade: GRADE_GOOD, label: "Good", key: "3" },
  { grade: GRADE_EASY, label: "Easy", key: "4" },
];

const INITIAL_STABILITY = [0.4872, 1.4003, 3.7145, 13.8206];
const [
  INITIAL_DIFFICULTY,
  DIFFICULTY_GRADE_STEP,
  DIFFICULTY_SHIFT,
  DIFFICULTY_REVERSION,
  RECALL_GROWTH,
  RECALL_STABILITY_DECAY,
  RECALL_GAIN,
  FORGET_SCALE,
  FORGET_DIFFICULTY_EXPONENT,
  FORGET_STABILITY_EXPONENT,
  FORGET_RECALL_GAIN,
  HARD_PENALTY,
  EASY_BONUS,
] = [5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;
const RETENTION = 0.9;
const MIN_DIFFICULTY = 1;
const MAX_DIFFICULTY = 10;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const clampDifficulty = (value) => clamp(value, MIN_DIFFICULTY, MAX_DIFFICULTY);
const initialDifficulty = (grade) => clampDifficulty(INITIAL_DIFFICULTY - (grade - GRADE_GOOD) * DIFFICULTY_GRADE_STEP);
const retrievability = (days, stability) => (1 + (FACTOR * days) / stability) ** DECAY;
const intervalDays = (stability) => (stability / FACTOR) * (RETENTION ** (1 / DECAY) - 1);
const today = () => new Date().toISOString().slice(0, 10);

function nextDifficulty(difficulty, grade) {
  const shifted = difficulty - DIFFICULTY_SHIFT * (grade - GRADE_GOOD);
  return clampDifficulty(DIFFICULTY_REVERSION * initialDifficulty(GRADE_GOOD) + (1 - DIFFICULTY_REVERSION) * shifted);
}

function recalledStability(difficulty, stability, recall, grade) {
  const penalty = grade === GRADE_HARD ? HARD_PENALTY : 1;
  const bonus = grade === GRADE_EASY ? EASY_BONUS : 1;
  const gain = Math.exp(RECALL_GROWTH) * (MAX_DIFFICULTY + 1 - difficulty) * stability ** -RECALL_STABILITY_DECAY * (Math.exp((1 - recall) * RECALL_GAIN) - 1);
  return stability * (1 + gain * penalty * bonus);
}

function forgottenStability(difficulty, stability, recall) {
  const value = FORGET_SCALE * difficulty ** -FORGET_DIFFICULTY_EXPONENT * ((stability + 1) ** FORGET_STABILITY_EXPONENT - 1) * Math.exp((1 - recall) * FORGET_RECALL_GAIN);
  return Math.min(value, stability);
}

function dueAt(stability, grade, now) {
  if (grade === GRADE_AGAIN) return now + AGAIN_DELAY_MINUTES * MINUTE_MS;
  return now + Math.max(1, Math.round(intervalDays(stability))) * DAY_MS;
}

function schedule(state, grade, now) {
  const lapse = grade === GRADE_AGAIN ? 1 : 0;
  if (!state) {
    const s = INITIAL_STABILITY[grade - 1];
    return { s, d: initialDifficulty(grade), reps: 1, lapses: lapse, last: now, due: dueAt(s, grade, now) };
  }
  const recall = retrievability((now - state.last) / DAY_MS, state.s);
  const s = lapse ? forgottenStability(state.d, state.s, recall) : recalledStability(state.d, state.s, recall, grade);
  return { s, d: nextDifficulty(state.d, grade), reps: state.reps + 1, lapses: state.lapses + lapse, last: now, due: dueAt(s, grade, now) };
}

function intervalLabel(state, grade, now) {
  const minutes = (schedule(state, grade, now).due - now) / MINUTE_MS;
  if (minutes < MINUTES_PER_HOUR) return `${Math.round(minutes)}m`;
  const days = Math.round(minutes / MINUTES_PER_DAY);
  return days < DAYS_PER_MONTH ? `${days}d` : `${(days / DAYS_PER_MONTH).toFixed(1)}mo`;
}

function hash(text) {
  let value = 5381;
  for (const char of text) value = ((value << 5) + value + char.charCodeAt(0)) | 0;
  return Math.abs(value).toString(36);
}

function readBody(lines, from) {
  const body = [];
  let end = from;
  while (lines[end + 1]?.startsWith(">")) {
    end += 1;
    body.push(lines[end].replace(QUOTE_PREFIX, ""));
  }
  return { back: body.join("\n").trim(), end };
}

function buildCard(path, match, back) {
  const type = TYPE_LABELS[match[1].toLowerCase()];
  const front = match[2].trim();
  if (!back || !front) return null;
  return { id: hash(`${path}|${type}|${front}`), path, type, front, back };
}

function parseCards(path, text) {
  const lines = text.split("\n");
  const cards = [];
  let fenced = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (FENCE.test(lines[index])) fenced = !fenced;
    const match = fenced ? null : lines[index].match(CALLOUT);
    if (!match) continue;
    const { back, end } = readBody(lines, index);
    index = end;
    const card = buildCard(path, match, back);
    if (card) cards.push(card);
  }
  return cards;
}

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
      .addText((text) => text.setValue(String(this.plugin.data.newPerDay)).onChange((value) => this.saveNewPerDay(value)));
  }

  async saveNewPerDay(value) {
    const amount = Number.parseInt(value, 10);
    if (Number.isNaN(amount) || amount < 0) return;
    this.plugin.data.newPerDay = amount;
    await this.plugin.saveData(this.plugin.data);
  }
}

module.exports = class CalloutRecall extends Plugin {
  async onload() {
    this.data = { cards: {}, newToday: { date: "", count: 0 }, newPerDay: DEFAULT_NEW_PER_DAY, ...(await this.loadData()) };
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

  newToday() {
    const { date, count } = this.data.newToday;
    return date === today() ? count : 0;
  }

  buildQueue(cards, path) {
    const now = Date.now();
    const { cards: states } = this.data;
    const scoped = path ? cards.filter((card) => card.path === path) : cards;
    const due = scoped.filter((card) => states[card.id]?.due <= now).sort((a, b) => states[a.id].due - states[b.id].due);
    const limit = path ? undefined : Math.max(0, this.data.newPerDay - this.newToday());
    return [...due, ...scoped.filter((card) => !states[card.id]).slice(0, limit)];
  }

  async refreshStatus() {
    const queue = this.buildQueue(await this.scan());
    this.statusEl.setText(`Recall ${queue.length}`);
  }

  async review(path) {
    const queue = this.buildQueue(await this.scan(), path);
    if (!queue.length) return void new Notice("No cards to review right now");
    new ReviewModal(this, queue).open();
  }

  async grade(card, grade) {
    const state = this.data.cards[card.id];
    if (!state) this.data.newToday = { date: today(), count: this.newToday() + 1 };
    this.data.cards[card.id] = schedule(state, grade, Date.now());
    await this.saveData(this.data);
  }
};
