const { DEFAULT_INDENT, FIRST_INDENT, TAB_CHARACTER, TAB_WIDTH } = require("./constants");

function detectIndent(text) {
  return FIRST_INDENT.exec(text)?.[1] ?? DEFAULT_INDENT;
}

function indentColumns(indent) {
  return indent === TAB_CHARACTER ? TAB_WIDTH : indent.length;
}

module.exports = { detectIndent, indentColumns };
