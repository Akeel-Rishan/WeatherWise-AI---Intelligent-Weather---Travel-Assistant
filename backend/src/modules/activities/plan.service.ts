import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { addDays, daysBetweenInclusive, getWeekdayShort } from '../weather/lib/time.js';
import { roundCoordinate } from '../weather/lib/coordinates.js';
import { convertTemperature, roundOne, unitsFor } from '../weather/lib/units.js';
import { getWeekHourly } from '../weather/weather.service.js';
import type { TemperatureUnit } from '../weather/weather.types.js';
import {
  ACTIVITY_RULES_VERSION,
  activityProfiles,
  scoringRules,
  suitabilityBands,
  type ActivityId,
} from './activity-profiles.js';
import {
  activityDisclaimer,
  horizonNote,
  windowFormula,
  type ActivityWindow,
} from './activity.types.js';
import { hazardsFor, hasOfficialWarnings } from './scoring/hazards.js';
import { noWindowReason, planHeadline } from './scoring/headline.js';
import { labelFor } from './scoring/labels.js';
import { aggregateMetrics, buildReasons, factorLabels } from './scoring/reasons.js';
import { scoreHour } from './scoring/score-hour.js';
import {
  activityBlocks,
  findWindows,
  pickTopWindows,
  weakestConfidence,
} from './scoring/windows.js';

export type ActivityInput = {
  lat: number;
  lon: number;
  activity: ActivityId;
  durationHours?: number;
  unit: TemperatureUnit;
  now?: Date;
};
type PlanInput = ActivityInput & {
  date?: string;
  outlook: boolean;
  requestedHours?: { from: number; to: number };
};

function relative(dayOffset: number) {
  return dayOffset === 0 ? ('today' as const) : dayOffset === 1 ? ('tomorrow' as const) : null;
}
function localClock(now: Date, offset: number) {
  const local = new Date(now.getTime() + offset * 1000).toISOString();
  return { localDate: local.slice(0, 10), localTime: local.slice(11, 16) };
}

export function createActivityPlanService({
  weather = getWeekHourly,
  clock = () => new Date(),
} = {}) {
  async function load(input: ActivityInput, operation: string) {
    const started = performance.now();
    const bundle = await weather(input);
    const coordinates = {
      latitude: roundCoordinate(input.lat, 4),
      longitude: roundCoordinate(input.lon, 4),
    };
    const { timezone, timezoneAbbreviation, utcOffsetSeconds, elevation } = bundle.location;
    const local = localClock(input.now ?? clock(), utcOffsetSeconds);
    const profile = activityProfiles[input.activity];
    const durationHours = input.durationHours ?? profile.defaultDurationHours;
    const activity = {
      id: input.activity,
      label: profile.label,
      iconKey: profile.iconKey,
      durationHours,
    };
    const { source, attribution, fetchedAt, cached, stale } = bundle.meta;
    const meta = { source, attribution, fetchedAt, cached, stale, ...local };
    const location = {
      ...coordinates,
      timezone,
      timezoneAbbreviation,
      utcOffsetSeconds,
      elevation,
    };
    const units = unitsFor(input.unit);
    const end = addDays(local.localDate, 6);
    function validateDate(date: string) {
      if (date < local.localDate || date > end)
        throw new AppError(
          'VALIDATION_ERROR',
          'Date must be between ' + local.localDate + ' and ' + end + ' for this location',
        );
    }
    function calculate(date: string, requestedHours?: PlanInput['requestedHours']) {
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
          reasons: buildReasons(w.hours, profile, input.unit),
          metrics: aggregateMetrics(w.hours, input.unit),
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
          headline: planHeadline(best, reason, hours, profile, input.unit),
          bestWindow,
          noWindowReason: reason,
          confidence: bestWindow?.confidence ?? ('low' as const),
          horizonNote: dayOffset >= scoringRules.horizonNoteDays ? horizonNote : null,
          hazards,
          officialWarningsReminder: hasOfficialWarnings(hazards),
        },
      };
    }
    const announce = () =>
      logger.info(
        {
          operation,
          activity: input.activity,
          cache: stale ? 'STALE' : cached ? 'HIT' : 'MISS',
          latencyMs: Math.round(performance.now() - started),
        },
        'Activity plan completed',
      );
    return { local, validateDate, calculate, announce, activity, profile, location, meta, units };
  }

  async function getActivityPlan(input: PlanInput) {
    const planner = await load(input, 'day');
    const { local, validateDate, calculate, announce, activity, profile, location, meta, units } =
      planner;
    try {
      const date = input.date ?? local.localDate;
      validateDate(date);
      const day = calculate(date, input.requestedHours);
      const { hours, ...result } = day;
      const outlook = input.outlook
        ? Array.from({ length: 7 }, (_, i) => {
            const candidate = i === day.dayOffset ? day : calculate(addDays(local.localDate, i));
            const { summary } = candidate;
            return {
              date: candidate.date,
              weekday: candidate.weekday,
              relativeLabel: candidate.relativeLabel,
              bestScore: summary.score,
              bestLabel: summary.label,
              bestWindow: summary.bestWindow
                ? { start: summary.bestWindow.start, end: summary.bestWindow.end }
                : null,
              confidence: summary.confidence,
            };
          })
        : undefined;
      return {
        ...result,
        activity,
        location,
        unit: input.unit,
        units,
        meta,
        disclaimer: activityDisclaimer,
        blocks: activityBlocks(hours, profile).map(({ hours: rows, ...block }) => ({
          ...block,
          ...labelFor(block.score),
          reasons: block.eligible ? buildReasons(rows, profile, input.unit, 1) : [],
          metrics: aggregateMetrics(rows, input.unit),
        })),
        hours: hours.map(({ raw, ...hour }) => ({
          ...hour,
          temperature: convertTemperature(raw.temperature, input.unit),
          feelsLike: convertTemperature(raw.feelsLike, input.unit),
          rainChance: raw.precipitationProbability,
          rainMm: roundOne(raw.precipitation),
          windSpeed: roundOne(raw.windSpeed),
          windGusts: roundOne(raw.windGusts),
          uvIndex: roundOne(raw.uvIndex),
          humidity: raw.humidity,
          visibilityKm: roundOne(raw.visibilityKm),
          condition: raw.condition.label,
        })),
        ...(outlook ? { outlook } : {}),
        rules: {
          rulesVersion: ACTIVITY_RULES_VERSION,
          weights: Object.entries(profile.weights).map(([factor, weight]) => ({
            factor,
            label: factorLabels[factor as keyof typeof factorLabels],
            weight,
          })),
          idealTemperature: {
            min: convertTemperature(profile.temperature[1], input.unit),
            max: convertTemperature(profile.temperature[2], input.unit),
          },
          daylight: profile.daylight,
          hours: profile.hours,
          windowFormula,
          bands: suitabilityBands,
        },
      };
    } finally {
      announce();
    }
  }
  async function getBestWindowsAcrossDays(
    input: ActivityInput & { startDate: string; endDate: string },
  ) {
    const { calculate, validateDate, announce, activity, location, meta, units } = await load(
      input,
      'range',
    );
    try {
      validateDate(input.startDate);
      validateDate(input.endDate);
      const length = daysBetweenInclusive(input.startDate, input.endDate);
      if (length < 1 || length > 7)
        throw new AppError('VALIDATION_ERROR', 'Select between one and seven forecast days');
      const days = Array.from({ length }, (_, i) => calculate(addDays(input.startDate, i)));
      const top = days
        .flatMap((day) =>
          day.windows.map((window) => ({ ...window, date: day.date, weekday: day.weekday })),
        )
        .sort(
          (a, b) =>
            b.score - a.score || a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
        )
        .slice(0, 3);
      const warnings = days.flatMap((day) =>
        (['thunderstorm', 'heavyRain', 'strongGusts'] as const)
          .filter((type) => day.summary.hazards[type])
          .map((type) => ({ date: day.date, type })),
      );
      return {
        activity,
        location,
        meta,
        units,
        days,
        top,
        warnings,
        horizonNote: days.some((day) => day.summary.horizonNote !== null) ? horizonNote : null,
      };
    } finally {
      announce();
    }
  }
  return { getActivityPlan, getBestWindowsAcrossDays };
}
export const { getActivityPlan, getBestWindowsAcrossDays } = createActivityPlanService();
export type ActivityPlan = Awaited<ReturnType<typeof getActivityPlan>>;
