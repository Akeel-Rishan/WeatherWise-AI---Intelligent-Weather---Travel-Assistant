import { recognizeActivity } from '../../../activities/activity-profiles.js';
import { addDays } from '../../../weather/lib/time.js';
import type { Preference, TripType } from '../../../travel/config/trip-types.js';
import type { Focus } from '../session-store.js';

const types: [RegExp, TripType][] = [
  [/\b(?:family|kids)\b/i, 'family_vacation'],
  [/\b(?:beach holiday|beach vacation)\b/i, 'beach_holiday'],
  [/\b(?:business|work) (?:trip|travel)\b/i, 'business_travel'],
  [/\broad trip\b/i, 'road_trip'],
  [/\bsolo\b/i, 'solo_travelling'],
  [/\badventure\b/i, 'adventure_travel'],
  [/\b(?:hiking|trekking|hike|trek)\b/i, 'hiking_trip'],
];
const preferences: [RegExp, Preference][] = [
  [/avoid (?:the )?rain/i, 'avoid_rain'],
  [/avoid (?:the )?heat/i, 'avoid_heat'],
  [/early riser|start early/i, 'early_riser'],
  [/with (?:the )?(?:children|kids)/i, 'with_children'],
  [/pack light|carry light|travel light|light packing/i, 'carry_light'],
];
const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export function tripIntent(text: string, focus: Focus, hasDestination: boolean) {
  const follow =
    !!focus.tripType && /^\s*(?:what about|how about|what if|and |what should i pack)/i.test(text);
  const cue =
    /\b(?:itinerary|packing list|(?:plan|planning)\b[^.!?]*\btrip|trip\s+(?:to|in)|(?:\d+|one|two|three|four|five|six|seven)[- ]days?\s+(?:trip|in|to)|a week in|weekend in|beach holiday|good time to travel|planning to visit)\b/i.test(
      text,
    );
  const packing = /\b(?:pack|bring|carry)\b/i.test(text) && hasDestination;
  const venue = /\bwhich\b.*\b(?:museum|hotel|restaurant|venue|attraction)\b/i.test(text);
  if (!cue && !packing && !follow && !venue) return null;
  const count = text
    .match(/\b(\d+|one|two|three|four|five|six|seven)[- ]days?\b/i)?.[1]
    .toLowerCase();
  const days = count
    ? Number(count) || words.indexOf(count) + 1
    : /\ba week\b/i.test(text)
      ? 7
      : undefined;
  const date = text
    .match(/\b\d{4}-\d{2}-\d{2}(?:(?:\.\.|\s+(?:to|through)\s+)\d{4}-\d{2}-\d{2})?\b/i)?.[0]
    .replace(/\s+(?:to|through)\s+/i, '..');
  const weekday = text
    .match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow)\b/i)?.[0]
    .toLowerCase();
  const later =
    follow &&
    /\b(?:one|a) day later\b/i.test(text) &&
    /^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(focus.when ?? '')
      ? focus.when
          ?.split('..')
          .map((value) => addDays(value, 1))
          .join('..')
      : undefined;
  const when =
    date ??
    (/\bnext weekend\b/i.test(text)
      ? 'next_weekend'
      : /\bweekend\b/i.test(text)
        ? 'this_weekend'
        : weekday) ??
    later ??
    (follow ? focus.when : undefined) ??
    'tomorrow';
  const activities = [
    ...new Set(text.split(/\band\b|[,?]/i).flatMap((part) => recognizeActivity(part) ?? [])),
  ].slice(0, 4);
  return {
    venue,
    follow,
    unsupportedDays: days !== undefined && (days < 1 || days > 7),
    args: {
      tripType:
        (follow ? focus.tripType : undefined) ??
        types.find(([matcher]) => matcher.test(text))?.[1] ??
        'sightseeing',
      activities: activities.length ? activities : follow ? focus.tripActivities : undefined,
      preferences: [
        ...new Set([
          ...(follow ? (focus.tripPreferences ?? []) : []),
          ...preferences.filter(([matcher]) => matcher.test(text)).map(([, id]) => id),
        ]),
      ],
      when,
      days,
      includeTravelDays:
        /include (?:the )?travel days/i.test(text) || Boolean(follow && focus.tripTravelDays),
    },
  };
}
export const venueScopeReply =
  'I can suggest activity types such as museums and galleries. Check local listings for specific venues and opening hours.';
