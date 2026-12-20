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
const DEFAULT_SETTINGS = { preview: DEFAULT_PREVIEW };

module.exports = {
  SENTENCE_END,
  BLOCK_START,
  FENCE,
  HYPHEN_BREAK,
  LOWER_START,
  UPPER_START,
  ALL_CAPS,
  FIGURE_CODE,
  EDITING_SELECTOR,
  TEXT_INPUT_SELECTOR,
  CODE_VIEW_SELECTOR,
  CARD_IFRAME_SELECTOR,
  IFRAME_SCAN_MS,
  SVG_MARKUP,
  PREVIEW_OFF,
  PREVIEW_ALWAYS,
  PREVIEW_MODES,
  LARGE_CHANGE_LINES,
  PREVIEW_CHARS,
  MAX_WRAPPED_LINE,
  MIN_WRAPPED_LINES,
  WRAP_RATIO,
  WRAP_SLACK,
  PROTECTED,
  PLACEHOLDER,
  DISPLAY_BLOCK,
  DISPLAY_INLINE,
  BARE_BLOCK,
  INLINE_MATH,
  LOOKS_LIKE_MATH,
  LOOKS_LIKE_BARE_MATH,
  MERMAID_DIRECTIVE,
  MERMAID_FLOW,
  MERMAID_TYPED,
  MERMAID_BARE,
  FENCE_LINE,
  QUOTE_MARKERS,
  LINE_BREAKS,
  TRAILING_SPACE,
  PLACEHOLDER_MARK,
  DEFAULT_SETTINGS,
};
