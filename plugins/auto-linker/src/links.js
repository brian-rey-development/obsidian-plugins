const aliasFor = (text, file) => (text === file.basename ? undefined : text);

function markdownLink(app, file, text, sourcePath) {
  return app.fileManager.generateMarkdownLink(file, sourcePath, undefined, aliasFor(text, file));
}

module.exports = { markdownLink };
