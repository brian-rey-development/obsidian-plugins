const { CALLOUT, FENCE, QUOTE_PREFIX, TYPE_LABELS, HASH_SEED, HASH_RADIX } = require("./constants");

function hash(text) {
  let value = HASH_SEED;
  for (const char of text) value = ((value << 5) + value + char.charCodeAt(0)) | 0;
  return Math.abs(value).toString(HASH_RADIX);
}

function readBody(lines, from) {
  const body = [];
  let end = from;
  while (lines[end + 1]?.startsWith(">")) {
    end += 1;
    body.push(lines[end].replace(QUOTE_PREFIX, ""));
  }
  return { back: body.join("\n").trim(), end };
}

function buildCard(path, match, back) {
  const type = TYPE_LABELS[match[1].toLowerCase()];
  const front = match[2].trim();
  if (!back || !front) return null;
  return { id: hash(`${path}|${type}|${front}`), path, type, front, back };
}

function parseCards(path, text) {
  const lines = text.split("\n");
  const cards = [];
  let fenced = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (FENCE.test(lines[index])) fenced = !fenced;
    const match = fenced ? null : lines[index].match(CALLOUT);
    if (!match) continue;
    const { back, end } = readBody(lines, index);
    index = end;
    const card = buildCard(path, match, back);
    if (card) cards.push(card);
  }
  return cards;
}

module.exports = { hash, parseCards };
