const {
  START_MARK,
  END_MARK,
  MARKED_CALLOUT,
  DAY_FORMAT,
  TABLE_HEADER,
  EMPTY_OPEN,
  EMPTY_MARKED,
  EMPTY_FIXED,
} = require("./constants");

const day = (time) => DAY_FORMAT.format(new Date(time));
const cell = (text) => String(text).replace(/\|/g, "\\|").replace(/\n/g, " ");
const orPlaceholder = (lines, placeholder) => (lines.length ? lines : [placeholder]);

const openRow = (where, entry) =>
  `| ${where} | ${cell(entry.given)} | ${cell(entry.expected)} | ${entry.tries} | ${day(entry.last)} |`;

const fixedLine = (entry) => `- ${entry.title} (${day(entry.fixedAt)})`;

const markedTitles = (text) => [...text.matchAll(MARKED_CALLOUT)].map((match) => match[1].trim());

function composeBody({ openRows, markedLines, fixedLines }) {
  const table = openRows.length ? [...TABLE_HEADER, ...openRows] : [EMPTY_OPEN];
  const marked = orPlaceholder(markedLines, EMPTY_MARKED);
  const fixed = orPlaceholder(fixedLines, EMPTY_FIXED);
  return [START_MARK, "## To review", "", ...table, "", "## Marked mistakes", "", ...marked, "", "## Fixed", "", ...fixed, END_MARK].join("\n");
}

function replaceBlock(text, body) {
  const start = text.indexOf(START_MARK);
  const end = text.indexOf(END_MARK);
  if (start === -1 || end < start) return `${text.trimEnd()}\n\n${body}\n`;
  return text.slice(0, start) + body + text.slice(end + END_MARK.length);
}

const folderOf = (path) => path.split("/").slice(0, -1).join("/");

module.exports = { openRow, fixedLine, markedTitles, composeBody, replaceBlock, folderOf };
