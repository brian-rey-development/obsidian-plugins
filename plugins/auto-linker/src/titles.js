const { MIN_TITLE_LENGTH } = require("./constants");

function fileTitles(app, file) {
  const aliases = [].concat(app.metadataCache.getFileCache(file)?.frontmatter?.aliases ?? []);
  return [file.basename, ...aliases].map(String).filter((title) => title.length >= MIN_TITLE_LENGTH);
}

function buildTitleIndex(app) {
  const entries = app.vault.getMarkdownFiles().flatMap((file) => fileTitles(app, file).map((title) => ({ title, file })));
  return entries.sort((a, b) => b.title.length - a.title.length);
}

function matchPrefix(index, phrase, currentPath) {
  const needle = phrase.toLowerCase();
  return index.filter((entry) => entry.file.path !== currentPath && entry.title.length > phrase.length && entry.title.toLowerCase().startsWith(needle));
}

module.exports = { buildTitleIndex, matchPrefix };
