import { buildFactIndex } from '../chat/grounding/fact-index.js';
import { extractClaims } from '../chat/grounding/extract-claims.js';
import { verifyAnswer } from '../chat/grounding/verify.js';
import type { SummaryFacts } from './facts.js';
import { summaryPromptData } from './summary-prompt.js';

const clock =
  /(?<![\w:])(?:(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b|([01]?\d|2[0-3]):([0-5]\d)\b|\b(noon|midnight)\b)/gi;
export function clocks(text: string) {
  return [...text.matchAll(clock)].map((m) => ({
    raw: m[0],
    index: m.index,
    minute: m[6]
      ? m[6].toLowerCase() === 'noon'
        ? 720
        : 0
      : m[3]
        ? (Number(m[1]) % 12) * 60 + (m[3].toLowerCase() === 'pm' ? 720 : 0) + Number(m[2] ?? 0)
        : Number(m[4]) * 60 + Number(m[5]),
  }));
}
export function cleanSummary(text: string) {
  return text
    .trim()
    .replace(
      /^(?:"([^"]*)"|“([^”]*)”)$/s,
      (_match, straight: string | undefined, curly: string | undefined) => straight ?? curly ?? '',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function verifySummary(candidate: string, facts: SummaryFacts) {
  const text = cleanSummary(candidate);
  const data = summaryPromptData(facts);
  const unit = facts.units.temperature === '°F' ? 'fahrenheit' : 'celsius';
  const index = buildFactIndex([
    { ok: true, data: { ...data, unit }, meta: { sources: [], units: facts.units } },
  ]);
  const result = verifyAnswer(text, index, { unit });
  const claims = extractClaims(text);
  const times = clocks(text);
  const allowedTimes = new Set(
    [
      data.today.sunrise,
      data.today.sunset,
      data.window.hottestAt,
      data.window.peakRain?.at,
      data.window.driestWindow?.from,
      data.window.driestWindow?.to,
      ...data.window.rainWindows.flatMap((item) => [item.from, item.to]),
    ].flatMap((value) => clocks(value ?? '').map((time) => time.minute)),
  );
  const timesUngrounded = times
    .filter((time) => !allowedTimes.has(time.minute))
    .map((time) => time.raw);
  const uncovered = [...text.matchAll(/\d+/g)]
    .filter(
      (match) =>
        ![...claims, ...times].some(
          (item) => item.index <= match.index && match.index < item.index + item.raw.length,
        ),
    )
    .map((match) => match[0]);
  const ungrounded = [...new Set([...result.ungrounded.map((claim) => claim.raw), ...uncovered])];
  const lengthOk = text.length >= 20 && text.length <= 600;
  const sentenceCount = text.split(/[.!?](?=\s|$)/).filter((part) => part.trim()).length;
  const formatOk =
    lengthOk &&
    sentenceCount <= 3 &&
    !/(?:[#`*_<>]|^\s*(?:[-•]|\d+[.)])\s|\n\s*(?:[-•]|\d+[.)])\s|\bforecast data\b)/i.test(
      candidate,
    ) &&
    claims.length + times.length <= 4;
  const status =
    result.status === 'verified' && !ungrounded.length && !timesUngrounded.length && formatOk
      ? 'verified'
      : 'unverified';
  return {
    status,
    claimsChecked: claims.length + times.length + uncovered.length,
    ungrounded,
    unitMismatch: result.unitMismatch,
    timesUngrounded,
    lengthOk,
    formatOk,
  } as const;
}
