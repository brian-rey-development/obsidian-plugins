const ATTEMPT_EVENT = "study:attempt";
const DEFAULT_NOTE = "Study/Mistakes.md";
const START_MARK = "<!-- mistake-log:start -->";
const END_MARK = "<!-- mistake-log:end -->";
const MARKED_CALLOUT = /^>\s*\[!(?:mistake|failure|fail)\][+-]?[ \t]*(.*)$/gim;
const SAVE_DELAY_MS = 800;
const FIXED_LIMIT = 20;
const DAY_FORMAT = new Intl.DateTimeFormat("en-CA");
const TABLE_HEADER = ["| Exercise | Your answer | Expected | Tries | Last |", "|---|---|---|---|---|"];
const EMPTY_OPEN = "Nothing open.";
const EMPTY_MARKED = "None.";
const EMPTY_FIXED = "None yet.";
const NEW_NOTE_HEADER = "---\ntype: study-log\n---\n# Mistakes\n\n";

module.exports = {
  ATTEMPT_EVENT,
  DEFAULT_NOTE,
  START_MARK,
  END_MARK,
  MARKED_CALLOUT,
  SAVE_DELAY_MS,
  FIXED_LIMIT,
  DAY_FORMAT,
  TABLE_HEADER,
  EMPTY_OPEN,
  EMPTY_MARKED,
  EMPTY_FIXED,
  NEW_NOTE_HEADER,
};
