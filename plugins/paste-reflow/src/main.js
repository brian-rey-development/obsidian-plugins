const { Plugin } = require("obsidian");
const {
  DEFAULT_SETTINGS,
  EDITING_SELECTOR,
  TEXT_INPUT_SELECTOR,
  CODE_VIEW_SELECTOR,
  CARD_IFRAME_SELECTOR,
  IFRAME_SCAN_MS,
  SVG_MARKUP,
  PREVIEW_OFF,
  PREVIEW_ALWAYS,
  LARGE_CHANGE_LINES,
} = require("./constants");
const { fixLatex } = require("./latex");
const { reflow } = require("./reflow");
const { transformClipboard } = require("./transform");
const PreviewModal = require("./preview-modal");
const PasteReflowSettings = require("./settings");

module.exports = class PasteReflow extends Plugin {
  replaying = false;
  hookedDocuments = new WeakSet();

  async onload() {
    this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };
    this.addSettingTab(new PasteReflowSettings(this.app, this));
    this.hookDocument(document);
    this.registerInterval(window.setInterval(() => this.hookCardIframes(), IFRAME_SCAN_MS));
    this.addCommand({
      id: "reflow-selection",
      name: "Reflow selection into paragraphs",
      editorCallback: (editor) => this.reflowSelection(editor),
    });
    this.addCommand({
      id: "fix-latex",
      name: "Fix LaTeX in selection or whole note",
      editorCallback: (editor) => this.fixEditorLatex(editor),
    });
  }

  hookDocument(doc) {
    if (this.hookedDocuments.has(doc)) return;
    this.hookedDocuments.add(doc);
    const listener = (event) => this.handlePaste(event);
    doc.addEventListener("paste", listener, true);
    this.register(() => doc.removeEventListener("paste", listener, true));
  }

  hookCardIframes() {
    for (const frame of document.querySelectorAll(CARD_IFRAME_SELECTOR)) {
      if (frame.contentDocument) this.hookDocument(frame.contentDocument);
    }
  }

  shouldHandle(event) {
    const target = event.target;
    if (this.replaying || typeof target?.closest !== "function") return false;
    if (target.closest(TEXT_INPUT_SELECTOR) || target.closest(CODE_VIEW_SELECTOR)) return false;
    return target.closest(EDITING_SELECTOR) !== null;
  }

  handlePaste(event) {
    if (!this.shouldHandle(event)) return;
    const text = event.clipboardData?.getData("text/plain") ?? "";
    const html = event.clipboardData?.getData("text/html") ?? "";
    if (SVG_MARKUP.test(text) || SVG_MARKUP.test(html)) return;
    const transformed = transformClipboard(text, this.app.workspace.activeEditor?.editor);
    if (transformed === text) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = event.target;
    if (!this.wantsPreview(text, transformed)) return this.replay(target, transformed);
    new PreviewModal(this.app, text, transformed, (chosen) => this.finishPaste(target, chosen)).open();
  }

  wantsPreview(original, transformed) {
    if (this.settings.preview === PREVIEW_ALWAYS) return true;
    if (this.settings.preview === PREVIEW_OFF) return false;
    return original.split("\n").length - transformed.split("\n").length >= LARGE_CHANGE_LINES;
  }

  finishPaste(target, text) {
    if (text === null) return;
    target.focus();
    this.replay(target, text);
  }

  replay(target, text) {
    const win = target.ownerDocument.defaultView;
    const clipboardData = new win.DataTransfer();
    clipboardData.setData("text/plain", text);
    this.replaying = true;
    try {
      target.dispatchEvent(
        new win.ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
      );
    } finally {
      this.replaying = false;
    }
  }

  reflowSelection(editor) {
    const selection = editor.getSelection();
    if (!selection) return;
    editor.replaceSelection(reflow(selection));
  }

  fixEditorLatex(editor) {
    const selection = editor.getSelection();
    const text = selection || editor.getValue();
    const fixed = fixLatex(text);
    if (fixed === text) return;
    if (selection) editor.replaceSelection(fixed);
    else editor.setValue(fixed);
  }
};
