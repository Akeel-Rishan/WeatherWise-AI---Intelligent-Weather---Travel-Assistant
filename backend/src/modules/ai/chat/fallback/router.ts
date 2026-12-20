import type { ChatPlace } from '../chat.schemas.js';
import { recognizeActivity } from '../../../activities/activity-profiles.js';
import { findActivity } from '../focus.js';
import type { Focus } from '../session-store.js';
import { comparisonIntent } from './compare-intent.js';
import { tripIntent } from './trip-intent.js';

export type Intent =
  | 'historical'
  | 'hourly'
  | 'forecast'
  | 'current'
  | 'saved'
  | 'activity'
  | 'activity_range'
  | 'compare'
  | 'trip';
type PlaceRef =
  | { kind: 'query'; query: string }
  | { kind: 'here' }
  | { kind: 'focus'; latitude: number; longitude: number; name: string }
  | { kind: 'none' };
const stop =
  /^(?:and|or|better|will|can|should|with|weather|forecast|on|at|in|for|now|right|this|next|today|tomorrow|tonight|yesterday|last|morning|afternoon|evening|weekend|before|after|under|during|please)$/i;
const known =
  /^(?:colombo|ella|kandy|galle|nuwara|eliya|auckland|london|angeles|springfield|jaffna)$/i;
function placeIn(text: string) {
  for (const match of text.matchAll(
    /(?=\b(?:in|at|for|near|around|to|visit)\s+([\p{L}\p{M}\d'’., -]+)(?=[?!;:\n]|$))/giu,
  )) {
    const tokens = match[1].trim().split(/\s+/);
    const kept: string[] = [];
    for (const token of tokens) {
      const word = token.replace(/[.,]$/, '');
      if (
        stop.test(word) ||
        (!kept.length && recognizeActivity(word)) ||
        !(/^\p{Lu}/u.test(word) || known.test(word))
      )
        break;
      kept.push(token);
      if (kept.length >= 4) break;
    }
    if (kept.length) return kept.join(' ').replace(/[,.]$/, '');
  }
  return undefined;
}
function resolvePlace(text: string, focus: Focus, selected?: ChatPlace): PlaceRef {
  const explicit = placeIn(text);
  if (explicit) return { kind: 'query', query: explicit };
  if (/\b(?:here|my location|near me|dashboard location)\b/i.test(text))
    return selected ? { kind: 'here' } : { kind: 'none' };
  if (focus.location)
    return {
      kind: 'focus',
      latitude: focus.location.latitude,
      longitude: focus.location.longitude,
      name: focus.location.name.text,
    };
  return selected ? { kind: 'here' } : { kind: 'none' };
}

export function routeMessage(
  text: string,
  { focus, selectedLocation }: { focus: Focus; selectedLocation?: ChatPlace },
) {
  const location = resolvePlace(text, focus, selectedLocation);
  const comparison = comparisonIntent(text, focus);
  if (comparison) return { ...comparison, location, intent: 'compare' as const };
  const trip = tripIntent(
    text,
    focus,
    location.kind === 'query' || location.kind === 'here' || Boolean(focus.tripType),
  );
  if (trip) return { ...trip, location, intent: 'trip' as const };
  const namedActivity = findActivity(text);
  const activity = namedActivity ?? recognizeActivity(focus.activity ?? '');
  const explicit = text.match(/\b\d{4}-\d{2}-\d{2}(?:\.\.\d{4}-\d{2}-\d{2})?\b/)?.[0];
  const context = { location, activity };
  if (/\b(?:saved (?:weather|record|history)|my saved|saved colombo)\b/i.test(text))
    return { ...context, intent: 'saved' as const, when: null };
  if (
    /\b(?:last week|last month|past \d+ days|last \d+ days|yesterday|history|how was|what was)\b/i.test(
      text,
    )
  ) {
    const count = Number(text.match(/\b(?:past|last) (\d+) days/i)?.[1]);
    const when =
      explicit ??
      (/last week/i.test(text)
        ? 'last_week'
        : /last month/i.test(text)
          ? 'last_month'
          : count >= 8
            ? 'last_30_days'
            : count
              ? 'last_7_days'
              : 'yesterday');
    return { ...context, intent: 'historical' as const, when };
  }
  const hourly =
    /\b(?:evening|tonight|morning|afternoon|what time|when should|jogg?(?:ing)?|run(?:ning)?|cricket|football|hiking|cycling|best time|go out)\b/i.test(
      text,
    );
  const period = /\bnext weekend\b/i.test(text)
    ? 'next_weekend'
    : /\bweekend\b/i.test(text)
      ? 'this_weekend'
      : /\btomorrow\b/i.test(text)
        ? 'tomorrow'
        : undefined;
  const next = /\bnext (\d+) days?\b/i.exec(text);
  const offset = /\bin (\d+) days?\b|\b(\d+) days? from now\b/i.exec(text);
  const futureDay = Number(offset?.[1] ?? offset?.[2] ?? NaN);
  if (futureDay > 6 || (next && Number(next[1]) > 7))
    return { ...context, intent: 'forecast' as const, when: null, unsupportedDays: true };
  const follow = /^\s*(?:and |what about |how about )/i.test(text);
  if (
    activity &&
    (namedActivity || follow) &&
    (explicit ||
      period ||
      next ||
      follow ||
      /\b(?:today|tonight|morning|afternoon|evening|best|when|what time|good day|this week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(
        text,
      ))
  ) {
    const weekday = text
      .match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i)?.[0]
      .toLowerCase();
    const dayPart = text.match(/\b(morning|afternoon|evening|tonight)\b/i)?.[0].toLowerCase();
    const multi = Boolean(
      /weekend|this week|best day/i.test(text) ||
      next ||
      explicit?.includes('..') ||
      (follow && !weekday && !period && !explicit && /weekend|^next_|\.\./.test(focus.when ?? '')),
    );
    const date = explicit ?? weekday ?? period ?? (follow ? focus.when : undefined);
    const when = multi
      ? (date ??
        (next && ['3', '5', '7'].includes(next[1]) ? 'next_' + next[1] + '_days' : 'next_7_days'))
      : [date ?? 'today', dayPart].filter(Boolean).join(' ');
    return {
      ...context,
      activity,
      intent: multi ? ('activity_range' as const) : ('activity' as const),
      when,
    };
  }
  const when =
    explicit ??
    period ??
    ['today', 'tomorrow', 'day_after_tomorrow'][futureDay] ??
    (follow ? (focus.when ?? undefined) : undefined);
  if (hourly && !(when && /weekend|^next_|\.\.|^last_/.test(when))) {
    const hourRange = /\bmorning\b/i.test(text)
      ? { fromHour: 5, toHour: 11 }
      : /\bafternoon\b/i.test(text)
        ? { fromHour: 12, toHour: 17 }
        : /\b(?:evening|tonight)\b/i.test(text)
          ? { fromHour: 17, toHour: 22 }
          : { toHour: 22 };
    return { ...context, intent: 'hourly' as const, when: when ?? 'today', hourRange };
  }
  if (when || next || offset || /\b(?:week|forecast|trip|travel|pack)\b/i.test(text)) {
    return {
      ...context,
      intent: 'forecast' as const,
      when:
        when ??
        (next && ['3', '5', '7'].includes(next[1]) ? 'next_' + next[1] + '_days' : 'next_5_days'),
    };
  }
  return { ...context, intent: 'current' as const, when: 'today' };
}
