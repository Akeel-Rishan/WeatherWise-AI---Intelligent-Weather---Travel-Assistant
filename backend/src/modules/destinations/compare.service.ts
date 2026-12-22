import { currentTime } from '../../lib/clock.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../utils/AppError.js';
import { ACTIVITY_RULES_VERSION, activityProfiles } from '../activities/activity-profiles.js';
import { activityDisclaimer, horizonNote } from '../activities/activity.types.js';
import { relative, scoreActivityDay } from '../activities/scoring/score-day.js';
import { labelFor } from '../activities/scoring/labels.js';
import { buildReasons, factorLabels } from '../activities/scoring/reasons.js';
import { factorNames } from '../activities/profile.schema.js';
import {
  addDays,
  clockInTimeZone,
  daysBetweenInclusive,
  getWeekdayShort,
} from '../weather/lib/time.js';
import { roundCoordinate } from '../weather/lib/coordinates.js';
import { unitsFor } from '../weather/lib/units.js';
import { getWeekHourly } from '../weather/weather.service.js';
import { compareBody } from './compare.schemas.js';
import type {
  CompareInput,
  Comparison,
  ComparisonPlace,
  Destination,
  ScoredDay,
} from './compare.types.js';
import { aggregateDestination, aggregateHazards } from './scoring/aggregate.js';
import { pairReasons } from './scoring/drivers.js';
import { comparisonHeadline } from './scoring/headline.js';
import { comparisonStrength, rankDestinations } from './scoring/rank.js';
import { bestIndexes, comparisonRows } from './scoring/rows.js';
import { collectTradeoffs } from './scoring/tradeoffs.js';
import { lowerConfidence, scoreTrip, TRIP_FORMULA } from './scoring/trip-score.js';
import { resolveComparisonRange, validateComparisonRange } from './scoring/validate-range.js';

export function destinationCell({
  latitude,
  longitude,
}: Pick<ComparisonPlace, 'latitude' | 'longitude'>) {
  return (
    roundCoordinate(roundCoordinate(latitude, 4), 2) +
    ':' +
    roundCoordinate(roundCoordinate(longitude, 4), 2)
  );
}
export function duplicateDestination(places: ComparisonPlace[]) {
  const seen = new Map<string, ComparisonPlace>();
  for (const [index, place] of places.entries()) {
    const key = destinationCell(place);
    const prior = seen.get(key);
    if (prior)
      return {
        index,
        message: prior.name + " and '" + place.name + "' are the same place for forecasts.",
      };
    seen.set(key, place);
  }
  return null;
}
export function limitConcurrency(limit: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return async function schedule<T>(work: () => Promise<T>): Promise<T> {
    if (active >= limit) await new Promise<void>((resolve) => queue.push(resolve));
    else active++;
    try {
      return await work();
    } finally {
      const next = queue.shift();
      if (next) next();
      else active--;
    }
  };
}

const temporaryErrors = ['UPSTREAM_ERROR', 'UPSTREAM_TIMEOUT', 'SERVICE_UNAVAILABLE'];
const unavailable = { code: 'UPSTREAM_ERROR', message: 'Weather data unavailable.' };
export function createComparisonService({
  weather = getWeekHourly,
  clock = currentTime,
  concurrency = env.COMPARE_UPSTREAM_CONCURRENCY,
  maxDestinations = env.COMPARE_MAX_DESTINATIONS,
  tieMargin = env.COMPARE_TIE_MARGIN,
  clearMargin = env.COMPARE_CLEAR_MARGIN,
} = {}) {
  const schedule = limitConcurrency(concurrency);
  return async function compareDestinations(
    input: CompareInput & { now?: Date },
  ): Promise<Comparison> {
    const started = performance.now();
    const { now = clock(), ...request } = input;
    const { destinations: places, activity, unit, durationHours } = compareBody.parse(request);
    if (places.length > maxDestinations)
      throw AppError.validation([
        { path: 'destinations', message: 'Select at most ' + maxDestinations + ' destinations.' },
      ]);
    const duplicate = duplicateDestination(places);
    if (duplicate)
      throw new AppError('VALIDATION_ERROR', duplicate.message, [
        { path: 'destinations.' + duplicate.index, message: duplicate.message },
      ]);
    const profile = activityProfiles[activity];
    const duration = durationHours ?? profile.defaultDurationHours;
    const units = unitsFor(unit);
    const loaded = await Promise.all(
      places.map((place, index) =>
        schedule(async () => {
          try {
            const bundle = await weather({ lat: place.latitude, lon: place.longitude });
            const local = clockInTimeZone(now, bundle.location.timezone);
            return { place, index, bundle, local };
          } catch (error) {
            if (!(error instanceof AppError) || !temporaryErrors.includes(error.code)) throw error;
            return { place, index, bundle: null, local: null };
          }
        }),
      ),
    );
    try {
      const first = loaded[0];
      const available = loaded.flatMap((item) =>
        item.bundle && item.local ? [{ ...item, bundle: item.bundle, local: item.local }] : [],
      );
      const failure = (failed: { index: number; name: string; status: string }[]) =>
        new AppError(
          'UPSTREAM_ERROR',
          "Couldn't load weather for enough destinations to compare.",
          failed,
        );
      if (available.length < 2)
        throw failure(
          loaded
            .filter((item) => !item.bundle)
            .map(({ index, place }) => ({ index, name: place.name, status: 'unavailable' })),
        );
      const firstToday = first.local?.localDate ?? available[0].local.localDate;
      const range = resolveComparisonRange(request, firstToday);
      const availableWindow = validateComparisonRange(
        range,
        available.map(({ place, index, local }) => ({
          index,
          name: place.name,
          today: local.localDate,
        })),
      );
      const dates = Array.from({ length: range.days }, (_, i) => addDays(range.startDate, i));
      const dayPlans = new Map<number, ScoredDay[]>();
      const raw: Destination[] = loaded.map(({ place, index, bundle, local }) => {
        const plans =
          bundle && local
            ? dates.map((date) =>
                scoreActivityDay({ bundle, local, profile, durationHours: duration, unit, date }),
              )
            : [];
        dayPlans.set(index, plans);
        const summaries = plans.map(({ summary }) => summary);
        const trip = scoreTrip(
          plans.length ? summaries : dates.map(() => ({ score: null, confidence: 'low' })),
        );
        const days = plans.flatMap(({ date, weekday, summary }) =>
          summary.score === null ? [] : [{ date, weekday, score: summary.score }],
        );
        const hours = plans
          .flatMap(({ date, hours }) => hours.map((hour) => ({ ...hour, date })))
          .filter(({ eligible }) => eligible);
        const reasons = buildReasons(hours, profile, unit);
        return {
          ...place,
          index,
          admin1: place.admin1 ?? null,
          country: place.country ?? null,
          countryCode: place.countryCode ?? null,
          timezone: bundle?.location.timezone ?? null,
          status: !bundle ? 'unavailable' : trip.tripScore === null ? 'insufficient_data' : 'ok',
          error: bundle ? null : unavailable,
          rank: null,
          ...trip,
          ...labelFor(trip.tripScore),
          bestDay: [...days].sort((a, b) => b.score - a.score)[0] ?? null,
          worstDay: [...days].sort((a, b) => a.score - b.score)[0] ?? null,
          ...aggregateDestination(hours, unit),
          hazards: aggregateHazards(plans),
          officialWarningsReminder: summaries.some((s) => s.officialWarningsReminder),
          helping: reasons.filter(({ kind }) => kind === 'helping'),
          limiting: reasons.filter(({ kind }) => kind !== 'helping'),
          stale: bundle?.meta.stale ?? false,
          fetchedAt: bundle?.meta.fetchedAt ?? null,
        };
      });
      const destinations = rankDestinations(raw);
      const ranked = destinations.filter((d) => d.rank !== null);
      const [leader, runner] = ranked;
      if (!leader || !runner || leader.tripScore === null || runner.tripScore === null)
        throw failure(
          destinations
            .filter((d) => d.rank === null)
            .map(({ index, name, status }) => ({ index, name, status })),
        );
      const margin = leader.tripScore - runner.tripScore;
      const strength = comparisonStrength(margin, tieMargin, clearMargin);
      const winnerVs = ranked
        .slice(1)
        .map((d) => ({ index: d.index, reasons: pairReasons(leader, d, profile.weights, units) }));
      const notes: string[] = [];
      if (!first.local && request.when)
        notes.push(
          'The first destination is unavailable. The date preset uses ' +
            available[0].place.name +
            '’s local calendar.',
        );
      if (available.length < places.length)
        notes.push('The shared forecast window covers destinations with available weather.');
      if (available.some(({ local }) => dates.includes(local.localDate)))
        notes.push("Today's remaining hours only.");
      if (new Set(available.map(({ bundle }) => bundle.location.timezone)).size > 1)
        notes.push('Destinations in different time zones use their own local hours.');
      return {
        activity: {
          id: activity,
          label: profile.label,
          iconKey: profile.iconKey,
          durationHours: duration,
        },
        range,
        availableWindow,
        unit,
        units,
        destinations,
        ranking: ranked.map((d) => d.index),
        leader: leader.index,
        winner: {
          index: leader.index,
          name: leader.name,
          strength,
          margin,
          headline: comparisonHeadline(
            leader,
            runner,
            strength,
            profile.label,
            range,
            destinations,
          ),
          reasons: winnerVs[0]?.reasons ?? [],
          confidence: lowerConfidence(leader.confidence, runner.confidence),
        },
        winnerVs,
        tradeoffs: collectTradeoffs(leader, ranked.slice(1), profile.weights, units),
        rows: comparisonRows(destinations, units),
        dayMatrix: dates.map((date, i) => {
          const cells = destinations.map((d) => {
            const summary = dayPlans.get(d.index)?.[i]?.summary;
            const window = summary?.bestWindow;
            return {
              destinationIndex: d.index,
              score: summary?.score ?? null,
              label: summary?.label ?? ('insufficient_data' as const),
              labelText: summary?.labelText ?? 'Not enough data',
              bestWindow: window ? { start: window.start, end: window.end } : null,
              noWindowReason:
                summary?.noWindowReason ??
                (d.status === 'unavailable' ? unavailable.message : null),
              confidence: summary?.confidence ?? ('low' as const),
            };
          });
          return {
            date,
            weekday: getWeekdayShort(date),
            relativeLabel: relative(daysBetweenInclusive(firstToday, date) - 1),
            cells,
            bestIndexes: bestIndexes(
              cells.map((c) => ({ ...c, index: c.destinationIndex })),
              (c) => c.score,
              true,
            ),
          };
        }),
        notes,
        horizonNote: available.some(
          ({ local }) => daysBetweenInclusive(local.localDate, range.endDate) >= 4,
        )
          ? horizonNote
          : null,
        rules: {
          rulesVersion: ACTIVITY_RULES_VERSION,
          formula: TRIP_FORMULA,
          weights: factorNames.map((factor) => ({
            factor,
            label: factorLabels[factor],
            weight: profile.weights[factor],
          })),
          activityHours: profile.hours,
        },
        meta: {
          source: 'Open-Meteo',
          attribution: available[0].bundle.meta.attribution,
          generatedAt: now.toISOString(),
          anyStale: destinations.some((d) => d.stale),
        },
        disclaimer: activityDisclaimer,
      };
    } finally {
      logger.info(
        {
          operation: 'compare',
          activity,
          destinationCount: places.length,
          cache: loaded.map(({ bundle }) =>
            !bundle
              ? 'UNAVAILABLE'
              : bundle.meta.stale
                ? 'STALE'
                : bundle.meta.cached
                  ? 'HIT'
                  : 'MISS',
          ),
          latencyMs: Math.round(performance.now() - started),
        },
        'Destination comparison completed',
      );
    }
  };
}
export const compareDestinations = createComparisonService();
