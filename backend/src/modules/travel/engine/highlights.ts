import { activityProfiles, type ActivityId } from '../../activities/activity-profiles.js';
import { scoreActivityDay, type ActivityForecast } from '../../activities/scoring/score-day.js';
import { formatActivityRange } from '../../activities/scoring/reasons.js';
import type { TripPlan, TripInput } from '../trip.types.js';
import type { buildTripDay } from './day.js';

export function tagDays(days: ReturnType<typeof buildTripDay>[]) {
  const best = (read: (day: (typeof days)[number]) => number) =>
    [...days].sort((a, b) => read(b) - read(a))[0];
  const score = (d: (typeof days)[number]) =>
    Object.values(d.day.slots).reduce((total, s) => total + (s.score ?? 0), 0);
  const outdoors = best(score),
    wet = best((d) => d.metric.rainMm ?? 0);
  const warm = best((d) => d.metric.feelsLikeMax ?? -Infinity),
    cool = best((d) => -(d.metric.feelsLikeMax ?? Infinity));
  if (outdoors && score(outdoors) > 0) outdoors.day.tags.push('Best outdoor day');
  if (wet && (wet.metric.rainMm ?? 0) >= 1) wet.day.tags.push('Wettest day');
  if (
    warm &&
    cool &&
    warm.metric.feelsLikeMax !== null &&
    cool.metric.feelsLikeMax !== null &&
    warm.metric.feelsLikeMax - cool.metric.feelsLikeMax >= 3
  ) {
    warm.day.tags.push('Warmest day');
    cool.day.tags.push('Coolest day');
  }
}
export function buildHighlights(
  bundle: ActivityForecast,
  local: { localDate: string; localTime: string },
  dates: string[],
  activities: ActivityId[],
  unit: TripInput['unit'],
): TripPlan['highlights'] {
  return activities.flatMap((activityId) => {
    const profile = activityProfiles[activityId];
    const best = dates
      .map((date) =>
        scoreActivityDay({
          bundle,
          local,
          profile,
          durationHours: profile.defaultDurationHours,
          unit,
          date,
        }),
      )
      .sort((a, b) => (b.summary.score ?? -1) - (a.summary.score ?? -1))[0];
    const window = best?.summary.bestWindow;
    return window
      ? [
          {
            activityId,
            activity: profile.label,
            date: best.date,
            weekday: best.weekday,
            start: window.start,
            end: window.end,
            score: window.score,
            labelText: window.labelText,
            text:
              'Best day for ' +
              profile.label.toLowerCase() +
              ': ' +
              best.weekday +
              ' ' +
              best.date +
              ', ' +
              formatActivityRange(window.start, window.end) +
              ', ' +
              window.score +
              '/100 (' +
              window.labelText +
              ')',
          },
        ]
      : [];
  });
}
