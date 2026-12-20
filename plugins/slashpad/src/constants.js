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
const BACKDROP_TOLERANCE = 0.02;
const BACKDROP_ORIGIN_MAX = 1;
const NON_CONTENT_TAGS = ["defs", "style", "title", "desc"];
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HASH_LENGTH = 8;
const UNSAFE_ELEMENTS = "script, foreignObject";
const FONT_STACK = "system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif";

module.exports = {
  TRIGGER,
  CURSOR,
  FIGURE_SUFFIX,
  SVG_FOLDER,
  IMAGE_FOLDER,
  UNSORTED_FOLDERS,
  IMAGE_EXTENSIONS,
  LINK_INSERT_DELAY_MS,
  SVG_NS,
  INK,
  SVG_OPENING,
  SVG_CLOSING,
  SVG_ELEMENT,
  SVG_DATA_MARK,
  MARKDOWN_SVG_IMAGE,
  BARE_SVG_URI,
  HTML_SVG_IMAGE,
  CODE_FENCE,
  MARKDOWN_ESCAPE,
  CONVERT_DELAY_MS,
  COLOR_PROPERTIES,
  COLOR_DECLARATION,
  NEUTRAL_SPREAD,
  LIGHT_LUMINANCE,
  MIN_EMBED_WIDTH,
  MAX_EMBED_WIDTH,
  EMBED_SCALE,
  NAME_LENGTH,
  NAMED_COLORS,
  LUMA_WEIGHTS,
  CHANNEL_MAX,
  BACKDROP_TOLERANCE,
  BACKDROP_ORIGIN_MAX,
  NON_CONTENT_TAGS,
  FNV_OFFSET,
  FNV_PRIME,
  HASH_LENGTH,
  UNSAFE_ELEMENTS,
  FONT_STACK,
};
