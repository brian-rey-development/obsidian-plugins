const { WORD_EDGE, REGEX_SPECIALS, PROTECTED } = require("./constants");

const escapeRegex = (text) => text.replace(REGEX_SPECIALS, "\\$&");
const blank = (match) => " ".repeat(match.length);
const byStart = (a, b) => a.start - b.start;
const overlaps = (a, b) => a.start < b.end && a.end > b.start;

function titlePattern(title) {
  return new RegExp(`(?<!${WORD_EDGE})${escapeRegex(title)}(?!${WORD_EDGE})`, "giu");
}

function findMentions(text, titles, selfPath) {
  const masked = text.replace(PROTECTED, blank);
  const taken = [];
  const mentions = [];
  for (const entry of titles) {
    if (entry.file.path === selfPath) continue;
    const match = titlePattern(entry.title).exec(masked);
    if (!match) continue;
    const range = { start: match.index, end: match.index + match[0].length };
    if (taken.some((other) => overlaps(range, other))) continue;
    taken.push(range);
    mentions.push({ ...range, text: text.slice(range.start, range.end), file: entry.file });
  }
  return mentions.sort(byStart);
}

module.exports = { findMentions };
