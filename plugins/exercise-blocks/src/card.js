const { MarkdownRenderChild, MarkdownRenderer, Notice } = require("obsidian");
const { TYPE_ICONS } = require("./constants");
const { createEl } = require("./dom");
const { grade } = require("./grading");
const { answerText, titleOf, statusOf } = require("./spec");

class ExerciseCard extends MarkdownRenderChild {
  constructor(plugin, spec, el, sourcePath) {
    super(el);
    this.plugin = plugin;
    this.spec = spec;
    this.sourcePath = sourcePath;
    this.key = `${sourcePath}::${spec.id}`;
    this.selected = null;
  }

  onload() {
    const { spec } = this;
    this.containerEl.addClass("exb-card", `exb-${spec.type}`);
    this.renderHeader();
    const body = createEl(this.containerEl, "div", "exb-body");
    this.renderMarkdown(createEl(body, "div", "exb-question"), String(spec.question));
    this.renderInput(createEl(body, "div", "exb-input"));
    this.renderActions(createEl(body, "div", "exb-actions"));
    this.rows = createEl(body, "div", "exb-rows");
    this.feedback = createEl(body, "div", "exb-feedback");
    this.refreshRows();
  }

  renderMarkdown(el, text) {
    MarkdownRenderer.render(this.plugin.app, text, el, this.sourcePath, this);
  }

  renderHeader() {
    const { spec } = this;
    const head = createEl(this.containerEl, "div", "exb-head");
    createEl(head, "div", "exb-icon", TYPE_ICONS[spec.type]);
    const titles = createEl(head, "div", "exb-titles");
    createEl(titles, "div", "exb-title", titleOf(spec));
    createEl(titles, "div", "exb-sub", spec.unit ? `${spec.type} · ${spec.unit}` : spec.type);
  }

  renderInput(parent) {
    if (this.spec.type === "choice") return this.renderOptions(parent);
    this.field = parent.createEl("input", { type: "text", cls: "exb-field" });
    this.field.placeholder = this.spec.type === "formula" ? "Type an expression" : "Your answer";
    this.field.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) this.check();
    });
  }

  renderOptions(parent) {
    this.spec.options.forEach((option) => {
      const button = createEl(parent, "button", "exb-option", String(option));
      button.addEventListener("click", () => this.select(parent, button, String(option)));
    });
  }

  select(parent, button, value) {
    parent.querySelectorAll(".exb-option").forEach((el) => el.removeClass("is-selected"));
    button.addClass("is-selected");
    this.selected = value;
  }

  renderActions(parent) {
    const check = createEl(parent, "button", "exb-check mod-cta", "Check");
    check.addEventListener("click", () => this.check());
    if (this.spec.hint) {
      const hint = createEl(parent, "button", "exb-secondary", "Hint");
      hint.addEventListener("click", () => this.showHint());
    }
    const reveal = createEl(parent, "button", "exb-secondary", "Show answer");
    reveal.addEventListener("click", () => this.reveal());
  }

  givenAnswer() {
    return this.spec.type === "choice" ? this.selected : this.field.value.trim();
  }

  check() {
    const given = this.givenAnswer();
    if (!given) return void new Notice("Write or pick an answer first");
    let result;
    try {
      result = grade(this.spec, given);
    } catch {
      return this.showMessage("bad", "I could not read that expression.");
    }
    this.plugin.record(this.key, this.spec, this.sourcePath, given, result.correct);
    this.showResult(result.correct);
    this.refreshRows();
  }

  showResult(correct) {
    this.showMessage(correct ? "good" : "bad", correct ? "Correct" : "Not yet");
    if (correct) this.appendMarkdown(this.spec.explain);
  }

  showMessage(kind, text) {
    this.feedback.empty();
    createEl(this.feedback, "div", `exb-message is-${kind}`, text);
  }

  appendMarkdown(text) {
    if (text) this.renderMarkdown(createEl(this.feedback, "div", "exb-explain"), String(text));
  }

  showHint() {
    this.feedback.empty();
    this.appendMarkdown(this.spec.hint);
  }

  reveal() {
    this.showMessage("info", `Answer: ${answerText(this.spec)}`);
    this.appendMarkdown(this.spec.explain);
  }

  refreshRows() {
    const state = this.plugin.stateOf(this.key);
    this.rows.empty();
    this.addRow("status", statusOf(state));
    this.addRow("tries", String(state?.tries ?? 0));
  }

  addRow(name, value) {
    const row = createEl(this.rows, "div", "exb-row");
    createEl(row, "span", "exb-row-key", name);
    createEl(row, "span", "exb-row-value", value);
  }
}

module.exports = { ExerciseCard };
