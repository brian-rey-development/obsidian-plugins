const { Plugin, EditorSuggest, Notice } = require("obsidian");

const TRIGGER = /(?:^|\s)\/([\w-]*)$/;
const CURSOR = "{{cursor}}";

const FIGURE_SUFFIX = ".fig.svg";
const FIGURE_FOLDER = "Media/Diagrams";
const SVG_FOLDER = "Media/SVG";
const IMAGE_FOLDER = "Media/Images";
const UNSORTED_FOLDERS = ["Media", IMAGE_FOLDER];
const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp"];
// Gives Obsidian time to insert the link before the file moves.
const LINK_INSERT_DELAY_MS = 1000;

const SVG_NS = "http://www.w3.org/2000/svg";
const INK = "#1f2328";
const GRID_COLOR = "#89919c";
const GRID_SIZE = 16;
const GRID_ID = "slash-grid";
const SVG_DATA_IMG = /^<img\s[^>]*src="data:image\/svg\+xml(?:;charset=utf-8)?,([^"]+)"[^>]*>$/i;
const SVG_OPENING = /^(<\?xml[^>]*>\s*)?<svg[\s>]/i;
const SVG_CLOSING = /<\/svg>$/i;

function extractSvg(text) {
  const trimmed = text.trim();
  const dataImage = trimmed.match(SVG_DATA_IMG);
  if (dataImage) return decodeURIComponent(dataImage[1]);
  return SVG_OPENING.test(trimmed) && SVG_CLOSING.test(trimmed) ? trimmed : null;
}

function createSvgElement(doc, name, attributes) {
  const element = doc.createElementNS(SVG_NS, name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function gridPattern(doc) {
  const pattern = createSvgElement(doc, "pattern", {
    id: GRID_ID,
    width: GRID_SIZE,
    height: GRID_SIZE,
    patternUnits: "userSpaceOnUse",
  });
  const lines = { d: `M${GRID_SIZE} 0 H0 V${GRID_SIZE}`, fill: "none", stroke: GRID_COLOR, "stroke-opacity": ".22" };
  pattern.appendChild(createSvgElement(doc, "path", lines));
  return pattern;
}

function addGrid(doc, svg) {
  const box = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
  if (box.length !== 4 || box.some(Number.isNaN)) return;
  const [x, y, width, height] = box;
  const area = {
    x: x - GRID_SIZE,
    y: y - GRID_SIZE,
    width: width + GRID_SIZE * 2,
    height: height + GRID_SIZE * 2,
  };
  svg.setAttribute("viewBox", Object.values(area).join(" "));
  const frame = { ...area, rx: 8, fill: `url(#${GRID_ID})`, stroke: GRID_COLOR, "stroke-opacity": ".5" };
  svg.prepend(gridPattern(doc), createSvgElement(doc, "rect", frame));
}

function toFigure(source) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  if (doc.querySelector("parsererror") || svg.localName !== "svg") return null;
  svg.style.color = INK;
  addGrid(doc, svg);
  return new XMLSerializer().serializeToString(doc);
}

function targetFolder(file) {
  if (file.name.endsWith(FIGURE_SUFFIX)) return FIGURE_FOLDER;
  if (file.extension === "svg") return SVG_FOLDER;
  return IMAGE_EXTENSIONS.includes(file.extension) ? IMAGE_FOLDER : null;
}

class SnippetSuggest extends EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onTrigger(cursor, editor) {
    const match = editor.getLine(cursor.line).slice(0, cursor.ch).match(TRIGGER);
    if (!match) return null;
    const query = match[1];
    const start = { line: cursor.line, ch: cursor.ch - query.length - 1 };
    return { start, end: cursor, query };
  }

  getSuggestions({ query }) {
    const needle = query.toLowerCase();
    return this.plugin.snippets.filter((snippet) => snippet.trigger.startsWith(needle));
  }

  renderSuggestion(snippet, element) {
    element.createEl("strong", { text: `/${snippet.trigger}` });
    element.createEl("span", { text: `  ${snippet.label}` });
  }

  selectSuggestion(snippet) {
    const { editor, start, end } = this.context;
    const [before, after = ""] = snippet.body.split(CURSOR);
    const offset = editor.posToOffset(start) + before.length;
    editor.replaceRange(before + after, start, end);
    editor.setCursor(editor.offsetToPos(offset));
  }
}

module.exports = class SlashSnippets extends Plugin {
  async onload() {
    this.snippets = [];
    await this.loadSnippets();
    this.registerEditorSuggest(new SnippetSuggest(this));
    this.registerEvent(
      this.app.workspace.on("editor-paste", (event, editor, view) => this.onPaste(event, editor, view))
    );
    // Before the layout is ready, "create" fires once for every file in the vault.
    this.app.workspace.onLayoutReady(() => this.watchNewAttachments());
    this.addCommand({
      id: "reload",
      name: "Reload snippets",
      callback: () => this.loadSnippets(),
    });
  }

  async loadSnippets() {
    try {
      const path = `${this.manifest.dir}/snippets.json`;
      this.snippets = JSON.parse(await this.app.vault.adapter.read(path));
    } catch (error) {
      new Notice(`Slash Snippets: invalid snippets.json (${error.message})`);
    }
  }

  onPaste(event, editor, view) {
    if (event.defaultPrevented) return;
    const source = extractSvg(event.clipboardData?.getData("text/plain") ?? "");
    const figure = source && toFigure(source);
    if (!figure) return;
    event.preventDefault();
    this.saveFigure(figure, editor, view.file?.path ?? "");
  }

  async saveFigure(figure, editor, notePath) {
    try {
      await this.ensureFolder(FIGURE_FOLDER);
      const name = `figure-${window.moment().format("YYYYMMDDHHmmssSSS")}${FIGURE_SUFFIX}`;
      const file = await this.app.vault.create(`${FIGURE_FOLDER}/${name}`, figure);
      editor.replaceSelection(`!${this.app.fileManager.generateMarkdownLink(file, notePath)}\n`);
    } catch (error) {
      new Notice(`Slash Snippets: could not save the SVG (${error.message})`);
    }
  }

  watchNewAttachments() {
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        window.setTimeout(() => this.sortAttachment(file), LINK_INSERT_DELAY_MS);
      })
    );
  }

  async sortAttachment(file) {
    if (!file.extension || !UNSORTED_FOLDERS.includes(file.parent?.path)) return;
    const folder = targetFolder(file);
    if (!folder || folder === file.parent.path) return;
    try {
      await this.ensureFolder(folder);
      await this.app.fileManager.renameFile(file, `${folder}/${file.name}`);
    } catch (error) {
      new Notice(`Slash Snippets: could not move ${file.name} (${error.message})`);
    }
  }

  async ensureFolder(path) {
    if (!this.app.vault.getAbstractFileByPath(path)) await this.app.vault.createFolder(path);
  }
};
