const { EditorSuggest } = require("obsidian");
const { MAX_SUGGESTIONS } = require("../constants");
const { markdownLink } = require("../links");
const { insideLink, insideFence, typedPhrase } = require("../typing");

class LiveSuggest extends EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onTrigger(cursor, editor) {
    const { live, minChars } = this.plugin.settings;
    if (!live) return null;
    const before = editor.getLine(cursor.line).slice(0, cursor.ch);
    if (insideLink(before) || insideFence(editor, cursor.line)) return null;
    const typed = typedPhrase(before, minChars, (phrase) => this.plugin.matchesPrefix(phrase).length > 0);
    if (!typed) return null;
    return { start: { line: cursor.line, ch: cursor.ch - typed.length }, end: cursor, query: typed };
  }

  getSuggestions({ query }) {
    return this.plugin.matchesPrefix(query).slice(0, MAX_SUGGESTIONS);
  }

  renderSuggestion(entry, el) {
    el.createEl("strong", { text: entry.title });
    el.createSpan({ cls: "autolink-target", text: `  ${entry.file.parent?.path ?? ""}` });
  }

  selectSuggestion(entry) {
    const { editor, start, end } = this.context;
    const sourcePath = this.app.workspace.getActiveFile()?.path ?? "";
    editor.replaceRange(markdownLink(this.app, entry.file, entry.title, sourcePath), start, end);
  }
}

module.exports = { LiveSuggest };
