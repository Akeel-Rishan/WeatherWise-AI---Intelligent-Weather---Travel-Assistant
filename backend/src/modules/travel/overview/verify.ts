import { buildFactIndex } from '../../ai/chat/grounding/fact-index.js';
import { verifyAnswer } from '../../ai/chat/grounding/verify.js';
import { extractClaims } from '../../ai/chat/grounding/extract-claims.js';
import { clocks, cleanSummary } from '../../ai/summary/verify-summary.js';
import { namedVenues, unlistedPacking } from '../../ai/chat/grounding/pack-check.js';
import type { TripPlan } from '../trip.types.js';
import type { OverviewFacts } from './facts.js';

const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const fullDays = /\b(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/gi;
const shortDays = /\b(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/g;
export function verifyTripOverview(candidate: string, facts: OverviewFacts, plan: TripPlan) {
  const text = cleanSummary(candidate);
  const index = buildFactIndex([
    { ok: true, data: facts, meta: { sources: [], units: plan.units } },
  ]);
  const check = verifyAnswer(text, index, { unit: plan.unit });
  const claims = extractClaims(text),
    times = clocks(text);
  const allowed = new Set(
    clocks(
      JSON.stringify({
        highlights: facts.highlights,
        best: facts.best,
        windows: facts.perDay.map((day) => day.bestWindow),
      }),
    ).map((t) => t.minute),
  );
  const invalidTimes = times.filter((t) => !allowed.has(t.minute)).map((t) => t.raw);
  const invalidDays = [...text.matchAll(fullDays), ...text.matchAll(shortDays)].flatMap((m) => {
    const day = m[0].slice(0, 3).toLowerCase();
    return weekdays.includes(day) && !facts.perDay.some((row) => row.weekday.toLowerCase() === day)
      ? [m[0]]
      : [];
  });
  const leaked = [plan.destination.name, plan.destination.admin1]
    .filter((n): n is string => Boolean(n && n.length > 2))
    .some((name) =>
      (' ' + text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').includes(
        ' ' + name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ',
      ),
    );
  const uncovered = [...text.matchAll(/\d+/g)].filter(
    (m) =>
      ![...claims, ...times].some(
        (item) => item.index <= m.index && m.index < item.index + item.raw.length,
      ),
  );
  const invalidPack = unlistedPacking(text, facts.packingEssentials);
  const count = text.split(/[.!?](?=\s|$)/).filter((p) => p.trim()).length;
  const badFormat =
    text.length < 220 ||
    text.length > 900 ||
    count > 5 ||
    claims.length + times.length > 6 ||
    /[*#`_<>]|\n\s*[-•]/u.test(candidate);
  const ungroundedCount =
    check.ungrounded.length +
    invalidTimes.length +
    invalidDays.length +
    invalidPack.length +
    uncovered.length +
    namedVenues(text, []).length +
    Number(leaked) +
    Number(check.unitMismatch) +
    Number(badFormat);
  return {
    text,
    status: ungroundedCount ? ('unverified' as const) : ('verified' as const),
    claimsChecked: claims.length + times.length,
    ungroundedCount,
    leaked,
    unitMismatch: check.unitMismatch,
    invalidPack,
    invalidDays,
  };
}
