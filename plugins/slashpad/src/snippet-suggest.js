const { EditorSuggest } = require("obsidian");
const { TRIGGER } = require("./constants");
const { matchSnippets, splitAtCursor } = require("./snippets");

module.exports = class SnippetSuggest extends EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onTrigger(cursor, editor) {
    const match = editor.getLine(cursor.line).slice(0, cursor.ch).match(TRIGGER);
    if (!match) return null;
    const query = match[1];
    const start = { line: cursor.line, ch: cursor.ch - query.length - 1 };
    return { start, end: cursor, query };
  }

  getSuggestions({ query }) {
    return matchSnippets(this.plugin.snippets, query);
  }

  renderSuggestion(snippet, element) {
    element.createEl("strong", { text: `/${snippet.trigger}` });
    element.createEl("span", { text: `  ${snippet.label}` });
  }

  selectSuggestion(snippet) {
    const { editor, start, end } = this.context;
    const { text, cursorOffset } = splitAtCursor(snippet.body);
    const offset = editor.posToOffset(start) + cursorOffset;
    editor.replaceRange(text, start, end);
    editor.setCursor(editor.offsetToPos(offset));
  }
};
