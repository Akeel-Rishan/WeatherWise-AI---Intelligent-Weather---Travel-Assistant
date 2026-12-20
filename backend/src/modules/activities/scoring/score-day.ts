import { daysBetweenInclusive, getWeekdayShort } from '../../weather/lib/time.js';
import type { getWeekHourly } from '../../weather/weather.service.js';
import type { TemperatureUnit } from '../../weather/weather.types.js';
import { scoringRules } from '../activity-profiles.js';
import { horizonNote, type ActivityWindow } from '../activity.types.js';
import type { ActivityProfile } from '../profile.schema.js';
import { hazardsFor, hasOfficialWarnings } from './hazards.js';
import { noWindowReason, planHeadline } from './headline.js';
import { labelFor } from './labels.js';
import { aggregateMetrics, buildReasons } from './reasons.js';
import { scoreHour } from './score-hour.js';
import { findWindows, pickTopWindows, weakestConfidence } from './windows.js';

export type ActivityForecast = Awaited<ReturnType<typeof getWeekHourly>>;
export function relative(dayOffset: number) {
  return dayOffset === 0 ? ('today' as const) : dayOffset === 1 ? ('tomorrow' as const) : null;
}

export function scoreActivityDay({
  bundle,
  local,
  profile,
  durationHours,
  unit,
  date,
  requestedHours,
}: {
  bundle: ActivityForecast;
  local: { localDate: string; localTime: string };
  profile: ActivityProfile;
  durationHours: number;
  unit: TemperatureUnit;
  date: string;
  requestedHours?: { from: number; to: number };
}) {
  const dayOffset = daysBetweenInclusive(local.localDate, date) - 1;
  const day = bundle.daily.find((row) => row.date === date);
  const past = dayOffset === 0 ? local.localTime.slice(0, 2) + ':00' : undefined;
  const hours = (bundle.hourlyByDate[date] ?? []).map((row) => {
    const scored = scoreHour(row, profile, day, past);
    const hour = Number(scored.time.slice(0, 2));
    return requestedHours && (hour < requestedHours.from || hour >= requestedHours.to)
      ? { ...scored, eligible: false, score: null, ineligibleReason: 'Outside requested time' }
      : scored;
  });
  const candidates = pickTopWindows(findWindows(hours, durationHours));
  const best = candidates[0];
  const hazards = hazardsFor(hours, profile);
  const reason = best ? null : noWindowReason(hours, profile, dayOffset === 0, durationHours);
  const lower = dayOffset >= scoringRules.horizonConfidenceDays;
  function window(w: ActivityWindow) {
    return {
      start: w.start,
      end: w.end,
      score: w.score,
      ...labelFor(w.score),
      confidence: weakestConfidence(w.hours, lower),
      reasons: buildReasons(w.hours, profile, unit),
      metrics: aggregateMetrics(w.hours, unit),
    };
  }
  const bestWindow = best ? window(best) : null;
  return {
    date,
    weekday: getWeekdayShort(date),
    relativeLabel: relative(dayOffset),
    dayOffset,
    hours,
    windows: candidates.map(window),
    summary: {
      score: best?.score ?? null,
      ...labelFor(best?.score ?? null),
      headline: planHeadline(best, reason, hours, profile, unit),
      bestWindow,
      noWindowReason: reason,
      confidence: bestWindow?.confidence ?? ('low' as const),
      horizonNote: dayOffset >= scoringRules.horizonNoteDays ? horizonNote : null,
      hazards,
      officialWarningsReminder: hasOfficialWarnings(hazards),
    },
  };
}
