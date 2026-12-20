const DEFAULT_SETTINGS = { live: true, minChars: 4 };
const MIN_TITLE_LENGTH = 3;
const MIN_CHARS_SETTING = 2;
const MAX_SUGGESTIONS = 6;
const MAX_WORDS_BACK = 4;
const SNIPPET_RADIUS = 36;
const INDEX_EVENTS = ["create", "delete", "rename"];

const WORD_EDGE = "[\\p{L}\\p{N}_]";
const TRAILING_WORDS = /[\p{L}\p{N}][\p{L}\p{N}'’\- ]*$/u;
const WORD_CHAR_END = /[\p{L}\p{N}]$/u;
const FENCE_LINE = /^\s*(```|~~~)/;
const OPEN_MARKDOWN_LINK = /\]\([^)]*$/;
const WHITESPACE = /\s+/g;
const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;
const PROTECTED_PATTERNS = [
  /^---\n[\s\S]*?\n---/,
  /^[ \t]*(```|~~~)[\s\S]*?(?:\1|$(?![\s\S]))/,
  /`[^`\n]*`/,
  /\$\$[\s\S]*?\$\$/,
  /\$[^$\n]+\$/,
  /!?\[\[[^\]]*\]\]/,
  /!?\[[^\]\n]*\]\([^)\n]*\)/,
  /https?:\/\/\S+/,
  /^#{1,6}[ \t].*$/,
];
const PROTECTED = new RegExp(PROTECTED_PATTERNS.map((pattern) => pattern.source).join("|"), "gm");

module.exports = {
  DEFAULT_SETTINGS,
  MIN_TITLE_LENGTH,
  MIN_CHARS_SETTING,
  MAX_SUGGESTIONS,
  MAX_WORDS_BACK,
  SNIPPET_RADIUS,
  INDEX_EVENTS,
  WORD_EDGE,
  TRAILING_WORDS,
  WORD_CHAR_END,
  FENCE_LINE,
  OPEN_MARKDOWN_LINK,
  WHITESPACE,
  REGEX_SPECIALS,
  PROTECTED,
};
