const { TOKEN_CLASS_PREFIX, TOKEN_NAME_SEPARATOR } = require("./constants");

// Obsidian's StreamLanguage names nodes after the raw token and sets no highlight tags,
// so the standard CodeMirror highlighters color nothing.
function tokenClasses(typeName) {
  return typeName
    .split(TOKEN_NAME_SEPARATOR)
    .map((token) => `${TOKEN_CLASS_PREFIX}${token}`)
    .join(" ");
}

module.exports = { tokenClasses };
