import type { ToolExecution } from '../data.js';
import { object, rows, string } from '../data.js';

const cue =
  /\b(?:best|most suitable|top choice|winner|wins|better choice|i recommend|go with|ideal)\b/i;
const qualifier = /\b(?:best|ideal|better choice|top choice|most suitable)\s+for\s+([\p{L}-]+)/iu;
const strengths = {
  tie: /\b(?:too close to call|(?:is|are) tied|a tie)\b/i,
  slight: /\b(?:slight|narrow) (?:edge|lead|advantage)\b/i,
  clear: /\b(?:clear|decisive|undisputed) (?:winner|edge|lead)\b/i,
};
const fold = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function rankingViolations(answer: string, executions: ToolExecution[]): string[] {
  const entry = [...executions]
    .reverse()
    .find((e) => e.name === 'compareDestinations' && e.result.ok);
  if (!entry?.result.ok) return [];
  const data = object(entry.result.data),
    winner = object(data.winner);
  const placeName = (d: Record<string, unknown>) =>
    string(object(d.name).text) ?? string(d.name) ?? '';
  const destinations = rows(data.destinations);
  const all = destinations.map(placeName).filter(Boolean).map(fold);
  const leaders = (
    winner.strength === 'tie'
      ? destinations.filter((d) => d.rank === 1 || d.rank === 2).map(placeName)
      : [placeName(winner)]
  )
    .filter(Boolean)
    .map(fold);
  if (!leaders.length) return [];
  const activity = object(data.activity);
  const activityWords = [
    fold(string(activity.id) ?? ''),
    fold(string(activity.label) ?? ''),
  ].filter(Boolean);
  const mentions = (text: string, name: string) => (' ' + text + ' ').includes(' ' + name + ' ');
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  return [...segmenter.segment(answer)]
    .map(({ segment }) => segment.trim())
    .filter((sentence) => {
      const text = fold(sentence),
        forWord = sentence.match(qualifier)?.[1];
      if (!all.some((name) => mentions(text, name))) return false;
      if (forWord && activityWords.length && !activityWords.some((word) => mentions(text, word)))
        return false;
      const contradictsStrength = Object.entries(strengths).some(
        ([strength, phrase]) => strength !== winner.strength && phrase.test(sentence),
      );
      return (
        contradictsStrength || (cue.test(sentence) && !leaders.some((name) => mentions(text, name)))
      );
    });
}
