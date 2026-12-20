const { Modal, Plugin, PluginSettingTab, Setting } = require("obsidian");

const SENTENCE_END = /[.!?…]["'”’)\]]*$/;
const BLOCK_START = /^(\s{2,}|\t|#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||```|\$\$|%%|!?\[\[|---+\s*$)/;
const FENCE = /^\s*(```|\$\$$)/;
const HYPHEN_BREAK = /[a-z]-$/i;
const LOWER_START = /^[a-z]/;
const UPPER_START = /^[A-Z]/;
const ALL_CAPS = /^[^a-z]*[A-Z]{2}[^a-z]*$/;
const FIGURE_CODE = /^[A-Z]{2,}\d+\s+[a-z]?\d+(\.\d+)*(\/\d+(\.\d+)*)*$/;
const EDITING_SELECTOR = ".cm-editor, .canvas-wrapper";
const TEXT_INPUT_SELECTOR = "input, textarea";
const CODE_VIEW_SELECTOR = ".plain-code-view";
const CARD_IFRAME_SELECTOR = "iframe.embed-iframe";
const IFRAME_SCAN_MS = 250;
const SVG_MARKUP = /data:image\/svg\+xml|<svg[\s>]/i;
const PREVIEW_OFF = "off";
const PREVIEW_LARGE = "large";
const PREVIEW_ALWAYS = "always";
const PREVIEW_MODES = {
  [PREVIEW_OFF]: "Never",
  [PREVIEW_LARGE]: "When it joins 3 or more lines",
  [PREVIEW_ALWAYS]: "Always",
};
const DEFAULT_PREVIEW = PREVIEW_LARGE;
const LARGE_CHANGE_LINES = 3;
const PREVIEW_CHARS = 2500;
const MAX_WRAPPED_LINE = 120;
const MIN_WRAPPED_LINES = 3;
const WRAP_RATIO = 0.85;
const WRAP_SLACK = 1.1;
const PROTECTED = /^[ \t>]*```[\s\S]*?(?:```|(?![\s\S]))|^[ \t>]*~~~[\s\S]*?(?:~~~|(?![\s\S]))|`[^`\n]+`|\$\$[\s\S]*?\$\$|\]\(data:\S*|(?<!\\)\]\([^)\n]*\)/gm;
const PLACEHOLDER = /\u0000(\d+)\u0000/g;
const DISPLAY_BODY = String.raw`\\\[((?:(?!(?<!\\)\\\[|\n[ \t>]*\n)[\s\S])+?)(?<!\\)\\\](?!\()`;
const DISPLAY_BLOCK = new RegExp(String.raw`^([ \t>]*)${DISPLAY_BODY}[ \t]*$`, "gm");
const DISPLAY_INLINE = new RegExp(String.raw`(?<!\\)${DISPLAY_BODY}`, "g");
const BARE_BLOCK = /^([ \t>]*)\[[ \t]*\n((?:(?![ \t>]*[\[\]][ \t]*$)[^\n]*\n)+?)[ \t>]*\][ \t]*$/gm;
const INLINE_MATH = /(?<!\\)\\\(((?:(?!\\\()[^\n])+?)(?<!\\)\\\)/g;
const LOOKS_LIKE_MATH = /^\s[\s\S]*\s$|\\[a-zA-Z]+|[\^_=+<>]|^[a-zA-Z]$/;
const LOOKS_LIKE_BARE_MATH = /^(?![\s\S]*")[\s\S]*(\\[a-zA-Z]+|\^|=|_\{)/;
const MERMAID_DIRECTIVE = /^%%.*$/;
const MERMAID_FLOW = /^(graph|flowchart)\s+(TB|TD|BT|RL|LR)\b/;
const MERMAID_TYPED = /^(sequenceDiagram|classDiagram|stateDiagram|erDiagram|requirementDiagram|gitGraph|quadrantChart|xychart-beta|sankey-beta|block-beta)\b/;
const MERMAID_BARE = /^(gantt|journey|mindmap|timeline|pie(\s+showData)?|pie\s+title\b.*)$/;
const FENCE_LINE = /^\s*(```|~~~)/;
const QUOTE_MARKERS = /^[ \t]*(>[ \t]*)+/;
const LINE_BREAKS = /\r\n?/g;
const TRAILING_SPACE = /\s+$/;
const PLACEHOLDER_MARK = "\u0000";

const normalizeNewlines = (text) => text.replace(LINE_BREAKS, "\n");

function mathLines(prefix, body) {
  const quoted = prefix.includes(">");
  return body
    .split("\n")
    .map((line) => (quoted ? line.replace(QUOTE_MARKERS, "") : line).trim())
    .filter(Boolean);
}

function toMathBlock(prefix, body) {
  return ["$$", ...mathLines(prefix, body), "$$"].map((line) => prefix + line).join("\n");
}

function convertDelimiters(text) {
  return text
    .replace(DISPLAY_BLOCK, (match, prefix, body) =>
      LOOKS_LIKE_MATH.test(body) ? toMathBlock(prefix, body) : match
    )
    .replace(BARE_BLOCK, (match, prefix, body) =>
      LOOKS_LIKE_BARE_MATH.test(body) ? toMathBlock(prefix, body) : match
    )
    .replace(DISPLAY_INLINE, (match, body) =>
      LOOKS_LIKE_MATH.test(body) ? `$$${mathLines("", body).join(" ")}$$` : match
    )
    .replace(INLINE_MATH, (_, body) => `$${body.trim()}$`);
}

function fixLatex(text) {
  const kept = [];
  const masked = normalizeNewlines(text)
    .replace(PROTECTED, (match) => `${PLACEHOLDER_MARK}${kept.push(match) - 1}${PLACEHOLDER_MARK}`);
  return convertDelimiters(masked).replace(PLACEHOLDER, (_, index) => kept[index]);
}

function isMermaid(text) {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const first = lines.find((line) => !MERMAID_DIRECTIVE.test(line));
  if (lines.length < 2 || !first || FENCE_LINE.test(lines[0])) return false;
  return MERMAID_FLOW.test(first) || MERMAID_TYPED.test(first) || MERMAID_BARE.test(first);
}

function fenceMermaid(text) {
  return `\`\`\`mermaid\n${normalizeNewlines(text).trim()}\n\`\`\`\n`;
}

function insideFence(editor) {
  if (!editor) return false;
  const { line } = editor.getCursor();
  let open = false;
  for (let index = 0; index < line; index++) {
    if (FENCE_LINE.test(editor.getLine(index))) open = !open;
  }
  return open;
}

function isStandalone(line) {
  return BLOCK_START.test(line) || ALL_CAPS.test(line);
}

function measureWrapWidth(lines) {
  const lengths = lines
    .map((line) => line.trim())
    .filter((line) => line && !isStandalone(line) && !SENTENCE_END.test(line))
    .filter((line) => line.length <= MAX_WRAPPED_LINE)
    .map((line) => line.length);
  return lengths.length >= MIN_WRAPPED_LINES ? Math.max(...lengths) : 0;
}

function looksWrapped(length, wrapWidth) {
  return wrapWidth > 0 && length >= WRAP_RATIO * wrapWidth && length <= WRAP_SLACK * wrapWidth;
}

function canJoin(previous, line, context) {
  if (previous === "" || isStandalone(previous) || isStandalone(line)) return false;
  const wrapped = looksWrapped(context.lastLength, context.wrapWidth);
  if (SENTENCE_END.test(previous)) return wrapped;
  return !context.hadBlankLine || !UPPER_START.test(line) || wrapped;
}

function joinLines(previous, next) {
  if (HYPHEN_BREAK.test(previous) && LOWER_START.test(next)) {
    return previous.slice(0, -1) + next;
  }
  return `${previous} ${next}`;
}

function append(out, line, context) {
  const previous = out.length ? out[out.length - 1] : "";
  if (canJoin(previous, line, context)) {
    out[out.length - 1] = joinLines(previous, line.trim());
    return;
  }
  if (context.hadBlankLine && out.length) out.push("");
  out.push(line);
}

function reflow(text) {
  const lines = normalizeNewlines(text).split("\n").map((line) => line.replace(TRAILING_SPACE, ""));
  const context = { hadBlankLine: false, lastLength: 0, wrapWidth: measureWrapWidth(lines) };
  const out = [];
  let inFence = false;
  for (const line of lines) {
    const isFenceLine = FENCE.test(line);
    if (isFenceLine) inFence = !inFence;
    if (inFence && isFenceLine && context.hadBlankLine && out.length) out.push("");
    if (inFence || isFenceLine) {
      out.push(line);
      Object.assign(context, { hadBlankLine: false, lastLength: 0 });
    } else if (line.trim() === "" || FIGURE_CODE.test(line.trim())) {
      context.hadBlankLine = true;
    } else {
      append(out, line, context);
      Object.assign(context, { hadBlankLine: false, lastLength: line.trim().length });
    }
  }
  return out.join("\n");
}

function transformPaste(text) {
  const fixed = fixLatex(text);
  if (!fixed.includes("\n") || fixed.includes("```")) return fixed;
  return reflow(fixed);
}

class PreviewModal extends Modal {
  constructor(app, original, transformed, onChoose) {
    super(app);
    this.original = original;
    this.transformed = transformed;
    this.onChoose = onChoose;
    this.chosen = null;
    this.scope.register([], "Enter", () => this.choose(this.transformed));
  }

  onOpen() {
    this.modalEl.addClass("paste-reflow-modal");
    this.titleEl.setText("Paste preview");
    const columns = this.contentEl.createDiv({ cls: "paste-reflow-columns" });
    this.column(columns, "Original", this.original);
    this.column(columns, "Reflowed", this.transformed);
    const buttons = this.contentEl.createDiv({ cls: "paste-reflow-buttons" });
    this.button(buttons, "Paste reflowed", this.transformed, "mod-cta");
    this.button(buttons, "Paste original", this.original);
    this.button(buttons, "Cancel", null);
  }

  column(parent, label, text) {
    const box = parent.createDiv({ cls: "paste-reflow-column" });
    box.createDiv({ cls: "paste-reflow-label", text: `${label} (${text.split("\n").length} lines)` });
    const shown = text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS)}\n...` : text;
    box.createEl("pre", { cls: "paste-reflow-text", text: shown });
  }

  button(parent, label, text, cls) {
    const button = parent.createEl("button", { text: label, cls });
    button.addEventListener("click", () => this.choose(text));
  }

  choose(text) {
    this.chosen = text;
    this.close();
  }

  onClose() {
    this.contentEl.empty();
    this.onChoose(this.chosen);
  }
}

class PasteReflowSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Preview before pasting")
      .setDesc("Shows the original and the reflowed text side by side, so a wrong guess never costs you text.")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(PREVIEW_MODES)
          .setValue(this.plugin.settings.preview)
          .onChange(async (value) => {
            this.plugin.settings.preview = value;
            await this.plugin.saveData(this.plugin.settings);
          })
      );
  }
}

module.exports = class PasteReflow extends Plugin {
  replaying = false;
  hookedDocuments = new WeakSet();

  async onload() {
    this.settings = { preview: DEFAULT_PREVIEW, ...(await this.loadData()) };
    this.addSettingTab(new PasteReflowSettings(this.app, this));
    this.hookDocument(document);
    this.registerInterval(window.setInterval(() => this.hookCardIframes(), IFRAME_SCAN_MS));
    this.addCommand({
      id: "reflow-selection",
      name: "Reflow selection into paragraphs",
      editorCallback: (editor) => this.reflowSelection(editor),
    });
    this.addCommand({
      id: "fix-latex",
      name: "Fix LaTeX in selection or whole note",
      editorCallback: (editor) => this.fixEditorLatex(editor),
    });
  }

  hookDocument(doc) {
    if (this.hookedDocuments.has(doc)) return;
    this.hookedDocuments.add(doc);
    const listener = (event) => this.handlePaste(event);
    doc.addEventListener("paste", listener, true);
    this.register(() => doc.removeEventListener("paste", listener, true));
  }

  hookCardIframes() {
    for (const frame of document.querySelectorAll(CARD_IFRAME_SELECTOR)) {
      if (frame.contentDocument) this.hookDocument(frame.contentDocument);
    }
  }

  shouldHandle(event) {
    const target = event.target;
    if (this.replaying || typeof target?.closest !== "function") return false;
    if (target.closest(TEXT_INPUT_SELECTOR) || target.closest(CODE_VIEW_SELECTOR)) return false;
    return target.closest(EDITING_SELECTOR) !== null;
  }

  handlePaste(event) {
    if (!this.shouldHandle(event)) return;
    const text = event.clipboardData?.getData("text/plain") ?? "";
    const html = event.clipboardData?.getData("text/html") ?? "";
    if (SVG_MARKUP.test(text) || SVG_MARKUP.test(html)) return;
    const transformed = this.transform(text);
    if (transformed === text) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = event.target;
    if (!this.wantsPreview(text, transformed)) return this.replay(target, transformed);
    new PreviewModal(this.app, text, transformed, (chosen) => this.finishPaste(target, chosen)).open();
  }

  transform(text) {
    const editor = this.app.workspace.activeEditor?.editor;
    if (isMermaid(text) && !insideFence(editor)) return fenceMermaid(text);
    return transformPaste(text);
  }

  wantsPreview(original, transformed) {
    if (this.settings.preview === PREVIEW_ALWAYS) return true;
    if (this.settings.preview === PREVIEW_OFF) return false;
    return original.split("\n").length - transformed.split("\n").length >= LARGE_CHANGE_LINES;
  }

  finishPaste(target, text) {
    if (text === null) return;
    target.focus();
    this.replay(target, text);
  }

  replay(target, text) {
    const win = target.ownerDocument.defaultView;
    const clipboardData = new win.DataTransfer();
    clipboardData.setData("text/plain", text);
    this.replaying = true;
    try {
      target.dispatchEvent(
        new win.ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
      );
    } finally {
      this.replaying = false;
    }
  }

  reflowSelection(editor) {
    const selection = editor.getSelection();
    if (!selection) return;
    editor.replaceSelection(reflow(selection));
  }

  fixEditorLatex(editor) {
    const selection = editor.getSelection();
    const text = selection || editor.getValue();
    const fixed = fixLatex(text);
    if (fixed === text) return;
    if (selection) editor.replaceSelection(fixed);
    else editor.setValue(fixed);
  }
};
