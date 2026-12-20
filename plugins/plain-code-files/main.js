const { Modal, Notice, Plugin, Scope, TFolder, TextFileView } = require("obsidian");
const { EditorState, Prec } = require("@codemirror/state");
const cmView = require("@codemirror/view");
const { Decoration, EditorView, ViewPlugin, keymap, lineNumbers } = cmView;
const commands = require("@codemirror/commands");
const { defaultKeymap, history, historyKeymap, indentWithTab } = commands;
const language = require("@codemirror/language");
const autocomplete = require("@codemirror/autocomplete");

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

function completions(modeName, extension) {
  const snippets = (SNIPPETS[extension] ?? []).map(([label, detail, template]) =>
    autocomplete.snippetCompletion(template, { label, detail, type: "keyword" })
  );
  const taken = new Set(snippets.map((snippet) => snippet.label));
  const shipped = window.CodeMirror.helpers.hintWords[modeName] ?? [];
  const keywords = [...new Set([...shipped, ...(EXTRA_WORDS[extension] ?? [])])]
    .filter((word) => !taken.has(word))
    .map((label) => ({ label, type: "keyword" }));
  const known = [...snippets, ...keywords];
  const sources = known.length ? [autocomplete.completeFromList(known)] : [];
  return autocomplete.autocompletion({
    icons: false,
    override: [...sources, autocomplete.completeAnyWord].map((source) =>
      autocomplete.ifNotIn(NO_COMPLETION_INSIDE, afterTwoLetters(source))
    ),
  });
}

function afterTwoLetters(source) {
  return (context) => {
    if (!context.explicit && !context.matchBefore(TWO_OR_MORE_LETTERS)) return null;
    const result = source(context);
    return result && { ...result, validFor: ONLY_TWO_OR_MORE_LETTERS };
  };
}

// Without this, Enter after a fully typed word "accepts" it and adds no new line.
function dismissFinishedWord(editor) {
  const selected = autocomplete.selectedCompletion(editor.state);
  if (!selected || selected.apply) return false;
  const { head } = editor.state.selection.main;
  const typed = editor.state.sliceDoc(head - selected.label.length, head);
  if (typed === selected.label) autocomplete.closeCompletion(editor);
  return false;
}

function commentTokens({ lineComment, blockCommentStart, blockCommentEnd }) {
  const tokens = {
    ...(lineComment && { line: lineComment }),
    ...(blockCommentStart && { block: { open: blockCommentStart, close: blockCommentEnd } }),
  };
  return EditorState.languageData.of(() => [{ commentTokens: tokens }]);
}

function detectIndent(text) {
  return FIRST_INDENT.exec(text)?.[1] ?? DEFAULT_INDENT;
}

// Obsidian's StreamLanguage names nodes after the raw token and sets no highlight tags,
// so the standard CodeMirror highlighters color nothing.
function tokenClasses(typeName) {
  return typeName
    .split(TOKEN_NAME_SEPARATOR)
    .map((token) => `${TOKEN_CLASS_PREFIX}${token}`)
    .join(" ");
}

function tokenDecorations(editorView) {
  const marks = [];
  for (const visible of editorView.visibleRanges) {
    language.syntaxTree(editorView.state).iterate({
      ...visible,
      enter: ({ type, from, to }) => {
        if (type.isTop || from === to) return;
        marks.push(Decoration.mark({ class: tokenClasses(type.name) }).range(from, to));
      },
    });
  }
  return Decoration.set(marks, true);
}

const tokenColors = ViewPlugin.fromClass(
  class {
    constructor(editorView) {
      this.decorations = tokenDecorations(editorView);
    }

    update(update) {
      this.decorations = tokenDecorations(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations }
);

function streamParser(cm5, mode) {
  return language.StreamLanguage.define({
    startState: () => cm5.startState(mode),
    copyState: (state) => cm5.copyState(mode, state),
    token: (stream, state) => mode.token(stream, state),
    blankLine: (state) => mode.blankLine?.(state),
    indent: (state, textAfter) => {
      const columns = mode.indent?.(state, textAfter);
      return typeof columns === "number" ? columns : null;
    },
  });
}

function highlighting(extension, indent) {
  const cm5 = window.CodeMirror;
  const columns = indent === TAB_CHARACTER ? TAB_WIDTH : indent.length;
  const mode = cm5.getMode({ indentUnit: columns }, MODES[extension] ?? NULL_MODE);
  const parser = streamParser(cm5, mode);
  return [parser, tokenColors, commentTokens(mode), completions(mode.name, extension)];
}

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

function documentExtensions(data, indent) {
  return [
    EditorState.lineSeparator.of(data.includes(CRLF) ? CRLF : LF),
    EditorState.tabSize.of(TAB_WIDTH),
    language.indentUnit.of(indent),
  ];
}

function editingExtensions() {
  return [
    Prec.highest(keymap.of([{ key: "Enter", run: dismissFinishedWord }])),
    language.indentOnInput(),
    language.bracketMatching(),
    lineNumbers(),
    cmView.highlightActiveLine(),
    cmView.highlightActiveLineGutter(),
    history(),
    autocomplete.closeBrackets(),
    keymap.of([
      { key: "Tab", run: autocomplete.acceptCompletion },
      ...autocomplete.closeBracketsKeymap,
      indentWithTab,
      ...defaultKeymap,
      ...historyKeymap,
    ]),
  ];
}

class CodeFileView extends TextFileView {
  constructor(leaf) {
    super(leaf);
    // Obsidian takes Mod+/ before the editor sees it, so the view claims it in its own scope.
    this.scope = new Scope(this.app.scope);
    this.scope.register(["Mod"], "/", () => {
      commands.toggleComment(this.editor);
      return false;
    });
  }

  getViewType() {
    return VIEW_TYPE;
  }

  getIcon() {
    return ICON;
  }

  getDisplayText() {
    return this.file?.name ?? DEFAULT_TITLE;
  }

  async onOpen() {
    this.contentEl.addClass(VIEW_CLASS);
    this.editor = new EditorView({ parent: this.contentEl });
  }

  async onClose() {
    this.editor.destroy();
  }

  getViewData() {
    return this.editor.state.sliceDoc();
  }

  setViewData(data, clear) {
    if (!clear && data === this.getViewData()) return;
    this.editor.setState(this.createState(data));
  }

  clear() {
    this.editor.setState(EditorState.create());
  }

  createState(data) {
    const indent = detectIndent(data);
    return EditorState.create({
      doc: data,
      extensions: [
        ...documentExtensions(data, indent),
        ...editingExtensions(),
        highlighting(this.file.extension, indent),
        EditorView.updateListener.of((update) => update.docChanged && this.requestSave()),
      ],
    });
  }
}

class NewFileModal extends Modal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }

  onOpen() {
    this.titleEl.setText("New file");
    const input = this.contentEl.createEl("input", {
      type: "text",
      cls: NAME_INPUT_CLASS,
      placeholder: `Name with extension, like ${NAME_EXAMPLE}`,
    });
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      this.close();
      this.onSubmit(input.value.trim());
    });
    input.focus();
  }

  onClose() {
    this.contentEl.empty();
  }
}

module.exports = class PlainCodeFiles extends Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new CodeFileView(leaf));
    this.addedExtensions = (await this.loadData())?.extensions ?? [];
    [...Object.keys(MODES), ...this.addedExtensions].forEach((ext) => this.claimExtension(ext));
    this.addCommand({
      id: COMMAND_ID,
      name: NEW_FILE_TITLE,
      callback: () => this.promptNewFile(this.activeFolder()),
    });
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, target) => this.addNewFileItem(menu, target))
    );
  }

  claimExtension(extension) {
    if (this.app.viewRegistry.getTypeByExtension(extension)) return false;
    this.registerExtensions([extension], VIEW_TYPE);
    return true;
  }

  addNewFileItem(menu, target) {
    if (!(target instanceof TFolder)) return;
    menu.addItem((item) =>
      item
        .setTitle(NEW_FILE_TITLE)
        .setIcon(NEW_FILE_ICON)
        .setSection(NEW_ITEMS_SECTION)
        .onClick(() => this.promptNewFile(target))
    );
  }

  activeFolder() {
    const activePath = this.app.workspace.getActiveFile()?.path ?? "";
    return this.app.fileManager.getNewFileParent(activePath);
  }

  promptNewFile(folder) {
    new NewFileModal(this.app, (name) => this.createFile(folder, name)).open();
  }

  async createFile(folder, name) {
    if (!name) return;
    const problem = nameProblem(name);
    if (problem) return new Notice(problem);
    const path = folder.isRoot() ? name : `${folder.path}/${name}`;
    if (await this.app.vault.adapter.exists(path)) return new Notice(`${name} already exists`);
    try {
      const file = await this.app.vault.create(path, "");
      await this.supportExtension(file.extension);
      await this.app.workspace.getLeaf(true).openFile(file);
    } catch (error) {
      new Notice(`Could not create ${name}. ${error.message}`);
    }
  }

  async supportExtension(extension) {
    if (!this.claimExtension(extension)) return;
    this.addedExtensions = [...new Set([...this.addedExtensions, extension])];
    await this.saveData({ extensions: this.addedExtensions });
  }
};
