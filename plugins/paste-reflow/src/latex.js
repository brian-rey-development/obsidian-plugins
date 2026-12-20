const {
  PROTECTED,
  PLACEHOLDER,
  PLACEHOLDER_MARK,
  DISPLAY_BLOCK,
  DISPLAY_INLINE,
  BARE_BLOCK,
  INLINE_MATH,
  LOOKS_LIKE_MATH,
  LOOKS_LIKE_BARE_MATH,
  QUOTE_MARKERS,
} = require("./constants");
const { normalizeNewlines } = require("./text");

function mathLines(prefix, body) {
  const quoted = prefix.includes(">");
  return body
    .split("\n")
    .map((line) => (quoted ? line.replace(QUOTE_MARKERS, "") : line).trim())
    .filter(Boolean);
}

function toMathBlock(prefix, body) {
  return ["$$", ...mathLines(prefix, body), "$$"].map((line) => prefix + line).join("\n");
}

function convertDelimiters(text) {
  return text
    .replace(DISPLAY_BLOCK, (match, prefix, body) =>
      LOOKS_LIKE_MATH.test(body) ? toMathBlock(prefix, body) : match
    )
    .replace(BARE_BLOCK, (match, prefix, body) =>
      LOOKS_LIKE_BARE_MATH.test(body) ? toMathBlock(prefix, body) : match
    )
    .replace(DISPLAY_INLINE, (match, body) =>
      LOOKS_LIKE_MATH.test(body) ? `$$${mathLines("", body).join(" ")}$$` : match
    )
    .replace(INLINE_MATH, (_, body) => `$${body.trim()}$`);
}

function fixLatex(text) {
  const kept = [];
  const masked = normalizeNewlines(text)
    .replace(PROTECTED, (match) => `${PLACEHOLDER_MARK}${kept.push(match) - 1}${PLACEHOLDER_MARK}`);
  return convertDelimiters(masked).replace(PLACEHOLDER, (_, index) => kept[index]);
}

module.exports = { fixLatex };
