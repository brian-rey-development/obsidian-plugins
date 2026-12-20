const { Modal } = require("obsidian");
const { SNIPPET_RADIUS, WHITESPACE } = require("../constants");
const { markdownLink } = require("../links");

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
    return doc.slice(Math.max(0, mention.start - SNIPPET_RADIUS), mention.end + SNIPPET_RADIUS).replace(WHITESPACE, " ");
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

module.exports = { LinkModal };
