const { EditorState } = require("@codemirror/state");
const { Decoration, ViewPlugin } = require("@codemirror/view");
const language = require("@codemirror/language");
const { completions } = require("./completions");
const { MODES, NULL_MODE } = require("./constants");
const { indentColumns } = require("./indent");
const { tokenClasses } = require("./token-classes");

function tokenDecorations(editorView) {
  const marks = [];
  for (const visible of editorView.visibleRanges) {
    language.syntaxTree(editorView.state).iterate({
      ...visible,
      enter: ({ type, from, to }) => {
        if (type.isTop || from === to) return;
        marks.push(Decoration.mark({ class: tokenClasses(type.name) }).range(from, to));
      },
    });
  }
  return Decoration.set(marks, true);
}

const tokenColors = ViewPlugin.fromClass(
  class {
    constructor(editorView) {
      this.decorations = tokenDecorations(editorView);
    }

    update(update) {
      this.decorations = tokenDecorations(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations }
);

function streamParser(cm5, mode) {
  return language.StreamLanguage.define({
    startState: () => cm5.startState(mode),
    copyState: (state) => cm5.copyState(mode, state),
    token: (stream, state) => mode.token(stream, state),
    blankLine: (state) => mode.blankLine?.(state),
    indent: (state, textAfter) => {
      const columns = mode.indent?.(state, textAfter);
      return typeof columns === "number" ? columns : null;
    },
  });
}

function commentTokens({ lineComment, blockCommentStart, blockCommentEnd }) {
  const tokens = {
    ...(lineComment && { line: lineComment }),
    ...(blockCommentStart && { block: { open: blockCommentStart, close: blockCommentEnd } }),
  };
  return EditorState.languageData.of(() => [{ commentTokens: tokens }]);
}

function highlighting(extension, indent) {
  const cm5 = window.CodeMirror;
  const columns = indentColumns(indent);
  const mode = cm5.getMode({ indentUnit: columns }, MODES[extension] ?? NULL_MODE);
  const parser = streamParser(cm5, mode);
  return [parser, tokenColors, commentTokens(mode), completions(mode.name, extension)];
}

module.exports = { highlighting };
