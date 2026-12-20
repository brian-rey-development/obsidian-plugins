const { CURSOR } = require("./constants");

async function loadSnippets(adapter, directory) {
  return JSON.parse(await adapter.read(`${directory}/snippets.json`));
}

function matchSnippets(snippets, query) {
  const needle = query.toLowerCase();
  return snippets.filter((snippet) => snippet.trigger.startsWith(needle));
}

function splitAtCursor(body) {
  const [before, after = ""] = body.split(CURSOR);
  return { text: before + after, cursorOffset: before.length };
}

module.exports = { loadSnippets, matchSnippets, splitAtCursor };
