const { Plugin } = require("obsidian");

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
const QUOTE_MARKERS = /^[ \t]*(>[ \t]*)+/;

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
  const masked = text
    .replace(/\r\n?/g, "\n")
    .replace(PROTECTED, (match) => `\u0000${kept.push(match) - 1}\u0000`);
  return convertDelimiters(masked).replace(PLACEHOLDER, (_, index) => kept[index]);
}

function transformPaste(text) {
  const fixed = fixLatex(text);
  if (!fixed.includes("\n") || fixed.includes("```")) return fixed;
  return reflow(fixed);
}

function isBlock(line) {
  return BLOCK_START.test(line);
}

function isStandalone(line) {
  return isBlock(line) || ALL_CAPS.test(line);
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
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/\s+$/, ""));
  const context = { hadBlankLine: false, lastLength: 0, wrapWidth: measureWrapWidth(lines) };
  const out = [];
  let inFence = false;
  for (const line of lines) {
    if (FENCE.test(line)) inFence = !inFence;
    if (inFence && FENCE.test(line) && context.hadBlankLine && out.length) out.push("");
    if (inFence || FENCE.test(line)) {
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

module.exports = class PasteReflow extends Plugin {
  replaying = false;
  hookedDocuments = new WeakSet();

  onload() {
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
    const transformed = transformPaste(text);
    if (transformed === text) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.replay(event.target, transformed);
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
