const { LINE_BREAKS } = require("./constants");

const normalizeNewlines = (text) => text.replace(LINE_BREAKS, "\n");

module.exports = { normalizeNewlines };
