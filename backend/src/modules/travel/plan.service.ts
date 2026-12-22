import { currentTime } from '../../lib/clock.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { activityProfiles, ACTIVITY_RULES_VERSION } from '../activities/activity-profiles.js';
import { activityDisclaimer, horizonNote, windowFormula } from '../activities/activity.types.js';
import { getWeekHourly } from '../weather/weather.service.js';
import { addDays, clockInTimeZone, daysBetweenInclusive } from '../weather/lib/time.js';
import { unitsFor } from '../weather/lib/units.js';
import { tripBody } from './trip.schemas.js';
import type { TripInput, TripPlan } from './trip.types.js';
import { tripTypes, TRIP_RULES_VERSION } from './config/trip-types.js';
import { limits, slotHours } from './config/slots.js';
import './config/validate-config.js';
import { buildTripDay } from './engine/day.js';
import { tagDays, buildHighlights } from './engine/highlights.js';
import { travelDates, tripRange, windowFor } from './engine/range.js';
import { buildTripFacts } from './engine/trip-facts.js';
import { evaluatePacking } from './packing/evaluate.js';
import { groupPacking } from './packing/group.js';
import { rainPreparation } from './advice/rain.js';
import { considerationsFor } from './advice/considerations.js';
import { alternativesFor } from './advice/alternatives.js';

export function createTripService({
  weather = getWeekHourly,
  clock = currentTime,
  maxDays = env.TRIP_MAX_DAYS,
  maxActivities = env.TRIP_MAX_ACTIVITIES,
} = {}) {
  async function getTravelWindow(lat: number, lon: number, now = clock()) {
    const { location } = await weather({ lat, lon });
    const { timezone } = location;
    const { localDate } = clockInTimeZone(now, timezone);
    return {
      timezone,
      localDate,
      dates: travelDates(localDate),
      maxDays,
      maxActivities,
      tripTypes: Object.entries(tripTypes).map(([id, profile]) => ({
        id,
        label: profile.label,
        iconKey: profile.iconKey,
        defaults: profile.defaults.slice(0, maxActivities),
      })),
    };
  }
  async function getTripPlan({
    now = clock(),
    ...request
  }: TripInput & { now?: Date }): Promise<TripPlan> {
    const started = performance.now();
    const input = tripBody.parse(request);
    const profile = tripTypes[input.tripType];
    const activitiesDefaulted = input.activities.length === 0;
    const activities = activitiesDefaulted
      ? profile.defaults.slice(0, maxActivities)
      : [...new Set(input.activities)].sort();
    if (input.activities.length > maxActivities)
      throw AppError.validation([
        { path: 'activities', message: 'Select at most ' + maxActivities + ' activities.' },
      ]);
    const { destination: place, unit } = input;
    const bundle = await weather({ lat: place.latitude, lon: place.longitude });
    const { timezone, timezoneAbbreviation, utcOffsetSeconds, elevation } = bundle.location;
    const local = clockInTimeZone(now, timezone);
    const range = tripRange(input, local.localDate, maxDays);
    const dates = Array.from({ length: range.days }, (_, i) => addDays(range.startDate, i));
    const days = dates.map((date, index) =>
      buildTripDay({ bundle, local, date, index, total: dates.length, activities, input }),
    );
    tagDays(days);
    const horizon = daysBetweenInclusive(local.localDate, range.endDate) >= 4 ? horizonNote : null;
    const facts = buildTripFacts(days, { ...input, activities }, elevation);
    const { items, carryLightApplied } = evaluatePacking(facts, unit);
    const advice = considerationsFor(days, facts, unit, horizon);
    const notes = [
      "Specific attractions and venues aren't included; suggestions are activity types.",
    ];
    if (dates.includes(local.localDate)) notes.push("Today's remaining hours only.");
    if (!days.some((d) => d.hours.length))
      notes.push(
        days.every(({ day }) => Object.values(day.slots).every((slot) => slot.mode === 'passed'))
          ? 'The activity slots for these dates have already passed.'
          : 'The forecast has insufficient readings for the selected dates.',
      );
    logger.info(
      {
        operation: 'trip-plan',
        tripType: input.tripType,
        days: range.days,
        cache: bundle.meta.stale ? 'STALE' : bundle.meta.cached ? 'HIT' : 'MISS',
        latencyMs: Math.round(performance.now() - started),
      },
      'Travel plan completed',
    );
    const { source, attribution, fetchedAt, cached, stale } = bundle.meta;
    return {
      destination: {
        ...place,
        admin1: place.admin1 ?? null,
        country: place.country ?? null,
        countryCode: place.countryCode ?? null,
        timezone,
        timezoneAbbreviation,
        utcOffsetSeconds,
        elevation,
      },
      trip: {
        ...range,
        tripType: { id: input.tripType, label: profile.label },
        activities: activities.map((id) => ({
          id,
          label: activityProfiles[id].label,
          iconKey: activityProfiles[id].iconKey,
        })),
        activitiesDefaulted,
        preferences: [...new Set(input.preferences)].sort(),
        includeTravelDays: input.includeTravelDays,
      },
      availableWindow: windowFor(local.localDate),
      unit,
      units: unitsFor(unit),
      days: days.map((d) => d.day),
      highlights: buildHighlights(bundle, local, dates, activities, unit),
      packing: groupPacking(items, carryLightApplied),
      rainPreparation: rainPreparation(facts, days, items),
      ...advice,
      alternatives: alternativesFor(facts),
      horizonNote: horizon,
      notes,
      rules: {
        rulesVersion: ACTIVITY_RULES_VERSION,
        tripRulesVersion: TRIP_RULES_VERSION,
        slotHours: input.preferences.includes('early_riser')
          ? { ...slotHours, morning: { from: 5, to: 12 } }
          : slotHours,
        outdoorThreshold: input.preferences.includes('with_children')
          ? limits.childrenOutdoor
          : limits.outdoor,
        formulaNote: windowFormula,
      },
      meta: { source, attribution, fetchedAt, cached, stale, generatedAt: now.toISOString() },
      disclaimer: activityDisclaimer,
    };
  }
  return { getTripPlan, getTravelWindow };
}
export const { getTripPlan, getTravelWindow } = createTripService();
