const {
  SVG_NS,
  INK,
  MIN_EMBED_WIDTH,
  MAX_EMBED_WIDTH,
  EMBED_SCALE,
  NON_CONTENT_TAGS,
  BACKDROP_TOLERANCE,
  BACKDROP_ORIGIN_MAX,
  UNSAFE_ELEMENTS,
  FONT_STACK,
} = require("./constants");
const { parseColor, isNeutral, invertNeutral, mapColors, isDarkAuthored } = require("./svg-color");
const { slugify } = require("./figure-name");

function removeUnsafe(svg) {
  svg.querySelectorAll(UNSAFE_ELEMENTS).forEach((element) => element.remove());
  for (const element of [svg, ...svg.querySelectorAll("*")]) {
    for (const attribute of [...element.attributes]) {
      const script = attribute.value.trim().toLowerCase().startsWith("javascript:");
      if (/^on/i.test(attribute.name) || script) element.removeAttribute(attribute.name);
    }
  }
}

function readViewBox(svg) {
  const parsed = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
  if (parsed.length === 4 && !parsed.some(Number.isNaN)) return parsed;
  const [width, height] = ["width", "height"].map((name) => Number.parseFloat(svg.getAttribute(name)));
  const absolute = (name) => /^[\d.]+(px)?$/.test(svg.getAttribute(name) || "");
  return absolute("width") && absolute("height") ? [0, 0, width, height] : null;
}

function removeBackdrop(svg, box) {
  const [, , width, height] = box;
  const first = [...svg.children].find((child) => !NON_CONTENT_TAGS.includes(child.localName));
  if (first?.localName !== "rect") return;
  const covers = (name, total) => {
    const value = first.getAttribute(name);
    return value === null || Math.abs(Number.parseFloat(value) - total) <= total * BACKDROP_TOLERANCE || /^100%$/.test(value);
  };
  const color = parseColor(first.getAttribute("fill") ?? "");
  const plain = color !== null && isNeutral(color);
  const origin = ["x", "y"].every((name) => Number.parseFloat(first.getAttribute(name) ?? "0") <= BACKDROP_ORIGIN_MAX);
  if (plain && origin && covers("width", width) && covers("height", height)) first.remove();
}

function toFigure(source) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  if (doc.querySelector("parsererror") || svg.localName !== "svg") return null;
  const box = readViewBox(svg);
  if (!box) return null;
  removeUnsafe(svg);
  removeBackdrop(svg, box);
  if (isDarkAuthored(svg)) mapColors(svg, invertNeutral);
  const title = slugify(svg.querySelector("text")?.textContent ?? "");
  svg.setAttribute("xmlns", SVG_NS);
  if (!svg.getAttribute("font-family") && !svg.style.fontFamily) svg.setAttribute("font-family", FONT_STACK);
  svg.style.color = INK;
  const [, , width, height] = box;
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  const embedWidth = Math.min(MAX_EMBED_WIDTH, Math.max(MIN_EMBED_WIDTH, Math.round(width * EMBED_SCALE)));
  return { markup: new XMLSerializer().serializeToString(doc), title, embedWidth };
}

module.exports = { toFigure };
