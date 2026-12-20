const { fixLatex } = require("./latex");
const { reflow } = require("./reflow");
const { isMermaid, fenceMermaid, insideFence } = require("./mermaid");

function transformPaste(text) {
  const fixed = fixLatex(text);
  if (!fixed.includes("\n") || fixed.includes("```")) return fixed;
  return reflow(fixed);
}

function transformClipboard(text, editor) {
  if (isMermaid(text) && !insideFence(editor)) return fenceMermaid(text);
  return transformPaste(text);
}

module.exports = { transformClipboard };
