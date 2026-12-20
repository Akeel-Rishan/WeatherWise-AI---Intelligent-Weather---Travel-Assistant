import { localHour } from '../../activities/scoring/windows.js';
import { formatActivityHour } from '../../activities/scoring/reasons.js';
import type { HourlyForecastItem } from '../../weather/weather.types.js';
import type { buildTripDay } from '../engine/day.js';
import type { TripFacts } from '../engine/trip-facts.js';
import type { PackingItem, TripPlan } from '../trip.types.js';

export function rainLevel(
  chance: number | null,
  total: number | null,
): TripPlan['rainPreparation']['level'] {
  if ((total ?? 0) >= 15 || (chance ?? 0) >= 70) return 'high';
  if ((chance ?? 0) >= 40) return 'moderate';
  if ((chance ?? 0) < 20 && (total ?? 0) < 0.5) return 'none';
  return 'low';
}
function rainWindows(hours: HourlyForecastItem[]) {
  const windows: { from: string; to: string }[] = [];
  for (const hour of hours.filter(
    (h) => (h.precipitationProbability ?? 0) >= 40 || (h.precipitation ?? 0) >= 0.5,
  )) {
    const from = hour.time.slice(-5),
      to = localHour(Number(from.slice(0, 2)) + 1),
      previous = windows.at(-1);
    if (previous?.to === from) previous.to = to;
    else windows.push({ from, to });
  }
  return windows.slice(0, 2);
}
export function rainPreparation(
  facts: TripFacts,
  days: ReturnType<typeof buildTripDay>[],
  items: PackingItem[],
): TripPlan['rainPreparation'] {
  const level = rainLevel(facts.rainChanceMax, facts.rainMm);
  const rainDays = days.flatMap(({ day, metric, hours }) => {
    const windows = rainWindows(hours);
    if (!windows.length && (metric.rainMm ?? 0) < 1) return [];
    return [
      {
        date: day.date,
        weekday: day.weekday,
        relativeLabel: day.relativeLabel,
        peakChance: metric.rainChanceMax,
        peakAt: metric.rainPeakAt,
        totalMm: day.rainTotalMm,
        windows,
      },
    ];
  });
  const gear = items.filter((i) => ['umbrella', 'rain_jacket', 'phone_pouch'].includes(i.id));
  const tips = gear.map((i) => 'Pack ' + i.label.toLowerCase() + '.');
  const wet = rainDays[0];
  if (wet) {
    const day = days.find((d) => d.day.date === wet.date)?.day;
    const first = wet.windows[0];
    const early =
      first &&
      day &&
      Object.values(day.slots).some((slot) => slot.mode === 'outdoor' && slot.to <= first.from);
    if (early && first)
      tips.push(
        'Plan outdoor activities before ' +
          formatActivityHour(first.from) +
          ' on ' +
          wet.weekday +
          '.',
      );
    const backup =
      day &&
      Object.entries(day.slots).find(
        ([, slot]) => slot.mode === 'indoor' || slot.mode === 'flexible',
      );
    if (backup) tips.push('Keep an indoor option ready for ' + wet.weekday + ' ' + backup[0] + '.');
  }
  return {
    level,
    peakChance: facts.rainChanceMax,
    peakWeekday: facts.rainPeakWeekday,
    tips: tips.slice(0, 4),
    packingItemIds: gear.map((i) => i.id),
    rainDays,
  };
}
