const autocomplete = require("@codemirror/autocomplete");
const {
  EXTRA_WORDS,
  NO_COMPLETION_INSIDE,
  ONLY_TWO_OR_MORE_LETTERS,
  SNIPPETS,
  TWO_OR_MORE_LETTERS,
} = require("./constants");

function completions(modeName, extension) {
  const snippets = (SNIPPETS[extension] ?? []).map(([label, detail, template]) =>
    autocomplete.snippetCompletion(template, { label, detail, type: "keyword" })
  );
  const taken = new Set(snippets.map((snippet) => snippet.label));
  const shipped = window.CodeMirror.helpers.hintWords[modeName] ?? [];
  const keywords = [...new Set([...shipped, ...(EXTRA_WORDS[extension] ?? [])])]
    .filter((word) => !taken.has(word))
    .map((label) => ({ label, type: "keyword" }));
  const known = [...snippets, ...keywords];
  const sources = known.length ? [autocomplete.completeFromList(known)] : [];
  return autocomplete.autocompletion({
    icons: false,
    override: [...sources, autocomplete.completeAnyWord].map((source) =>
      autocomplete.ifNotIn(NO_COMPLETION_INSIDE, afterTwoLetters(source))
    ),
  });
}

function afterTwoLetters(source) {
  return (context) => {
    if (!context.explicit && !context.matchBefore(TWO_OR_MORE_LETTERS)) return null;
    const result = source(context);
    return result && { ...result, validFor: ONLY_TWO_OR_MORE_LETTERS };
  };
}

// Without this, Enter after a fully typed word "accepts" it and adds no new line.
function dismissFinishedWord(editor) {
  const selected = autocomplete.selectedCompletion(editor.state);
  if (!selected || selected.apply) return false;
  const { head } = editor.state.selection.main;
  const typed = editor.state.sliceDoc(head - selected.label.length, head);
  if (typed === selected.label) autocomplete.closeCompletion(editor);
  return false;
}

module.exports = { completions, dismissFinishedWord };
