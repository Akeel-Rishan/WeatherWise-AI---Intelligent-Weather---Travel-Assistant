import type { TemperatureUnit } from '../../weather/weather.types.js';
import type { ActivityWindow, HourScore } from '../activity.types.js';
import type { ActivityProfile } from '../profile.schema.js';
import { labelFor } from './labels.js';
import { buildReasons, formatActivityRange } from './reasons.js';

export function noWindowReason(
  hours: HourScore[],
  profile: ActivityProfile,
  today: boolean,
  duration = profile.defaultDurationHours,
) {
  if (!hours.length) return 'Not enough data';
  const usual = hours.filter(
    (hour) =>
      hour.ineligibleReason !== 'Outside typical hours' &&
      hour.ineligibleReason !== 'Outside requested time' &&
      hour.ineligibleReason !== 'Already passed',
  );
  if (today && !usual.length) return 'No suitable hours left today';
  if (profile.daylight === 'required' && usual.length && usual.every((hour) => !hour.daylight))
    return 'No daylight hours in the activity’s usual time range';
  if (today && usual.filter((hour) => hour.eligible).length < duration)
    return 'No suitable hours left today';
  return 'Not enough data';
}
export function planHeadline(
  best: ActivityWindow | undefined,
  reason: string | null,
  hours: HourScore[],
  profile: ActivityProfile,
  unit: TemperatureUnit,
) {
  if (!best) return (reason ?? 'Not enough data') + '.';
  const base =
    'Best time for ' +
    profile.label.toLowerCase() +
    ': ' +
    formatActivityRange(best.start, best.end) +
    ' (' +
    best.score +
    '/100, ' +
    labelFor(best.score).labelText +
    ').';
  const eligible = hours.filter((row) => row.eligible);
  const limiting = buildReasons(eligible, profile, unit).find((row) => row.kind === 'limiting');
  return limiting?.at && (limiting.at < best.start || limiting.at >= best.end)
    ? base + ' ' + limiting.text + '.'
    : base;
}
