const { COLOR_PROPERTIES, COLOR_DECLARATION, NEUTRAL_SPREAD, LIGHT_LUMINANCE, NAMED_COLORS, LUMA_WEIGHTS, CHANNEL_MAX } = require("./constants");

function parseColor(value) {
  const text = value.trim().toLowerCase();
  if (NAMED_COLORS[text]) return NAMED_COLORS[text];
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join("") : hex[1];
    return [0, 2, 4].map((index) => parseInt(digits.slice(index, index + 2), 16));
  }
  const rgb = text.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
}

function luminance([red, green, blue]) {
  const [redWeight, greenWeight, blueWeight] = LUMA_WEIGHTS;
  return (redWeight * red + greenWeight * green + blueWeight * blue) / CHANNEL_MAX;
}

function isNeutral(color) {
  return (Math.max(...color) - Math.min(...color)) / CHANNEL_MAX < NEUTRAL_SPREAD;
}

function invertNeutral(value) {
  const color = parseColor(value);
  if (!color || !isNeutral(color)) return value;
  return `rgb(${color.map((channel) => CHANNEL_MAX - channel).join(",")})`;
}

function mapColors(svg, convert) {
  const rewrite = (text) =>
    text.replace(COLOR_DECLARATION, (_, lead, property, value) => `${lead}${property}:${convert(value.trim())}`);
  for (const element of [svg, ...svg.querySelectorAll("*")]) {
    for (const property of COLOR_PROPERTIES) {
      const value = element.getAttribute(property);
      if (value) element.setAttribute(property, convert(value));
    }
    const style = element.getAttribute("style");
    if (style) element.setAttribute("style", rewrite(style));
    if (element.localName === "style") element.textContent = rewrite(element.textContent);
  }
}

function isDarkAuthored(svg) {
  const color = parseColor(svg.style.color || svg.getAttribute("color") || "");
  return color !== null && luminance(color) > LIGHT_LUMINANCE;
}

module.exports = { parseColor, isNeutral, invertNeutral, mapColors, isDarkAuthored };
