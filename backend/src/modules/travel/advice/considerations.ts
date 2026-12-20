import { formatActivityHour } from '../../activities/scoring/reasons.js';
import { convertTemperature, unitsFor } from '../../weather/lib/units.js';
import type { buildTripDay } from '../engine/day.js';
import type { TripFacts } from '../engine/trip-facts.js';
import type { TripPlan, TripInput } from '../trip.types.js';

export function considerationsFor(
  days: ReturnType<typeof buildTripDay>[],
  facts: TripFacts,
  unit: TripInput['unit'],
  horizon: string | null,
) {
  const considerations: TripPlan['considerations'] = [];
  const add = (kind: string, severity: 'info' | 'caution', text: string, dates: string[]) =>
    considerations.push({ kind, severity, text, dates });
  const select = (test: (row: (typeof days)[number], i: number) => boolean) =>
    days.filter(test).map((row) => row.day.date);
  const hazardTexts = {
    thunderstorm: 'Thunderstorms are in the forecast.',
    heavyRain: 'Heavy rain could affect outdoor plans.',
    strongGusts: 'Strong gusts are forecast.',
  } as const;
  const warnings = Object.entries(hazardTexts).flatMap(([key, text]) => {
    const dates = select((d) => d.day.hazards[key as keyof typeof hazardTexts]);
    if (!dates.length) return [];
    add(key, 'caution', text, dates);
    return [key];
  });
  if (warnings.length)
    add('official_warnings', 'caution', 'Check official local weather warnings.', []);
  const uv = select((d) => (d.metric.uvMax ?? 0) >= 8);
  if (uv.length) {
    const peak = days.flatMap((d) => d.hours).find((h) => h.isDay && h.uvIndex === facts.uvMax);
    add(
      'uv',
      'caution',
      'High UV' + (peak ? ' around ' + formatActivityHour(peak.time.slice(-5)) : '') + '.',
      uv,
    );
  }
  const heat = select((d) => (d.metric.feelsLikeMax ?? 0) >= 35);
  if (heat.length)
    add(
      'heat',
      'caution',
      'Feels-like temperature reaches ' +
        convertTemperature(facts.feelsLikeMax, unit) +
        unitsFor(unit).temperature +
        '.',
      heat,
    );
  if (facts.eveningMin !== null && facts.eveningMin <= 16)
    add(
      'cool_evenings',
      'info',
      'Evenings can feel as cool as ' +
        convertTemperature(facts.eveningMin, unit) +
        unitsFor(unit).temperature +
        '.' +
        ((facts.elevation ?? 0) >= 1000 ? ' Higher elevation can make evenings much cooler.' : ''),
      [],
    );
  const fog = select((d) => (d.metric.visibilityMin ?? 10) < 2);
  if (fog.length && (facts.isRoad || facts.isHiking))
    add('visibility', 'caution', 'Fog or low visibility can make travel harder.', fog);
  if (facts.isHiking || facts.tripType === 'adventure_travel') {
    const slippery = select(
      (d, i) =>
        (days[i - 1]?.metric.rainMm ?? 0) >= 10 || (d.day.slots.morning.metrics.rainMm ?? 0) >= 5,
    );
    if (slippery.length)
      add('slippery_trails', 'caution', 'Trails may be slippery after heavy rain.', slippery);
  }
  const sunset = days.find((d) => d.day.sunset)?.day.sunset;
  if (sunset && (facts.isHiking || facts.activities.includes('photography')))
    add(
      'daylight',
      'info',
      'Sunset around ' +
        formatActivityHour(sunset.slice(-5)) +
        ' on the first forecast day. Finish daylight activities before dark.',
      [],
    );
  if (horizon) add('horizon', 'info', horizon, []);
  return {
    considerations: considerations
      .sort(
        (a, b) =>
          Number(b.severity === 'caution') - Number(a.severity === 'caution') ||
          (a.dates[0] ?? '').localeCompare(b.dates[0] ?? ''),
      )
      .slice(0, 8),
    warnings: { officialWarningsReminder: warnings.length > 0, hazards: warnings },
  };
}
