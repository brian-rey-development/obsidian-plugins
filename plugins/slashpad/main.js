const { Plugin, EditorSuggest, Notice } = require("obsidian");

const TRIGGER = /(?:^|\s)\/([\w-]*)$/;
const CURSOR = "{{cursor}}";

const FIGURE_SUFFIX = ".fig.svg";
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
const SVG_OPENING = /^(<\?xml[^>]*>\s*)?<svg[\s>]/i;
const SVG_CLOSING = /<\/svg>$/i;
const SVG_ELEMENT = /<svg[\s>][\s\S]*?<\/svg>/gi;
const SVG_DATA_MARK = "data:image/svg+xml";
// Lazy on purpose: the data can hold unescaped ")" so only a ")" before whitespace or the end closes the image.
const MARKDOWN_SVG_IMAGE = /!\[([^\]]*)\]\(<?(data:image\/svg\+xml[^\s>]*?)>?\)(?=\s|$)/g;
const BARE_SVG_URI = /(?<![\w(<"'=])data:image\/svg\+xml[^\s"'<>]*/g;
const HTML_SVG_IMAGE = /<img\s[^>]*?src=(["'])(data:image\/svg\+xml[^"']*)\1[^>]*>/gi;
const CODE_FENCE = /^[ \t]*(```|~~~)[\s\S]*?(?:^[ \t]*\1[^\n]*$|(?![\s\S]))/gm;
const MARKDOWN_ESCAPE = /\\([!-/:-@[-`{-~])/g;
const CONVERT_DELAY_MS = 400;

const COLOR_PROPERTIES = ["fill", "stroke", "stop-color", "flood-color", "color"];
const COLOR_DECLARATION = new RegExp(`(^|[;{\\s])(${COLOR_PROPERTIES.join("|")})\\s*:\\s*([^;}]+)`, "g");
const NEUTRAL_SPREAD = 0.12;
const LIGHT_LUMINANCE = 0.7;
const MIN_EMBED_WIDTH = 360;
const MAX_EMBED_WIDTH = 700;
const EMBED_SCALE = 1.5;
const NAME_LENGTH = 40;
const NAMED_COLORS = { white: [255, 255, 255], black: [0, 0, 0] };
const LUMA_WEIGHTS = [0.2126, 0.7152, 0.0722];
const CHANNEL_MAX = 255;
const GRID_LINE_OPACITY = ".22";
const FRAME_OPACITY = ".5";
const FRAME_RADIUS = 8;
const BACKDROP_TOLERANCE = 0.02;
const BACKDROP_ORIGIN_MAX = 1;
const NON_CONTENT_TAGS = ["defs", "style", "title", "desc"];
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HASH_LENGTH = 8;
const UNSAFE_ELEMENTS = "script, foreignObject";
const FONT_STACK = "system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif";

function decodeDataUri(uri) {
  const comma = uri.indexOf(",");
  const body = uri.slice(comma + 1).replace(MARKDOWN_ESCAPE, "$1");
  try {
    if (!/;base64/i.test(uri.slice(0, comma))) return decodeURIComponent(body);
    return new TextDecoder().decode(Uint8Array.from(atob(body), (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

function fencedRanges(text) {
  return [...text.matchAll(CODE_FENCE)].map((match) => [match.index, match.index + match[0].length]);
}

function findInlineSvgImages(text) {
  const fences = fencedRanges(text);
  const found = [];
  const taken = (index) => found.some(({ from, to }) => index >= from && index < to);
  const collect = (pattern, pick) => {
    for (const match of text.matchAll(pattern)) {
      const inFence = fences.some(([from, to]) => match.index >= from && match.index < to);
      if (!inFence && !taken(match.index)) found.push({ from: match.index, to: match.index + match[0].length, uri: pick(match) });
    }
  };
  collect(MARKDOWN_SVG_IMAGE, (match) => match[2]);
  collect(HTML_SVG_IMAGE, (match) => match[2]);
  collect(BARE_SVG_URI, (match) => match[0]);
  return found.sort((a, b) => a.from - b.from);
}

function applySwaps(text, swaps) {
  return swaps.reduceRight((out, { from, to, embed }) => out.slice(0, from) + embed + out.slice(to), text);
}

function extractSvg(text) {
  const trimmed = text.trim();
  return SVG_OPENING.test(trimmed) && SVG_CLOSING.test(trimmed) ? trimmed : null;
}

function svgFromHtml(html) {
  const elements = html.match(SVG_ELEMENT);
  if (!elements) return [];
  const rest = html.replace(SVG_ELEMENT, "").replace(/<[^>]*>/g, "").trim();
  return rest ? [] : elements;
}

function parseColor(value) {
  const text = value.trim().toLowerCase();
  if (NAMED_COLORS[text]) return NAMED_COLORS[text];
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join("") : hex[1];
    return [0, 2, 4].map((index) => parseInt(digits.slice(index, index + 2), 16));
  }
  const rgb = text.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
}

function luminance([red, green, blue]) {
  const [redWeight, greenWeight, blueWeight] = LUMA_WEIGHTS;
  return (redWeight * red + greenWeight * green + blueWeight * blue) / CHANNEL_MAX;
}

function isNeutral(color) {
  return (Math.max(...color) - Math.min(...color)) / CHANNEL_MAX < NEUTRAL_SPREAD;
}

function invertNeutral(value) {
  const color = parseColor(value);
  if (!color || !isNeutral(color)) return value;
  return `rgb(${color.map((channel) => CHANNEL_MAX - channel).join(",")})`;
}

function mapColors(svg, convert) {
  const rewrite = (text) =>
    text.replace(COLOR_DECLARATION, (_, lead, property, value) => `${lead}${property}:${convert(value.trim())}`);
  for (const element of [svg, ...svg.querySelectorAll("*")]) {
    for (const property of COLOR_PROPERTIES) {
      const value = element.getAttribute(property);
      if (value) element.setAttribute(property, convert(value));
    }
    const style = element.getAttribute("style");
    if (style) element.setAttribute("style", rewrite(style));
    if (element.localName === "style") element.textContent = rewrite(element.textContent);
  }
}

function isDarkAuthored(svg) {
  const color = parseColor(svg.style.color || svg.getAttribute("color") || "");
  return color !== null && luminance(color) > LIGHT_LUMINANCE;
}

function removeUnsafe(svg) {
  svg.querySelectorAll(UNSAFE_ELEMENTS).forEach((element) => element.remove());
  for (const element of [svg, ...svg.querySelectorAll("*")]) {
    for (const attribute of [...element.attributes]) {
      const script = attribute.value.trim().toLowerCase().startsWith("javascript:");
      if (/^on/i.test(attribute.name) || script) element.removeAttribute(attribute.name);
    }
  }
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
  const lines = { d: `M${GRID_SIZE} 0 H0 V${GRID_SIZE}`, fill: "none", stroke: GRID_COLOR, "stroke-opacity": GRID_LINE_OPACITY };
  pattern.appendChild(createSvgElement(doc, "path", lines));
  return pattern;
}

function readViewBox(svg) {
  const parsed = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
  if (parsed.length === 4 && !parsed.some(Number.isNaN)) return parsed;
  const [width, height] = ["width", "height"].map((name) => Number.parseFloat(svg.getAttribute(name)));
  const absolute = (name) => /^[\d.]+(px)?$/.test(svg.getAttribute(name) || "");
  return absolute("width") && absolute("height") ? [0, 0, width, height] : null;
}

function addGrid(doc, svg, box) {
  const [x, y, width, height] = box;
  const area = {
    x: x - GRID_SIZE,
    y: y - GRID_SIZE,
    width: width + GRID_SIZE * 2,
    height: height + GRID_SIZE * 2,
  };
  svg.setAttribute("viewBox", Object.values(area).join(" "));
  svg.setAttribute("width", area.width);
  svg.setAttribute("height", area.height);
  const frame = { ...area, rx: FRAME_RADIUS, fill: `url(#${GRID_ID})`, stroke: GRID_COLOR, "stroke-opacity": FRAME_OPACITY };
  svg.prepend(gridPattern(doc), createSvgElement(doc, "rect", frame));
  return area.width;
}

function removeBackdrop(svg, box) {
  const [, , width, height] = box;
  const first = [...svg.children].find((child) => !NON_CONTENT_TAGS.includes(child.localName));
  if (first?.localName !== "rect") return;
  const covers = (name, total) => {
    const value = first.getAttribute(name);
    return value === null || Math.abs(Number.parseFloat(value) - total) <= total * BACKDROP_TOLERANCE || /^100%$/.test(value);
  };
  const color = parseColor(first.getAttribute("fill") ?? "");
  const plain = color !== null && isNeutral(color);
  const origin = ["x", "y"].every((name) => Number.parseFloat(first.getAttribute(name) ?? "0") <= BACKDROP_ORIGIN_MAX);
  if (plain && origin && covers("width", width) && covers("height", height)) first.remove();
}

function slugify(text) {
  const plain = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return plain.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, NAME_LENGTH).replace(/-+$/, "");
}

function hashText(text) {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME) >>> 0;
  }
  return hash.toString(16).padStart(HASH_LENGTH, "0");
}

function toFigure(source) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  if (doc.querySelector("parsererror") || svg.localName !== "svg") return null;
  const box = readViewBox(svg);
  if (!box) return null;
  removeUnsafe(svg);
  removeBackdrop(svg, box);
  if (isDarkAuthored(svg)) mapColors(svg, invertNeutral);
  const title = slugify(svg.querySelector("text")?.textContent ?? "");
  svg.setAttribute("xmlns", SVG_NS);
  if (!svg.getAttribute("font-family") && !svg.style.fontFamily) svg.setAttribute("font-family", FONT_STACK);
  svg.style.color = INK;
  const width = addGrid(doc, svg, box);
  const embedWidth = Math.min(MAX_EMBED_WIDTH, Math.max(MIN_EMBED_WIDTH, Math.round(width * EMBED_SCALE)));
  return { markup: new XMLSerializer().serializeToString(doc), title, embedWidth };
}

function notifyConverted(count) {
  new Notice(`Slashpad: converted ${count} inline SVG${count === 1 ? "" : "s"}`);
}

function targetFolder(file) {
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
    this.registerEvent(this.app.workspace.on("editor-change", (editor, info) => this.scheduleConversion(editor, info)));
    // Before the layout is ready, "create" fires once for every file in the vault.
    this.app.workspace.onLayoutReady(() => this.watchNewAttachments());
    this.registerCommands();
  }

  registerCommands() {
    this.addCommand({
      id: "reload",
      name: "Reload snippets",
      callback: () => this.loadSnippets(),
    });
    this.addCommand({
      id: "convert-svgs",
      name: "Convert inline SVG images in this note to figures",
      editorCallback: async (editor, view) => {
        const count = await this.convertEditor(editor, view.file?.path ?? "");
        notifyConverted(count);
      },
    });
    this.addCommand({
      id: "convert-svgs-vault",
      name: "Convert inline SVG images in all notes to figures",
      callback: () => this.convertVault(),
    });
  }

  async loadSnippets() {
    try {
      const path = `${this.manifest.dir}/snippets.json`;
      this.snippets = JSON.parse(await this.app.vault.adapter.read(path));
    } catch (error) {
      new Notice(`Slashpad: invalid snippets.json (${error.message})`);
    }
  }

  onPaste(event, editor, view) {
    if (event.defaultPrevented) return;
    const data = event.clipboardData;
    const text = data?.getData("text/plain") ?? "";
    const notePath = view.file?.path ?? "";
    if (findInlineSvgImages(text).length) {
      event.preventDefault();
      return this.pasteConverted(text, editor, notePath);
    }
    const plain = extractSvg(text);
    const sources = plain ? [plain] : svgFromHtml(data?.getData("text/html") ?? "");
    if (!sources.length) return;
    event.preventDefault();
    this.pasteFigures(sources, editor, notePath);
  }

  async pasteConverted(text, editor, notePath) {
    const swaps = await this.planSwaps(text, notePath);
    editor.replaceSelection(applySwaps(text, swaps));
  }

  async pasteFigures(sources, editor, notePath) {
    const embeds = [];
    for (const source of sources) {
      const embed = await this.embedFor(source, notePath);
      if (embed) embeds.push(embed);
    }
    if (embeds.length) editor.replaceSelection(`${embeds.join("\n")}\n`);
  }

  async embedFor(source, notePath) {
    const figure = toFigure(source);
    if (!figure) return null;
    try {
      const file = await this.saveFigure(figure, source);
      const link = this.app.fileManager.generateMarkdownLink(file, notePath, undefined, String(figure.embedWidth));
      return `!${link}`;
    } catch (error) {
      new Notice(`Slashpad: could not save the SVG (${error.message})`);
      return null;
    }
  }

  async saveFigure({ markup, title }, source) {
    await this.ensureFolder(SVG_FOLDER);
    const path = `${SVG_FOLDER}/${title || "figure"}-${hashText(source)}${FIGURE_SUFFIX}`;
    const existing = this.app.vault.getAbstractFileByPath(path);
    return existing ?? (await this.app.vault.create(path, markup));
  }

  scheduleConversion(editor, info) {
    window.clearTimeout(this.conversionTimer);
    this.conversionTimer = window.setTimeout(() => {
      if (editor.getValue().includes(SVG_DATA_MARK)) this.convertEditor(editor, info.file?.path ?? "");
    }, CONVERT_DELAY_MS);
  }

  async convertEditor(editor, notePath) {
    const text = editor.getValue();
    const swaps = await this.planSwaps(text, notePath);
    for (const { from, to, embed } of swaps.reverse()) {
      const start = editor.offsetToPos(from);
      const end = editor.offsetToPos(to);
      if (editor.getRange(start, end) === text.slice(from, to)) editor.replaceRange(embed, start, end);
    }
    return swaps.length;
  }

  async planSwaps(text, notePath) {
    const swaps = [];
    for (const { from, to, uri } of findInlineSvgImages(text)) {
      const source = decodeDataUri(uri);
      const embed = source && (await this.embedFor(source, notePath));
      if (embed) swaps.push({ from, to, embed });
    }
    return swaps;
  }

  async convertFile(file) {
    const text = await this.app.vault.read(file);
    if (!text.includes(SVG_DATA_MARK)) return 0;
    const swaps = await this.planSwaps(text, file.path);
    if (!swaps.length) return 0;
    await this.app.vault.process(file, (current) => {
      if (current !== text) return current;
      return applySwaps(text, swaps);
    });
    return swaps.length;
  }

  async convertVault() {
    let converted = 0;
    for (const file of this.app.vault.getMarkdownFiles()) converted += await this.convertFile(file);
    notifyConverted(converted);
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
      new Notice(`Slashpad: could not move ${file.name} (${error.message})`);
    }
  }

  async ensureFolder(path) {
    if (!this.app.vault.getAbstractFileByPath(path)) await this.app.vault.createFolder(path);
  }
};

module.exports.internals = { findInlineSvgImages, decodeDataUri, toFigure, extractSvg, svgFromHtml };
