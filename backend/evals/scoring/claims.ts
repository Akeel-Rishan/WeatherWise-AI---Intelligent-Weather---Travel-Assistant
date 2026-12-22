export type ClaimClass =
  'temperature' | 'percent' | 'speed' | 'precipitation' | 'pressure' | 'uv' | 'score' | 'time';
export type Fact = { kind: ClaimClass; value: number; unit?: '°C' | '°F' };
export type Claim = Fact & { text: string; index: number };

const measures =
  /(?<![\d.:-])(-?\d+(?:\.\d+)?)(?:\s*(?:[–—-]|\bto\b)\s*(-?\d+(?:\.\d+)?))?\s*(°\s*[cf]\b|°(?![a-z])|degrees?(?:\s+(?:celsius|fahrenheit))?\b|%|percent\b|km\s*\/\s*h\b|kph\b|mm\b|millimet(?:er|re)s?\b|hpa\b)/giu;
const scores =
  /(?<![\d.:-])(-?\d{1,3})(?:\s*\/\s*100\b|\s*%\s+suitab(?:le|ility)\b)|\b(?:score(?:d| of)?|suitability(?: score)?(?: of)?)\s+(-?\d{1,3})(?:\s*%|\s*\/\s*100\b)?(?!\w|\.\d)/giu;
const uv =
  /\bUV(?: index)?\s*(?:of |is |at |:\s*)?(?:around |about |roughly )?(-?\d+(?:\.\d+)?)(?:\s*(?:[–—-]|\bto\b)\s*(-?\d+(?:\.\d+)?))?/giu;
const times =
  /(?<!\d)([1-9]|1[0-2])(?::([0-5]\d))?\s*(am|pm)\b|(?<![\d+\-:])([01]\d|2[0-3]):([0-5]\d)(?![\d:])/giu;

export function numericClaims(text: string): Claim[] {
  const output: Claim[] = [];
  const append = (
    match: RegExpMatchArray,
    kind: ClaimClass,
    value: string | number,
    unit?: Fact['unit'],
  ) => output.push({ kind, value: Number(value), unit, text: match[0], index: match.index ?? 0 });
  for (const match of text.matchAll(scores)) append(match, 'score', match[1] ?? match[2]);
  for (const match of text.matchAll(measures)) {
    if (
      output.some(
        (item) =>
          item.kind === 'score' &&
          match.index >= item.index &&
          match.index < item.index + item.text.length,
      )
    )
      continue;
    const token = match[3].toLowerCase().replace(/\s+/gu, '');
    const kind =
      token.startsWith('°') || token.startsWith('degree')
        ? 'temperature'
        : token === '%' || token === 'percent'
          ? 'percent'
          : ['km/h', 'kph'].includes(token)
            ? 'speed'
            : token === 'hpa'
              ? 'pressure'
              : 'precipitation';
    const unit =
      token === '°f' || token.endsWith('fahrenheit')
        ? '°F'
        : token === '°c' || token.endsWith('celsius')
          ? '°C'
          : undefined;
    for (const value of [match[1], match[2]])
      if (value !== undefined) append(match, kind, value, unit);
  }
  for (const match of text.matchAll(uv)) {
    for (const value of [match[1], match[2]]) if (value !== undefined) append(match, 'uv', value);
  }
  for (const match of text.matchAll(times)) {
    const hour = match[3]
      ? (Number(match[1]) % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0)
      : Number(match[4]);
    append(match, 'time', hour * 60 + Number(match[2] ?? match[5] ?? 0));
  }
  return output.sort((a, b) => a.index - b.index);
}

const tolerance: Record<ClaimClass, number> = {
  temperature: 0.6,
  percent: 1,
  speed: 0.6,
  precipitation: 0.6,
  pressure: 0.6,
  uv: 0.6,
  score: 1,
  time: 0,
};

export function matchClaims(claims: Claim[], facts: Fact[]) {
  return claims.map((claim) => {
    const alternatives = facts.filter(
      (fact) => fact.kind === claim.kind && (!claim.unit || claim.unit === fact.unit),
    );
    const distance = (fact: Fact) => Math.abs(fact.value - claim.value);
    const nearest = alternatives.reduce<Fact | undefined>(
      (best, fact) => (!best || distance(fact) < distance(best) ? fact : best),
      undefined,
    );
    const grounded = Boolean(
      nearest &&
      (claim.kind === 'time'
        ? Math.floor(nearest.value / 60) === Math.floor(claim.value / 60)
        : distance(nearest) <= tolerance[claim.kind] + 1e-9),
    );
    return { ...claim, nearest, grounded };
  });
}
