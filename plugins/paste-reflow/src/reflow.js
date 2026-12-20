const {
  SENTENCE_END,
  BLOCK_START,
  FENCE,
  HYPHEN_BREAK,
  LOWER_START,
  UPPER_START,
  ALL_CAPS,
  FIGURE_CODE,
  TRAILING_SPACE,
  MAX_WRAPPED_LINE,
  MIN_WRAPPED_LINES,
  WRAP_RATIO,
  WRAP_SLACK,
} = require("./constants");
const { normalizeNewlines } = require("./text");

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

function consumeLine(line, state) {
  const { out, context } = state;
  const isFenceLine = FENCE.test(line);
  if (isFenceLine) state.inFence = !state.inFence;
  if (state.inFence && isFenceLine && context.hadBlankLine && out.length) out.push("");
  if (state.inFence || isFenceLine) {
    out.push(line);
    Object.assign(context, { hadBlankLine: false, lastLength: 0 });
  } else if (line.trim() === "" || FIGURE_CODE.test(line.trim())) {
    context.hadBlankLine = true;
  } else {
    append(out, line, context);
    Object.assign(context, { hadBlankLine: false, lastLength: line.trim().length });
  }
}

function reflow(text) {
  const lines = normalizeNewlines(text).split("\n").map((line) => line.replace(TRAILING_SPACE, ""));
  const context = { hadBlankLine: false, lastLength: 0, wrapWidth: measureWrapWidth(lines) };
  const state = { out: [], context, inFence: false };
  for (const line of lines) consumeLine(line, state);
  return state.out.join("\n");
}

module.exports = { reflow };
