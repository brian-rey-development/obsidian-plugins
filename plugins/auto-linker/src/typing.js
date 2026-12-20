const { MAX_WORDS_BACK, TRAILING_WORDS, WORD_CHAR_END, FENCE_LINE, OPEN_MARKDOWN_LINK } = require("./constants");

function insideLink(before) {
  return before.lastIndexOf("[[") > before.lastIndexOf("]]") || OPEN_MARKDOWN_LINK.test(before);
}

function insideFence(editor, line) {
  let fences = 0;
  for (let index = 0; index < line; index += 1) if (FENCE_LINE.test(editor.getLine(index))) fences += 1;
  return fences % 2 === 1;
}

function isSuggestible(before, phrase, minChars, hasMatch) {
  const atEdge = !WORD_CHAR_END.test(before.slice(0, before.length - phrase.length));
  return atEdge && phrase.length >= minChars && hasMatch(phrase);
}

function typedPhrase(before, minChars, hasMatch) {
  const tail = before.match(TRAILING_WORDS)?.[0];
  if (!tail) return null;
  const words = tail.split(" ");
  for (let take = Math.min(words.length, MAX_WORDS_BACK); take >= 1; take -= 1) {
    const phrase = words.slice(-take).join(" ");
    if (isSuggestible(before, phrase, minChars, hasMatch)) return phrase;
  }
  return null;
}

module.exports = { insideLink, insideFence, typedPhrase };
