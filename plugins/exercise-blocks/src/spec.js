const { TYPE_ICONS, HASH_BASE, HASH_SEED, DEFAULT_TITLE, ANSWER_SEPARATOR } = require("./constants");

const answerText = (spec) => [].concat(spec.answer).join(ANSWER_SEPARATOR);

const titleOf = (spec) => spec.title ?? DEFAULT_TITLE;

const statusOf = (state) => {
  if (!state) return "new";
  return state.solved ? "solved" : "open";
};

function hash(text) {
  let value = HASH_SEED;
  for (const char of text) value = ((value << 5) + value + char.charCodeAt(0)) | 0;
  return Math.abs(value).toString(HASH_BASE);
}

function inferType(spec) {
  if (Array.isArray(spec.options)) return "choice";
  return typeof spec.answer === "number" ? "numeric" : "text";
}

function validateSpec(spec) {
  if (!spec || typeof spec !== "object") return { error: "The block is empty" };
  if (!spec.question) return { error: "Missing question" };
  if (spec.answer === undefined) return { error: "Missing answer" };
  const type = spec.type ?? inferType(spec);
  if (!TYPE_ICONS[type]) return { error: `Unknown type ${type}` };
  if (type === "choice" && !Array.isArray(spec.options)) return { error: "A choice needs options" };
  return { ...spec, type, id: String(spec.id ?? hash(`${spec.question}${spec.answer}`)) };
}

function parseSpec(source, parseYaml) {
  let spec;
  try {
    spec = parseYaml(source);
  } catch (error) {
    return { error: `Invalid YAML (${error.message})` };
  }
  return validateSpec(spec);
}

module.exports = { parseSpec, answerText, titleOf, statusOf };
