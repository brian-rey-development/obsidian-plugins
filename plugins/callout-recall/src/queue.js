const { DATE_LENGTH } = require("./constants");

const today = () => new Date().toISOString().slice(0, DATE_LENGTH);

function newToday(data) {
  const { date, count } = data.newToday;
  return date === today() ? count : 0;
}

function buildQueue(cards, data, path, now) {
  const { cards: states } = data;
  const scoped = path ? cards.filter((card) => card.path === path) : cards;
  const due = scoped.filter((card) => states[card.id]?.due <= now).sort((a, b) => states[a.id].due - states[b.id].due);
  const limit = path ? undefined : Math.max(0, data.newPerDay - newToday(data));
  return [...due, ...scoped.filter((card) => !states[card.id]).slice(0, limit)];
}

module.exports = { today, newToday, buildQueue };
