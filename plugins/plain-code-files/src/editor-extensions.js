const { EditorState, Prec } = require("@codemirror/state");
const cmView = require("@codemirror/view");
const { keymap, lineNumbers } = cmView;
const { defaultKeymap, history, historyKeymap, indentWithTab } = require("@codemirror/commands");
const language = require("@codemirror/language");
const autocomplete = require("@codemirror/autocomplete");
const { dismissFinishedWord } = require("./completions");
const { CRLF, LF, TAB_WIDTH } = require("./constants");

function documentExtensions(data, indent) {
  return [
    EditorState.lineSeparator.of(data.includes(CRLF) ? CRLF : LF),
    EditorState.tabSize.of(TAB_WIDTH),
    language.indentUnit.of(indent),
  ];
}

function editingExtensions() {
  return [
    Prec.highest(keymap.of([{ key: "Enter", run: dismissFinishedWord }])),
    language.indentOnInput(),
    language.bracketMatching(),
    lineNumbers(),
    cmView.highlightActiveLine(),
    cmView.highlightActiveLineGutter(),
    history(),
    autocomplete.closeBrackets(),
    keymap.of([
      { key: "Tab", run: autocomplete.acceptCompletion },
      ...autocomplete.closeBracketsKeymap,
      indentWithTab,
      ...defaultKeymap,
      ...historyKeymap,
    ]),
  ];
}

module.exports = { documentExtensions, editingExtensions };
