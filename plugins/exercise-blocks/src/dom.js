function createEl(parent, tag, cls, text) {
  const el = parent.createEl(tag, { cls });
  if (text !== undefined) el.setText(text);
  return el;
}

module.exports = { createEl };
