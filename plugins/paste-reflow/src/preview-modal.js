const { Modal } = require("obsidian");
const { PREVIEW_CHARS } = require("./constants");

module.exports = class PreviewModal extends Modal {
  constructor(app, original, transformed, onChoose) {
    super(app);
    this.original = original;
    this.transformed = transformed;
    this.onChoose = onChoose;
    this.chosen = null;
    this.scope.register([], "Enter", () => this.choose(this.transformed));
  }

  onOpen() {
    this.modalEl.addClass("paste-reflow-modal");
    this.titleEl.setText("Paste preview");
    const columns = this.contentEl.createDiv({ cls: "paste-reflow-columns" });
    this.column(columns, "Original", this.original);
    this.column(columns, "Reflowed", this.transformed);
    const buttons = this.contentEl.createDiv({ cls: "paste-reflow-buttons" });
    this.button(buttons, "Paste reflowed", this.transformed, "mod-cta");
    this.button(buttons, "Paste original", this.original);
    this.button(buttons, "Cancel", null);
  }

  column(parent, label, text) {
    const box = parent.createDiv({ cls: "paste-reflow-column" });
    box.createDiv({ cls: "paste-reflow-label", text: `${label} (${text.split("\n").length} lines)` });
    const shown = text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS)}\n...` : text;
    box.createEl("pre", { cls: "paste-reflow-text", text: shown });
  }

  button(parent, label, text, cls) {
    const button = parent.createEl("button", { text: label, cls });
    button.addEventListener("click", () => this.choose(text));
  }

  choose(text) {
    this.chosen = text;
    this.close();
  }

  onClose() {
    this.contentEl.empty();
    this.onChoose(this.chosen);
  }
};
