const { FUNCTIONS, CONSTANTS, OPERATORS, TOKEN, SUPERSCRIPTS } = require("./constants");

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

function compile(source) {
  const parser = new Parser(tokenize(normalizeMath(source)));
  const run = parser.parse();
  return { run, free: [...parser.free] };
}

module.exports = { compile };
