const {
  DEFAULT_TOLERANCE,
  FORMULA_TOLERANCE,
  MIN_COMPARABLE_POINTS,
  SAMPLES,
  SAMPLE_STRIDE,
} = require("./constants");
const { compile } = require("./parser");

const DECIMAL_COMMA = /^-?\d+,\d+$/;

function evaluateNumber(source) {
  const plain = String(source).trim();
  const text = DECIMAL_COMMA.test(plain) ? plain.replace(",", ".") : plain;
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

function samplePair(given, expected, renameable, index) {
  const vars = sampleVars(expected.free, index);
  const mapped = renameable ? { [given.free[0]]: vars[expected.free[0]] } : vars;
  return [given.run(mapped), expected.run(vars)];
}

function sameFunction(givenSource, expectedSource) {
  const given = compile(givenSource);
  const expected = compile(expectedSource);
  const renameable = given.free.length === 1 && expected.free.length === 1;
  if (!renameable && given.free.some((name) => !expected.free.includes(name))) return false;
  let comparable = 0;
  for (let index = 0; index < SAMPLES.length; index += 1) {
    const [a, b] = samplePair(given, expected, renameable, index);
    if (Number.isFinite(a) !== Number.isFinite(b)) return false;
    if (!Number.isFinite(a)) continue;
    if (!closeEnough(a, b)) return false;
    comparable += 1;
  }
  return comparable >= MIN_COMPARABLE_POINTS || expected.free.length === 0;
}

const normalizeText = (value) =>
  String(value).toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();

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

module.exports = { grade };
