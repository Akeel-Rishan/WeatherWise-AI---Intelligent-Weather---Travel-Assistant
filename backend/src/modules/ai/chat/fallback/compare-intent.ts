import { recognizeActivity } from '../../../activities/activity-profiles.js';
import type { Focus } from '../session-store.js';

const cue = /\b(?:compare|versus|vs\.?|better|between|or)\b/i;
const known =
  /^(?:ella|kandy|galle|colombo|nuwara|eliya|auckland|los|angeles|new|york|springfield|jaffna)$/i;
const stop = /\b(?:for|on|during|this|next|today|tomorrow|better|instead|too|suitable|please)\b/i;
export function comparisonIntent(text: string, focus: Focus) {
  const profile = recognizeActivity(text);
  const continuation =
    Boolean(focus.comparisonPlaces?.length) &&
    /^(?:what|how) about\b/i.test(text) &&
    (profile || /\btoo\b/i.test(text));
  if (!cue.test(text) && !continuation) return null;
  if (
    !continuation &&
    !/\b(?:compare|versus|vs\.?|better|between)\b/i.test(text) &&
    !text.includes('?')
  )
    return null;
  const fragment = text
    .replace(/^.*?\b(?:compare|between)\s+/i, '')
    .replace(/^(?:is|are|should i go to|what about|how about)\s+/i, '')
    .split(stop)[0];
  const extracted = fragment.split(/\s+(?:and|or|vs\.?|versus)\s+|,\s*/i).flatMap((part) => {
    const value = part.trim().replace(/[?.!]$/, '');
    if (/^(?:here|my location)$/i.test(value)) return [value.toLowerCase()];
    const words = value.split(/\s+/).filter(Boolean).slice(0, 3);
    return words.length &&
      words.every((word) => known.test(word) || /^\p{Lu}[\p{L}'’-]*$/u.test(word))
      ? [words.join(' ')]
      : [];
  });
  const places = continuation
    ? [...new Set([...(focus.comparisonPlaces ?? []), ...extracted])].slice(0, 5)
    : extracted;
  if (!places.length && !/^\s*(?:(?:please|can you)\s+)?compare\b/i.test(text) && !continuation)
    return null;
  const when =
    text
      .match(/\b\d{4}-\d{2}-\d{2}(?:(?:\.\.|\s+to\s+)\d{4}-\d{2}-\d{2})?\b/i)?.[0]
      .replace(/\s+to\s+/i, '..') ??
    text
      .match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow)\b/i)?.[0]
      .toLowerCase() ??
    (/\bnext weekend\b/i.test(text)
      ? 'next_weekend'
      : /\bweekend\b/i.test(text)
        ? 'this_weekend'
        : undefined) ??
    text
      .match(/\bnext [357] days\b/i)?.[0]
      .toLowerCase()
      .replaceAll(' ', '_') ??
    (continuation ? focus.when : undefined) ??
    'next_3_days';
  return {
    places,
    when,
    activity:
      profile ?? (continuation ? recognizeActivity(focus.activity ?? '') : null) ?? 'sightseeing',
  };
}
