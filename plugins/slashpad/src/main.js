const { Plugin, Notice } = require("obsidian");
const { SVG_DATA_MARK, LINK_INSERT_DELAY_MS, CONVERT_DELAY_MS } = require("./constants");
const { decodeDataUri, findInlineSvgImages, applySwaps, extractSvg, svgFromHtml } = require("./svg-detection");
const { toFigure } = require("./svg-figure");
const { embedFor, planSwaps } = require("./figure-store");
const { loadSnippets } = require("./snippets");
const { sortAttachment } = require("./attachments");
const SnippetSuggest = require("./snippet-suggest");

function notifyConverted(count) {
  new Notice(`Slashpad: converted ${count} inline SVG${count === 1 ? "" : "s"}`);
}

module.exports = class SlashSnippets extends Plugin {
  async onload() {
    this.snippets = [];
    await this.loadSnippets();
    this.registerEditorSuggest(new SnippetSuggest(this));
    this.registerEvent(
      this.app.workspace.on("editor-paste", (event, editor, view) => this.onPaste(event, editor, view))
    );
    this.registerEvent(this.app.workspace.on("editor-change", (editor, info) => this.scheduleConversion(editor, info)));
    // Before the layout is ready, "create" fires once for every file in the vault.
    this.app.workspace.onLayoutReady(() => this.watchNewAttachments());
    this.registerCommands();
  }

  registerCommands() {
    this.addCommand({
      id: "reload",
      name: "Reload snippets",
      callback: () => this.loadSnippets(),
    });
    this.addCommand({
      id: "convert-svgs",
      name: "Convert inline SVG images in this note to figures",
      editorCallback: async (editor, view) => {
        const count = await this.convertEditor(editor, view.file?.path ?? "");
        notifyConverted(count);
      },
    });
    this.addCommand({
      id: "convert-svgs-vault",
      name: "Convert inline SVG images in all notes to figures",
      callback: () => this.convertVault(),
    });
  }

  async loadSnippets() {
    try {
      this.snippets = await loadSnippets(this.app.vault.adapter, this.manifest.dir);
    } catch (error) {
      new Notice(`Slashpad: invalid snippets.json (${error.message})`);
    }
  }

  onPaste(event, editor, view) {
    if (event.defaultPrevented) return;
    const data = event.clipboardData;
    const text = data?.getData("text/plain") ?? "";
    const notePath = view.file?.path ?? "";
    if (findInlineSvgImages(text).length) {
      event.preventDefault();
      return this.pasteConverted(text, editor, notePath);
    }
    const plain = extractSvg(text);
    const sources = plain ? [plain] : svgFromHtml(data?.getData("text/html") ?? "");
    if (!sources.length) return;
    event.preventDefault();
    this.pasteFigures(sources, editor, notePath);
  }

  async pasteConverted(text, editor, notePath) {
    const swaps = await planSwaps(this.app, text, notePath);
    editor.replaceSelection(applySwaps(text, swaps));
  }

  async pasteFigures(sources, editor, notePath) {
    const embeds = [];
    for (const source of sources) {
      const embed = await embedFor(this.app, source, notePath);
      if (embed) embeds.push(embed);
    }
    if (embeds.length) editor.replaceSelection(`${embeds.join("\n")}\n`);
  }

  scheduleConversion(editor, info) {
    window.clearTimeout(this.conversionTimer);
    this.conversionTimer = window.setTimeout(() => {
      if (editor.getValue().includes(SVG_DATA_MARK)) this.convertEditor(editor, info.file?.path ?? "");
    }, CONVERT_DELAY_MS);
  }

  async convertEditor(editor, notePath) {
    const text = editor.getValue();
    const swaps = await planSwaps(this.app, text, notePath);
    for (const { from, to, embed } of swaps.reverse()) {
      const start = editor.offsetToPos(from);
      const end = editor.offsetToPos(to);
      if (editor.getRange(start, end) === text.slice(from, to)) editor.replaceRange(embed, start, end);
    }
    return swaps.length;
  }

  async convertFile(file) {
    const text = await this.app.vault.read(file);
    if (!text.includes(SVG_DATA_MARK)) return 0;
    const swaps = await planSwaps(this.app, text, file.path);
    if (!swaps.length) return 0;
    await this.app.vault.process(file, (current) => {
      if (current !== text) return current;
      return applySwaps(text, swaps);
    });
    return swaps.length;
  }

  async convertVault() {
    let converted = 0;
    for (const file of this.app.vault.getMarkdownFiles()) converted += await this.convertFile(file);
    notifyConverted(converted);
  }

  watchNewAttachments() {
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        window.setTimeout(() => sortAttachment(this.app, file), LINK_INSERT_DELAY_MS);
      })
    );
  }
};

module.exports.internals = { findInlineSvgImages, decodeDataUri, toFigure, extractSvg, svgFromHtml };
