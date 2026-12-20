const {
  SVG_OPENING,
  SVG_CLOSING,
  SVG_ELEMENT,
  MARKDOWN_SVG_IMAGE,
  BARE_SVG_URI,
  HTML_SVG_IMAGE,
  CODE_FENCE,
  MARKDOWN_ESCAPE,
} = require("./constants");

function decodeDataUri(uri) {
  const comma = uri.indexOf(",");
  const body = uri.slice(comma + 1).replace(MARKDOWN_ESCAPE, "$1");
  try {
    if (!/;base64/i.test(uri.slice(0, comma))) return decodeURIComponent(body);
    return new TextDecoder().decode(Uint8Array.from(atob(body), (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

function fencedRanges(text) {
  return [...text.matchAll(CODE_FENCE)].map((match) => [match.index, match.index + match[0].length]);
}

function findInlineSvgImages(text) {
  const fences = fencedRanges(text);
  const found = [];
  const taken = (index) => found.some(({ from, to }) => index >= from && index < to);
  const collect = (pattern, pick) => {
    for (const match of text.matchAll(pattern)) {
      const inFence = fences.some(([from, to]) => match.index >= from && match.index < to);
      if (!inFence && !taken(match.index)) found.push({ from: match.index, to: match.index + match[0].length, uri: pick(match) });
    }
  };
  collect(MARKDOWN_SVG_IMAGE, (match) => match[2]);
  collect(HTML_SVG_IMAGE, (match) => match[2]);
  collect(BARE_SVG_URI, (match) => match[0]);
  return found.sort((a, b) => a.from - b.from);
}

function applySwaps(text, swaps) {
  return swaps.reduceRight((out, { from, to, embed }) => out.slice(0, from) + embed + out.slice(to), text);
}

function extractSvg(text) {
  const trimmed = text.trim();
  return SVG_OPENING.test(trimmed) && SVG_CLOSING.test(trimmed) ? trimmed : null;
}

function svgFromHtml(html) {
  const elements = html.match(SVG_ELEMENT);
  if (!elements) return [];
  const rest = html.replace(SVG_ELEMENT, "").replace(/<[^>]*>/g, "").trim();
  return rest ? [] : elements;
}

module.exports = { decodeDataUri, findInlineSvgImages, applySwaps, extractSvg, svgFromHtml };
