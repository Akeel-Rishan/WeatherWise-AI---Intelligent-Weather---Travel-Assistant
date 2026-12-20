import { formatActivityHour } from '../../activities/scoring/reasons.js';
import type { TripDay, TripPlan } from '../trip.types.js';

function bestOutdoorSlot(day: TripDay) {
  return Object.values(day.slots)
    .filter((slot) => slot.mode === 'outdoor' || slot.mode === 'flexible')
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
}

export function overviewFacts(plan: TripPlan) {
  const values = plan.days.flatMap((d) => (d.feelsLikeHigh === null ? [] : [d.feelsLikeHigh]));
  const lows = plan.days.flatMap((d) => (d.feelsLikeLow === null ? [] : [d.feelsLikeLow]));
  const evenings = plan.days.flatMap((d) =>
    d.slots.evening.metrics.feelsLikeMin === null ? [] : [d.slots.evening.metrics.feelsLikeMin],
  );
  const essentials = plan.packing.groups
    .flatMap((g) => g.items.filter((i) => i.priority === 'essential').map((i) => i.label))
    .slice(0, 6);
  const perDay = plan.days.map((d) => {
    const window = bestOutdoorSlot(d);
    return {
      weekday: d.weekday,
      condition: d.condition?.label ?? null,
      high: d.high,
      low: d.low,
      rainChanceMax: d.rainChanceMax,
      slots: [d.slots.morning.mode, d.slots.afternoon.mode, d.slots.evening.mode],
      bestWindow: window ? { from: window.from, to: window.to } : null,
    };
  });
  const peak = (key: 'uvMax' | 'windMax' | 'gustMax') => {
    const values = plan.days.flatMap((day) => day[key] ?? []);
    return values.length ? Math.max(...values) : null;
  };
  const bestDay = plan.days.find((d) => d.tags.includes('Best outdoor day'));
  const bestSlot = bestDay && bestOutdoorSlot(bestDay);
  return {
    tripType: plan.trip.tripType.label,
    days: plan.trip.days,
    unit: plan.unit,
    activities: plan.trip.activities.map((a) => a.label),
    preferences: plan.trip.preferences,
    temperature: plan.units.temperature,
    temps: {
      minTemp: lows.length ? Math.min(...lows) : null,
      maxTemp: values.length ? Math.max(...values) : null,
      feelsLikeMin: evenings.length ? Math.min(...evenings) : null,
    },
    rain: {
      level: plan.rainPreparation.level,
      peakChance: plan.rainPreparation.peakChance,
      peakWeekday: plan.rainPreparation.peakWeekday,
      totalMm: Math.round(10 * plan.days.reduce((sum, d) => sum + (d.rainTotalMm ?? 0), 0)) / 10,
      rainyDays: plan.days.filter((d) => (d.rainTotalMm ?? 0) >= 1).length,
    },
    hazards: plan.warnings.hazards,
    uvMax: peak('uvMax'),
    windMax: peak('windMax'),
    gustMax: peak('gustMax'),
    perDay,
    highlights: plan.highlights.map((h) => ({
      activity: h.activity,
      weekday: h.weekday,
      start: formatActivityHour(h.start),
      end: formatActivityHour(h.end),
      score: h.score,
    })),
    best:
      bestSlot && bestDay
        ? {
            weekday: bestDay.weekday,
            from: bestSlot.from,
            to: bestSlot.to,
            window: formatActivityHour(bestSlot.from) + ' to ' + formatActivityHour(bestSlot.to),
          }
        : null,
    packingEssentials: essentials,
    horizon: plan.horizonNote !== null,
  };
}
export type OverviewFacts = ReturnType<typeof overviewFacts>;
