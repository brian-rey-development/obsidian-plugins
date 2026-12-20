const { FIXED_LIMIT } = require("./constants");

function openEntry(attempt, previous) {
  const now = Date.now();
  return {
    path: attempt.path,
    title: attempt.title,
    given: attempt.given,
    expected: attempt.expected,
    tries: (previous?.tries ?? 0) + 1,
    first: previous?.first ?? now,
    last: now,
  };
}

function withFixed(fixed, key, previous) {
  const rest = fixed.filter((entry) => entry.key !== key);
  return [{ ...previous, key, fixedAt: Date.now() }, ...rest].slice(0, FIXED_LIMIT);
}

module.exports = { openEntry, withFixed };
