const {
  MINUTE_MS,
  DAY_MS,
  MINUTES_PER_HOUR,
  MINUTES_PER_DAY,
  DAYS_PER_MONTH,
  AGAIN_DELAY_MINUTES,
  GRADE_AGAIN,
  GRADE_HARD,
  GRADE_GOOD,
  GRADE_EASY,
  INITIAL_STABILITY,
  INITIAL_DIFFICULTY,
  DIFFICULTY_GRADE_STEP,
  DIFFICULTY_SHIFT,
  DIFFICULTY_REVERSION,
  RECALL_GROWTH,
  RECALL_STABILITY_DECAY,
  RECALL_GAIN,
  FORGET_SCALE,
  FORGET_DIFFICULTY_EXPONENT,
  FORGET_STABILITY_EXPONENT,
  FORGET_RECALL_GAIN,
  HARD_PENALTY,
  EASY_BONUS,
  DECAY,
  FACTOR,
  RETENTION,
  MIN_DIFFICULTY,
  MAX_DIFFICULTY,
} = require("./constants");

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const clampDifficulty = (value) => clamp(value, MIN_DIFFICULTY, MAX_DIFFICULTY);
const initialDifficulty = (grade) => clampDifficulty(INITIAL_DIFFICULTY - (grade - GRADE_GOOD) * DIFFICULTY_GRADE_STEP);
const retrievability = (days, stability) => (1 + (FACTOR * days) / stability) ** DECAY;
const intervalDays = (stability) => (stability / FACTOR) * (RETENTION ** (1 / DECAY) - 1);

function nextDifficulty(difficulty, grade) {
  const shifted = difficulty - DIFFICULTY_SHIFT * (grade - GRADE_GOOD);
  return clampDifficulty(DIFFICULTY_REVERSION * initialDifficulty(GRADE_GOOD) + (1 - DIFFICULTY_REVERSION) * shifted);
}

function recalledStability(difficulty, stability, recall, grade) {
  const penalty = grade === GRADE_HARD ? HARD_PENALTY : 1;
  const bonus = grade === GRADE_EASY ? EASY_BONUS : 1;
  const gain = Math.exp(RECALL_GROWTH) * (MAX_DIFFICULTY + 1 - difficulty) * stability ** -RECALL_STABILITY_DECAY * (Math.exp((1 - recall) * RECALL_GAIN) - 1);
  return stability * (1 + gain * penalty * bonus);
}

function forgottenStability(difficulty, stability, recall) {
  const value = FORGET_SCALE * difficulty ** -FORGET_DIFFICULTY_EXPONENT * ((stability + 1) ** FORGET_STABILITY_EXPONENT - 1) * Math.exp((1 - recall) * FORGET_RECALL_GAIN);
  return Math.min(value, stability);
}

function dueAt(stability, grade, now) {
  if (grade === GRADE_AGAIN) return now + AGAIN_DELAY_MINUTES * MINUTE_MS;
  return now + Math.max(1, Math.round(intervalDays(stability))) * DAY_MS;
}

function schedule(state, grade, now) {
  const lapse = grade === GRADE_AGAIN ? 1 : 0;
  if (!state) {
    const s = INITIAL_STABILITY[grade - 1];
    return { s, d: initialDifficulty(grade), reps: 1, lapses: lapse, last: now, due: dueAt(s, grade, now) };
  }
  const recall = retrievability((now - state.last) / DAY_MS, state.s);
  const s = lapse ? forgottenStability(state.d, state.s, recall) : recalledStability(state.d, state.s, recall, grade);
  return { s, d: nextDifficulty(state.d, grade), reps: state.reps + 1, lapses: state.lapses + lapse, last: now, due: dueAt(s, grade, now) };
}

function intervalLabel(state, grade, now) {
  const minutes = (schedule(state, grade, now).due - now) / MINUTE_MS;
  if (minutes < MINUTES_PER_HOUR) return `${Math.round(minutes)}m`;
  const days = Math.round(minutes / MINUTES_PER_DAY);
  return days < DAYS_PER_MONTH ? `${days}d` : `${(days / DAYS_PER_MONTH).toFixed(1)}mo`;
}

module.exports = { schedule, intervalLabel };
