const BLOCK_LANGUAGE = "exercise";
const ATTEMPT_EVENT = "study:attempt";
const TYPE_ICONS = { choice: "C", numeric: "N", text: "T", formula: "ƒ" };
const DEFAULT_TOLERANCE = 1e-6;
const FORMULA_TOLERANCE = 1e-6;
const MIN_COMPARABLE_POINTS = 4;
const SAMPLES = [0.37, 1.21, 2.9, 4.4, -0.83, 7.1, 0.05, 3.3];
const SAMPLE_STRIDE = 3;
const HASH_BASE = 36;
const HASH_SEED = 5381;
const DEFAULT_TITLE = "Exercise";
const ANSWER_SEPARATOR = " or ";

const FUNCTIONS = {
  max: Math.max, min: Math.min, abs: Math.abs, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos,
  tan: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log10, floor: Math.floor, ceil: Math.ceil, round: Math.round,
};
const CONSTANTS = { pi: Math.PI, e: Math.E };
const OPERATORS = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "^": Math.pow };
const TOKEN = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_Ͱ-Ͽ][A-Za-z_0-9Ͱ-Ͽ]*)|(\*\*|[^\s]))/y;
const SUPERSCRIPTS = { "²": "^2", "³": "^3" };

module.exports = {
  BLOCK_LANGUAGE,
  ATTEMPT_EVENT,
  TYPE_ICONS,
  DEFAULT_TOLERANCE,
  FORMULA_TOLERANCE,
  MIN_COMPARABLE_POINTS,
  SAMPLES,
  SAMPLE_STRIDE,
  HASH_BASE,
  HASH_SEED,
  DEFAULT_TITLE,
  ANSWER_SEPARATOR,
  FUNCTIONS,
  CONSTANTS,
  OPERATORS,
  TOKEN,
  SUPERSCRIPTS,
};
