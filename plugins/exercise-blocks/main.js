const { Plugin, MarkdownRenderChild, MarkdownRenderer, Notice, parseYaml } = require("obsidian");

const BLOCK_LANGUAGE = "exercise";
const ATTEMPT_EVENT = "study:attempt";
const TYPE_ICONS = { choice: "C", numeric: "N", text: "T", formula: "ƒ" };
const DEFAULT_TOLERANCE = 1e-6;
const FORMULA_TOLERANCE = 1e-6;
const MIN_COMPARABLE_POINTS = 4;
const SAMPLES = [0.37, 1.21, 2.9, 4.4, -0.83, 7.1, 0.05, 3.3];
const SAMPLE_STRIDE = 3;
const HASH_BASE = 36;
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

function normalizeMath(source) {
  const text = String(source)
    .replace(/[−–]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[²³]/g, (mark) => SUPERSCRIPTS[mark])
    .trim();
  const sides = text.split("=");
  return sides.length === 2 ? sides[1] : text;
}

function tokenize(source) {
  const tokens = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length) {
    const match = TOKEN.exec(source);
    if (!match) break;
    if (match[1] !== undefined) tokens.push({ type: "num", value: Number(match[1]) });
    else if (match[2] !== undefined) tokens.push({ type: "id", value: match[2] });
    else tokens.push({ type: "op", value: match[3] === "**" ? "^" : match[3] });
  }
  return tokens;
}

const combine = (op, left, right) => (vars) => OPERATORS[op](left(vars), right(vars));

function compile(source) {
  const parser = new Parser(tokenize(normalizeMath(source)));
  const run = parser.parse();
  return { run, free: [...parser.free] };
}

function evaluateNumber(source) {
  const plain = String(source).trim();
  const text = /^-?\d+,\d+$/.test(plain) ? plain.replace(",", ".") : plain;
  const { run, free } = compile(text);
  if (free.length) throw new Error("Unknown variable");
  return run({});
}

function sampleVars(names, index) {
  return Object.fromEntries(names.map((name, k) => [name, SAMPLES[(index + k * SAMPLE_STRIDE) % SAMPLES.length]]));
}

function closeEnough(a, b) {
  return Math.abs(a - b) <= FORMULA_TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b));
}

function sameFunction(givenSource, expectedSource) {
  const given = compile(givenSource);
  const expected = compile(expectedSource);
  const renameable = given.free.length === 1 && expected.free.length === 1;
  const names = expected.free;
  if (!renameable && given.free.some((name) => !expected.free.includes(name))) return false;
  let comparable = 0;
  for (let index = 0; index < SAMPLES.length; index += 1) {
    const vars = sampleVars(names, index);
    const mapped = renameable ? { [given.free[0]]: vars[expected.free[0]] } : vars;
    const a = given.run(mapped);
    const b = expected.run(vars);
    if (Number.isFinite(a) !== Number.isFinite(b)) return false;
    if (!Number.isFinite(a)) continue;
    if (!closeEnough(a, b)) return false;
    comparable += 1;
  }
  return comparable >= MIN_COMPARABLE_POINTS || expected.free.length === 0;
}

const normalizeText = (value) =>
  String(value).toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();

const answerText = (spec) => [].concat(spec.answer).join(ANSWER_SEPARATOR);

const titleOf = (spec) => spec.title ?? DEFAULT_TITLE;

const statusOf = (state) => {
  if (!state) return "new";
  return state.solved ? "solved" : "open";
};

function hash(text) {
  let value = 5381;
  for (const char of text) value = ((value << 5) + value + char.charCodeAt(0)) | 0;
  return Math.abs(value).toString(HASH_BASE);
}

function inferType(spec) {
  if (Array.isArray(spec.options)) return "choice";
  return typeof spec.answer === "number" ? "numeric" : "text";
}

function parseSpec(source) {
  let spec;
  try {
    spec = parseYaml(source);
  } catch (error) {
    return { error: `Invalid YAML (${error.message})` };
  }
  if (!spec || typeof spec !== "object") return { error: "The block is empty" };
  if (!spec.question) return { error: "Missing question" };
  if (spec.answer === undefined) return { error: "Missing answer" };
  const type = spec.type ?? inferType(spec);
  if (!TYPE_ICONS[type]) return { error: `Unknown type ${type}` };
  if (type === "choice" && !Array.isArray(spec.options)) return { error: "A choice needs options" };
  return { ...spec, type, id: String(spec.id ?? hash(`${spec.question}${spec.answer}`)) };
}

function grade(spec, given) {
  if (spec.type === "choice") return { correct: normalizeText(given) === normalizeText(spec.answer) };
  if (spec.type === "text") {
    const accepted = [].concat(spec.answer).map(normalizeText);
    return { correct: accepted.includes(normalizeText(given)) };
  }
  const withoutUnit = spec.unit ? given.replace(new RegExp(`\\s*${spec.unit}\\s*$`, "i"), "") : given;
  if (spec.type === "formula") return { correct: sameFunction(withoutUnit, String(spec.answer)) };
  const tolerance = Number(spec.tolerance ?? DEFAULT_TOLERANCE);
  return { correct: Math.abs(evaluateNumber(withoutUnit) - evaluateNumber(spec.answer)) <= tolerance };
}

function createEl(parent, tag, cls, text) {
  const el = parent.createEl(tag, { cls });
  if (text !== undefined) el.setText(text);
  return el;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
    this.free = new Set();
  }

  peek() {
    return this.tokens[this.pos];
  }

  next() {
    const token = this.tokens[this.pos];
    this.pos += 1;
    return token;
  }

  isOp(value) {
    const token = this.peek();
    return token?.type === "op" && token.value === value;
  }

  expect(value) {
    if (!this.isOp(value)) throw new Error(`Expected ${value}`);
    this.pos += 1;
  }

  parse() {
    const node = this.expression();
    if (this.peek()) throw new Error("Unexpected input");
    return node;
  }

  expression() {
    let left = this.term();
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.next().value;
      left = combine(op, left, this.term());
    }
    return left;
  }

  startsFactor() {
    const token = this.peek();
    return token && (token.type !== "op" || token.value === "(");
  }

  term() {
    let left = this.unary();
    for (;;) {
      if (this.isOp("*") || this.isOp("/")) left = combine(this.next().value, left, this.unary());
      else if (this.startsFactor()) left = combine("*", left, this.unary());
      else return left;
    }
  }

  unary() {
    if (this.isOp("-")) {
      this.pos += 1;
      const inner = this.unary();
      return (vars) => -inner(vars);
    }
    if (this.isOp("+")) this.pos += 1;
    return this.power();
  }

  power() {
    const base = this.primary();
    if (!this.isOp("^")) return base;
    this.pos += 1;
    return combine("^", base, this.unary());
  }

  call(fn) {
    this.expect("(");
    const args = [this.expression()];
    while (this.isOp(",")) {
      this.pos += 1;
      args.push(this.expression());
    }
    this.expect(")");
    return (vars) => fn(...args.map((arg) => arg(vars)));
  }

  primary() {
    const token = this.next();
    if (!token) throw new Error("Unexpected end");
    if (token.type === "num") return () => token.value;
    if (token.type === "id") return this.identifier(token.value);
    if (token.value !== "(") throw new Error(`Unexpected ${token.value}`);
    const inner = this.expression();
    this.expect(")");
    return inner;
  }

  identifier(name) {
    const lower = name.toLowerCase();
    if (FUNCTIONS[lower] && this.isOp("(")) return this.call(FUNCTIONS[lower]);
    if (name in CONSTANTS) return () => CONSTANTS[name];
    this.free.add(name);
    return (vars) => vars[name];
  }
}

class ExerciseCard extends MarkdownRenderChild {
  constructor(plugin, spec, el, sourcePath) {
    super(el);
    this.plugin = plugin;
    this.spec = spec;
    this.sourcePath = sourcePath;
    this.key = `${sourcePath}::${spec.id}`;
    this.selected = null;
  }

  onload() {
    const { spec } = this;
    this.containerEl.addClass("exb-card", `exb-${spec.type}`);
    this.renderHeader();
    const body = createEl(this.containerEl, "div", "exb-body");
    this.renderMarkdown(createEl(body, "div", "exb-question"), String(spec.question));
    this.renderInput(createEl(body, "div", "exb-input"));
    this.renderActions(createEl(body, "div", "exb-actions"));
    this.rows = createEl(body, "div", "exb-rows");
    this.feedback = createEl(body, "div", "exb-feedback");
    this.refreshRows();
  }

  renderMarkdown(el, text) {
    MarkdownRenderer.render(this.plugin.app, text, el, this.sourcePath, this);
  }

  renderHeader() {
    const { spec } = this;
    const head = createEl(this.containerEl, "div", "exb-head");
    createEl(head, "div", "exb-icon", TYPE_ICONS[spec.type]);
    const titles = createEl(head, "div", "exb-titles");
    createEl(titles, "div", "exb-title", titleOf(spec));
    createEl(titles, "div", "exb-sub", spec.unit ? `${spec.type} · ${spec.unit}` : spec.type);
  }

  renderInput(parent) {
    if (this.spec.type === "choice") return this.renderOptions(parent);
    this.field = parent.createEl("input", { type: "text", cls: "exb-field" });
    this.field.placeholder = this.spec.type === "formula" ? "Type an expression" : "Your answer";
    this.field.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) this.check();
    });
  }

  renderOptions(parent) {
    this.spec.options.forEach((option) => {
      const button = createEl(parent, "button", "exb-option", String(option));
      button.addEventListener("click", () => this.select(parent, button, String(option)));
    });
  }

  select(parent, button, value) {
    parent.querySelectorAll(".exb-option").forEach((el) => el.removeClass("is-selected"));
    button.addClass("is-selected");
    this.selected = value;
  }

  renderActions(parent) {
    const check = createEl(parent, "button", "exb-check mod-cta", "Check");
    check.addEventListener("click", () => this.check());
    if (this.spec.hint) {
      const hint = createEl(parent, "button", "exb-secondary", "Hint");
      hint.addEventListener("click", () => this.showHint());
    }
    const reveal = createEl(parent, "button", "exb-secondary", "Show answer");
    reveal.addEventListener("click", () => this.reveal());
  }

  givenAnswer() {
    return this.spec.type === "choice" ? this.selected : this.field.value.trim();
  }

  check() {
    const given = this.givenAnswer();
    if (!given) return void new Notice("Write or pick an answer first");
    let result;
    try {
      result = grade(this.spec, given);
    } catch {
      return this.showMessage("bad", "I could not read that expression.");
    }
    this.plugin.record(this.key, this.spec, this.sourcePath, given, result.correct);
    this.showResult(result.correct);
    this.refreshRows();
  }

  showResult(correct) {
    this.showMessage(correct ? "good" : "bad", correct ? "Correct" : "Not yet");
    if (correct) this.appendMarkdown(this.spec.explain);
  }

  showMessage(kind, text) {
    this.feedback.empty();
    createEl(this.feedback, "div", `exb-message is-${kind}`, text);
  }

  appendMarkdown(text) {
    if (text) this.renderMarkdown(createEl(this.feedback, "div", "exb-explain"), String(text));
  }

  showHint() {
    this.feedback.empty();
    this.appendMarkdown(this.spec.hint);
  }

  reveal() {
    this.showMessage("info", `Answer: ${answerText(this.spec)}`);
    this.appendMarkdown(this.spec.explain);
  }

  refreshRows() {
    const state = this.plugin.stateOf(this.key);
    this.rows.empty();
    this.addRow("status", statusOf(state));
    this.addRow("tries", String(state?.tries ?? 0));
  }

  addRow(name, value) {
    const row = createEl(this.rows, "div", "exb-row");
    createEl(row, "span", "exb-row-key", name);
    createEl(row, "span", "exb-row-value", value);
  }
}

module.exports = class ExerciseBlocks extends Plugin {
  async onload() {
    this.data = { attempts: {}, ...(await this.loadData()) };
    this.registerMarkdownCodeBlockProcessor(BLOCK_LANGUAGE, (source, el, ctx) => this.render(source, el, ctx));
  }

  render(source, el, ctx) {
    const spec = parseSpec(source);
    if (spec.error) {
      createEl(el, "div", "exb-card exb-error", `Exercise block error: ${spec.error}`);
      return;
    }
    ctx.addChild(new ExerciseCard(this, spec, el.createDiv(), ctx.sourcePath));
  }

  stateOf(key) {
    return this.data.attempts[key];
  }

  async record(key, spec, path, given, correct) {
    const previous = this.data.attempts[key];
    const tries = (previous?.tries ?? 0) + 1;
    const solved = correct || Boolean(previous?.solved);
    this.data.attempts[key] = { tries, solved, last: Date.now() };
    await this.saveData(this.data);
    const payload = { path, id: spec.id, title: titleOf(spec), given, expected: answerText(spec), correct, tries };
    this.app.workspace.trigger(ATTEMPT_EVENT, payload);
  }
};
