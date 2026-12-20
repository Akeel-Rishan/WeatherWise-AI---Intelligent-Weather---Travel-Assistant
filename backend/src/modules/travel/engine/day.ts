import { activityProfiles, type ActivityId } from '../../activities/activity-profiles.js';
import {
  scoreActivityDay,
  relative,
  type ActivityForecast,
} from '../../activities/scoring/score-day.js';
import { scoreHour } from '../../activities/scoring/score-hour.js';
import { aggregateScore, localHour } from '../../activities/scoring/windows.js';
import { daylightAtHour } from '../../activities/scoring/daylight.js';
import { hazardsFor } from '../../activities/scoring/hazards.js';
import { buildReasons, formatActivityHour } from '../../activities/scoring/reasons.js';
import { convertTemperature, roundOne } from '../../weather/lib/units.js';
import { daysBetweenInclusive, getWeekdayShort } from '../../weather/lib/time.js';
import { casual, slotIds, slotHours } from '../config/slots.js';
import type { TripDay, TripInput, TripSlot } from '../trip.types.js';
import { slotMetrics, readings, min, max } from './slot-metrics.js';
import { classifySlot } from './slot-mode.js';
import { suggestionsFor } from './suggestions.js';

export function buildTripDay({
  bundle,
  local,
  date,
  index,
  total,
  activities,
  input,
}: {
  bundle: ActivityForecast;
  local: { localDate: string; localTime: string };
  date: string;
  index: number;
  total: number;
  activities: ActivityId[];
  input: TripInput;
}) {
  const dayOffset = daysBetweenInclusive(local.localDate, date) - 1;
  const raw = bundle.hourlyByDate[date] ?? [];
  const daily = bundle.daily.find((d) => d.date === date);
  const before = dayOffset === 0 ? Number(local.localTime.slice(0, 2)) : 0;
  const readHour = (time: string) => Number(time.slice(-5, -3));
  const used = new Set<string>();
  const { preferences, tripType, includeTravelDays, unit } = input;
  const fromEarly = preferences.includes('early_riser') ? 5 : 6;
  let arrival = false;
  const slots = Object.fromEntries(
    slotIds.map((id) => {
      const hours = id === 'morning' ? { from: fromEarly, to: 12 } : slotHours[id];
      const from = localHour(hours.from),
        to = localHour(hours.to);
      const current = raw
        .filter(
          (h) => readHour(h.time) >= Math.max(hours.from, before) && readHour(h.time) < hours.to,
        )
        .map((h) => ({ ...h, isDay: daylightAtHour(h, daily).daylight }));
      const metric = slotMetrics(current);
      const profile = { ...casual, hours };
      const scores = current.map((hour) => scoreHour(hour, profile, daily));
      const windows = activities
        .flatMap((activityId) => {
          const profile = activityProfiles[activityId];
          const window = scoreActivityDay({
            bundle,
            local,
            profile,
            durationHours: Math.min(profile.defaultDurationHours, hours.to - hours.from),
            unit,
            date,
            requestedHours: hours,
          }).summary.bestWindow;
          return window
            ? [
                {
                  activityId,
                  start: window.start,
                  end: window.end,
                  score: window.score,
                  reasons: window.reasons,
                },
              ]
            : [];
        })
        .sort((a, b) => b.score - a.score);
      const best = windows[0],
        score = best?.score ?? aggregateScore(scores);
      const passed = dayOffset === 0 && before >= hours.to;
      const travel =
        includeTravelDays &&
        !passed &&
        ((index === 0 && !arrival) || (total > 1 && index === total - 1 && id === 'evening'));
      if (travel && index === 0) arrival = true;
      const classification = classifySlot(score, metric, preferences, tripType);
      const mode: TripSlot['mode'] = passed ? 'passed' : travel ? 'travel' : classification.mode;
      const reasons = passed
        ? ['Already passed']
        : [
            ...new Set([
              ...(classification.reason ? [classification.reason] : []),
              ...(best?.reasons ?? buildReasons(scores, profile, unit)).map((r) => r.text),
            ]),
          ].slice(0, 2);
      const travelNote = travel
        ? [
            index === 0 ? 'Travel and arrival.' : 'Return journey.',
            metric.rainChanceMax !== null && metric.rainChanceMax >= 40
              ? 'Peak rain chance ' +
                metric.rainChanceMax +
                '%' +
                (metric.rainPeakAt ? ' around ' + formatActivityHour(metric.rainPeakAt) : '') +
                '.'
              : null,
            metric.visibilityMin !== null && metric.visibilityMin < 2
              ? 'Low visibility along the journey.'
              : null,
            (metric.gustMax ?? 0) >= 40 ? 'Gusts may reach ' + metric.gustMax + ' km/h.' : null,
            (metric.feelsLikeMax ?? 0) >= 35
              ? 'Feels-like temperatures may reach ' +
                convertTemperature(metric.feelsLikeMax, unit) +
                (unit === 'fahrenheit' ? '°F' : '°C') +
                '.'
              : null,
            tripType === 'road_trip' &&
            ((metric.visibilityMin ?? 10) < 2 ||
              (metric.rainMm ?? 0) >= 5 ||
              (metric.gustMax ?? 0) >= 40)
              ? 'Allow extra travel time for reduced visibility, rain or wind.'
              : null,
            metric.thunderstorm ? 'Check official local weather warnings.' : null,
          ]
            .filter(Boolean)
            .join(' ')
        : null;
      const slot: TripSlot = {
        kind: travel ? 'travel' : 'activity',
        mode,
        score: passed || travel ? null : score,
        from,
        to,
        bestActivity: passed || travel ? null : (best?.activityId ?? null),
        metrics: {
          ...metric,
          feelsLikeMin: convertTemperature(metric.feelsLikeMin, unit),
          feelsLikeMax: convertTemperature(metric.feelsLikeMax, unit),
          rainMm: roundOne(metric.rainMm),
          humidityAvg: metric.humidityAvg === null ? null : Math.round(metric.humidityAvg),
        },
        reasons,
        travelNote,
        suggestions: suggestionsFor(mode, id, tripType, index, windows, used),
      };
      return [id, slot];
    }),
  ) as TripDay['slots'];
  const hours = raw
    .filter(
      (h) =>
        readHour(h.time) >= before &&
        (h.isDay || (readHour(h.time) >= 17 && readHour(h.time) < 21)),
    )
    .map((h) => ({ ...h, isDay: daylightAtHour(h, daily).daylight }));
  const metric = slotMetrics(hours);
  const temps = readings(hours, (h) => h.temperature);
  const hazards = hazardsFor(
    hours.map((h) => scoreHour(h, { ...casual, hours: { from: 0, to: 24 } }, daily)),
    casual,
  );
  const day: TripDay = {
    day: index + 1,
    date,
    weekday: getWeekdayShort(date),
    relativeLabel: relative(dayOffset),
    condition: slotMetrics(hours.filter((h) => h.isDay)).condition ?? metric.condition,
    high: convertTemperature(max(temps), unit),
    low: convertTemperature(min(temps), unit),
    feelsLikeHigh: convertTemperature(metric.feelsLikeMax, unit),
    feelsLikeLow: convertTemperature(metric.feelsLikeMin, unit),
    rainChanceMax: metric.rainChanceMax,
    rainTotalMm: roundOne(metric.rainMm),
    windMax: metric.windMax,
    gustMax: metric.gustMax,
    uvMax: metric.uvMax,
    uvLevel: daily?.uvLevel?.level ?? null,
    sunrise: daily?.sunrise ?? null,
    sunset: daily?.sunset ?? null,
    hazards,
    tags: [],
    headline:
      metric.rainChanceMax === null
        ? 'Use the available slot details for this day.'
        : metric.rainChanceMax >= 40
          ? 'Rain chance peaks at ' +
            metric.rainChanceMax +
            '%' +
            (metric.rainPeakAt ? ' around ' + formatActivityHour(metric.rainPeakAt) : '') +
            '.'
          : 'Main activity hours have a low chance of rain.',
    planB: Object.values(slots).some((slot) => slot.mode === 'indoor' || slot.mode === 'flexible'),
    slots,
  };
  return { day, hours, metric, raw };
}
