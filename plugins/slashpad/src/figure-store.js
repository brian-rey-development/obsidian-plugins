const { Notice } = require("obsidian");
const { SVG_FOLDER, FIGURE_SUFFIX } = require("./constants");
const { decodeDataUri, findInlineSvgImages } = require("./svg-detection");
const { toFigure } = require("./svg-figure");
const { hashText } = require("./figure-name");
const { ensureFolder } = require("./vault-folders");

async function saveFigure(vault, { markup, title }, source) {
  await ensureFolder(vault, SVG_FOLDER);
  const path = `${SVG_FOLDER}/${title || "figure"}-${hashText(source)}${FIGURE_SUFFIX}`;
  const existing = vault.getAbstractFileByPath(path);
  return existing ?? (await vault.create(path, markup));
}

async function embedFor(app, source, notePath) {
  const figure = toFigure(source);
  if (!figure) return null;
  try {
    const file = await saveFigure(app.vault, figure, source);
    const link = app.fileManager.generateMarkdownLink(file, notePath, undefined, String(figure.embedWidth));
    return `!${link}`;
  } catch (error) {
    new Notice(`Slashpad: could not save the SVG (${error.message})`);
    return null;
  }
}

async function planSwaps(app, text, notePath) {
  const swaps = [];
  for (const { from, to, uri } of findInlineSvgImages(text)) {
    const source = decodeDataUri(uri);
    const embed = source && (await embedFor(app, source, notePath));
    if (embed) swaps.push({ from, to, embed });
  }
  return swaps;
}

module.exports = { embedFor, planSwaps };
