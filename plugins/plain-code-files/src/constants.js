const VIEW_TYPE = "plain-code-file";
const ICON = "file-code";
const VIEW_CLASS = "plain-code-view";
const NAME_INPUT_CLASS = "plain-code-name";
const DEFAULT_TITLE = "Code";
const COMMAND_ID = "new-file";
const NEW_FILE_TITLE = "New file...";
const NEW_FILE_ICON = "file-plus";
const NEW_ITEMS_SECTION = "action-primary";
const NAME_EXAMPLE = "script.py";
const FORBIDDEN_CHARACTERS = /[\\/:]/;
const BINARY_EXTENSIONS = new Set(
  "zip gz tar rar 7z dmg exe bin doc docx xls xlsx ppt pptx sqlite db pyc parquet".split(" ")
);
const DEFAULT_INDENT = "    ";
const TAB_CHARACTER = "\t";
const CRLF = "\r\n";
const LF = "\n";
const NULL_MODE = "null";
const TAB_WIDTH = 4;
const FIRST_INDENT = /^(\t| {2,})(?=\S)/m;
const MODES = {
  py: "text/x-python",
  js: "text/javascript",
  ts: "text/typescript",
  jsx: "text/jsx",
  tsx: "text/typescript-jsx",
  sh: "text/x-sh",
  sql: "text/x-sql",
  r: "text/x-rsrc",
  json: "application/json",
  yaml: "text/x-yaml",
  yml: "text/x-yaml",
  toml: "text/x-toml",
  html: "text/html",
  css: "text/css",
};

const NO_COMPLETION_INSIDE = ["comment", "string"];
const TOKEN_CLASS_PREFIX = "cm-";
const TOKEN_NAME_SEPARATOR = /[ _]/;
const TWO_OR_MORE_LETTERS = /\w{2,}/;
const ONLY_TWO_OR_MORE_LETTERS = /^\w{2,}$/;
const SNIPPETS = {
  py: [
    ["def", "function", "def ${name}(${args}):\n\t${}"],
    ["class", "class", "class ${Name}:\n\tdef __init__(self${args}):\n\t\t${}"],
    ["for", "loop", "for ${item} in ${items}:\n\t${}"],
    ["ifmain", "entry point", 'if __name__ == "__main__":\n\t${}'],
  ],
};

// The Python list shipped with Obsidian leaves out the Python 3 builtins.
const EXTRA_WORDS = {
  py: ["print", "bytes", "ascii", "exec", "nonlocal", "async", "await", "True", "False", "None"],
};

module.exports = {
  VIEW_TYPE,
  ICON,
  VIEW_CLASS,
  NAME_INPUT_CLASS,
  DEFAULT_TITLE,
  COMMAND_ID,
  NEW_FILE_TITLE,
  NEW_FILE_ICON,
  NEW_ITEMS_SECTION,
  NAME_EXAMPLE,
  FORBIDDEN_CHARACTERS,
  BINARY_EXTENSIONS,
  DEFAULT_INDENT,
  TAB_CHARACTER,
  CRLF,
  LF,
  NULL_MODE,
  TAB_WIDTH,
  FIRST_INDENT,
  MODES,
  NO_COMPLETION_INSIDE,
  TOKEN_CLASS_PREFIX,
  TOKEN_NAME_SEPARATOR,
  TWO_OR_MORE_LETTERS,
  ONLY_TWO_OR_MORE_LETTERS,
  SNIPPETS,
  EXTRA_WORDS,
};
