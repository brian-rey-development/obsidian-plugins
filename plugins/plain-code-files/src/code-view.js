const { Scope, TextFileView } = require("obsidian");
const { EditorState } = require("@codemirror/state");
const { EditorView } = require("@codemirror/view");
const { toggleComment } = require("@codemirror/commands");
const { DEFAULT_TITLE, ICON, VIEW_CLASS, VIEW_TYPE } = require("./constants");
const { documentExtensions, editingExtensions } = require("./editor-extensions");
const { highlighting } = require("./highlighting");
const { detectIndent } = require("./indent");

class CodeFileView extends TextFileView {
  constructor(leaf) {
    super(leaf);
    // Obsidian takes Mod+/ before the editor sees it, so the view claims it in its own scope.
    this.scope = new Scope(this.app.scope);
    this.scope.register(["Mod"], "/", () => {
      toggleComment(this.editor);
      return false;
    });
  }

  getViewType() {
    return VIEW_TYPE;
  }

  getIcon() {
    return ICON;
  }

  getDisplayText() {
    return this.file?.name ?? DEFAULT_TITLE;
  }

  async onOpen() {
    this.contentEl.addClass(VIEW_CLASS);
    this.editor = new EditorView({ parent: this.contentEl });
  }

  async onClose() {
    this.editor.destroy();
  }

  getViewData() {
    return this.editor.state.sliceDoc();
  }

  setViewData(data, clear) {
    if (!clear && data === this.getViewData()) return;
    this.editor.setState(this.createState(data));
  }

  clear() {
    this.editor.setState(EditorState.create());
  }

  createState(data) {
    const indent = detectIndent(data);
    return EditorState.create({
      doc: data,
      extensions: [
        ...documentExtensions(data, indent),
        ...editingExtensions(),
        highlighting(this.file.extension, indent),
        EditorView.updateListener.of((update) => update.docChanged && this.requestSave()),
      ],
    });
  }
}

module.exports = { CodeFileView };
