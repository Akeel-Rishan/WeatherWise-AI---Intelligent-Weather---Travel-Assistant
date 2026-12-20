import { extractClaims, type Claim } from './extract-claims.js';
import { guidelineFacts } from './guidelines.js';
import type { FactIndex } from './fact-index.js';

const tolerance = {
  temperature: 0.6,
  percent: 1,
  speed: 0.6,
  precipitation: 0.6,
  pressure: 1,
  uv: 0.6,
  count: 0,
  score: 1,
};
export function verifyAnswer(
  text: string,
  index: FactIndex,
  { unit }: { unit: 'celsius' | 'fahrenheit' },
) {
  const claims = extractClaims(text);
  const symbol = unit === 'celsius' ? '°C' : '°F';
  const unitMismatch = new RegExp(
    unit === 'celsius'
      ? '°\\s*f\\b|\\bdegrees?\\s+fahrenheit\\b'
      : '°\\s*c\\b|\\bdegrees?\\s+celsius\\b',
    'i',
  ).test(text);
  const rules = guidelineFacts(unit);
  const ungrounded = claims.filter((claim: Claim) => {
    const near = (value: number) => Math.abs(value - claim.value) <= tolerance[claim.class] + 1e-9;
    if (claim.unit && claim.unit !== symbol) return true;
    const context = text.slice(Math.max(0, claim.index - 45), claim.index + claim.raw.length + 35);
    const derived =
      /\b(?:averag\w*|mean|difference|cooler|warmer|higher|lower|combined|total)\b/i.test(context);
    if (
      index.facts.some(
        (fact) =>
          fact.class === claim.class &&
          (!fact.unit || fact.unit === unit) &&
          (!fact.derived || derived) &&
          near(fact.value),
      )
    )
      return false;
    const prefix = text.slice(Math.max(0, claim.index - 45), claim.index);
    return (
      !index.facts.length ||
      !/(?:\b(?:threshold|rule of thumb|at least|when|above|exceeds|below)\b)/i.test(prefix) ||
      !rules[claim.class].some((value) => Math.abs(value - claim.value) < 1e-9)
    );
  });
  const status =
    ungrounded.length || unitMismatch
      ? 'unverified'
      : !index.weatherToolsUsed && !claims.length
        ? 'not_applicable'
        : 'verified';
  return { status, claimsChecked: claims.length, ungrounded, unitMismatch } as const;
}
