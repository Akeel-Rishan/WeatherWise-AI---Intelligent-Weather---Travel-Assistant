export type FactClass =
  'temperature' | 'percent' | 'speed' | 'precipitation' | 'pressure' | 'uv' | 'count';
export type Claim = {
  value: number;
  class: FactClass;
  raw: string;
  index: number;
  unit?: '°C' | '°F';
};
const measure =
  /(?<![\w.:-])(-?\d+(?:\.\d+)?)(?:\s*(?:[–—-]|\bto\b)\s*(-?\d+(?:\.\d+)?))?[ \t]{0,3}(°\s*[cf]\b|°(?![a-z])|degrees?(?:\s+(?:celsius|fahrenheit))?\b|%|percent\b|km\s*\/\s*h\b|kph\b|mm\b|millimet(?:re|er)s?\b|hpa\b)/giu;
const uv =
  /\bUV(?:\s+index)?(?:\s+of|\s+is|\s+at)?\s*:?\s*(?:around\s+|about\s+|roughly\s+)?(-?\d+(?:\.\d+)?)(?:\s*(?:[–—-]|\bto\b)\s*(-?\d+(?:\.\d+)?))?/giu;

function classify(token: string): FactClass {
  if (token.startsWith('°') || token.startsWith('degree')) return 'temperature';
  if (token === '%' || token === 'percent') return 'percent';
  if (token.startsWith('km') || token === 'kph') return 'speed';
  return token === 'hpa' ? 'pressure' : 'precipitation';
}
export function extractClaims(text: string): Claim[] {
  const result: Claim[] = [];
  for (const match of text.matchAll(measure)) {
    const token = match[3].toLowerCase().replace(/\s+/g, ' ');
    const unit = /^°\s*f$|fahrenheit$/.test(token)
      ? '°F'
      : /^°\s*c$|celsius$/.test(token)
        ? '°C'
        : undefined;
    for (const value of [match[1], match[2]])
      if (value !== undefined)
        result.push({
          value: Number(value),
          class: classify(token),
          raw: match[0],
          index: match.index,
          unit,
        });
  }
  for (const match of text.matchAll(uv))
    for (const value of [match[1], match[2]])
      if (value !== undefined)
        result.push({ value: Number(value), class: 'uv', raw: match[0], index: match.index });
  return result.sort((a, b) => a.index - b.index);
}
