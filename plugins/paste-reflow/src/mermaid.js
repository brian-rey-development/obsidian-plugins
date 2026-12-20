const { MERMAID_DIRECTIVE, MERMAID_FLOW, MERMAID_TYPED, MERMAID_BARE, FENCE_LINE } = require("./constants");
const { normalizeNewlines } = require("./text");

function isMermaid(text) {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const first = lines.find((line) => !MERMAID_DIRECTIVE.test(line));
  if (lines.length < 2 || !first || FENCE_LINE.test(lines[0])) return false;
  return MERMAID_FLOW.test(first) || MERMAID_TYPED.test(first) || MERMAID_BARE.test(first);
}

function fenceMermaid(text) {
  return `\`\`\`mermaid\n${normalizeNewlines(text).trim()}\n\`\`\`\n`;
}

function insideFence(editor) {
  if (!editor) return false;
  const { line } = editor.getCursor();
  let open = false;
  for (let index = 0; index < line; index++) {
    if (FENCE_LINE.test(editor.getLine(index))) open = !open;
  }
  return open;
}

module.exports = { isMermaid, fenceMermaid, insideFence };
