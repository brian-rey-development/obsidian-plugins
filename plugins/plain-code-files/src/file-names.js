const { FORBIDDEN_CHARACTERS, BINARY_EXTENSIONS, NAME_EXAMPLE } = require("./constants");

function extensionOf(name) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

function nameProblem(name) {
  if (FORBIDDEN_CHARACTERS.test(name)) return "A file name cannot contain / \\ or :";
  if (name.startsWith(".")) return "Obsidian hides files that start with a dot";
  const extension = extensionOf(name);
  if (!extension) return `Add an extension, like ${NAME_EXAMPLE}`;
  if (BINARY_EXTENSIONS.has(extension)) return `.${extension} files are not plain text`;
  return null;
}

module.exports = { extensionOf, nameProblem };
