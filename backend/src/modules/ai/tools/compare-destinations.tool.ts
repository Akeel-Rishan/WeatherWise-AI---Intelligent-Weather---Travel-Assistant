import { z } from 'zod';
import { AppError } from '../../../utils/AppError.js';
import { activityIds } from '../../activities/activity-profiles.js';
import { activityDisclaimer, activityToolNote } from '../../activities/activity.types.js';
import {
  compareDestinations,
  duplicateDestination,
  limitConcurrency,
} from '../../destinations/compare.service.js';
import { clockInTimeZone } from '../../weather/lib/time.js';
import { sanitizeUntrustedText } from '../lib/sanitize.js';
import { forecastGrammar } from '../lib/when-parser.js';
import { defineTool } from './registry.js';
import { textField } from './schemas.js';
import { fail } from './types.js';
import { resolveWeatherLocation } from './weather-context.js';

const args = z.strictObject({
  places: z
    .array(
      textField(
        120,
        'Place name with optional regional hint, here, or latitude and longitude separated by a comma.',
      ),
    )
    .min(2)
    .max(5)
    .describe('Two to five places in the requested order. The first determines the local dates.'),
  activity: z
    .enum(activityIds)
    .default('sightseeing')
    .describe(
      'Catalog activity. Travelling, trip, and visit mean sightseeing. Jogging means running, soccer means football, and biking means cycling.',
    ),
  when: textField(64, 'Shared date or forecast period. ' + forecastGrammar).default('next_3_days'),
  durationHours: z
    .number()
    .int()
    .min(1)
    .max(6)
    .optional()
    .describe('Optional duration in local hours.'),
});
const resolve = limitConcurrency(3);

export const compareDestinationsTool = defineTool({
  name: 'compareDestinations',
  description:
    'Rank two to five destinations on identical dates using deterministic outdoor activity scores.',
  inputSchema: args,
  async handler({ places, activity, when, durationHours }, ctx) {
    const results = await Promise.all(
      places.map((place) =>
        resolve(async () => {
          ctx.signal?.throwIfAborted();
          const choice = ctx.locationChoice;
          if (
            choice &&
            [choice.name.text, choice.displayName.text].some(
              (name) => name.toLowerCase() === place.toLowerCase(),
            )
          )
            return { status: 'resolved' as const, location: choice };
          return resolveWeatherLocation({ query: place }, ctx);
        }),
      ),
    );
    for (const [index, result] of results.entries()) {
      const name = sanitizeUntrustedText(places[index]).text;
      if (result.status === 'ambiguous')
        return fail(
          'NEEDS_CLARIFICATION',
          "Multiple places match '" + name + "'. Ask which one before comparing.",
          {
            candidates: result.candidates,
            ambiguousFor: name,
          },
        );
      if (result.status === 'no_default')
        return fail(
          'NEEDS_CLARIFICATION',
          'Choose a location in the app or name the location you mean by ' + name + '.',
          { ambiguousFor: name },
        );
      if (result.status === 'not_found')
        return fail('LOCATION_NOT_FOUND', "No matching location was found for '" + name + "'.");
    }
    const resolved = results.flatMap((result) =>
      result.status === 'resolved' ? [result.location] : [],
    );
    const destinations = resolved.map((place) => ({
      name: place.name.text,
      latitude: place.latitude,
      longitude: place.longitude,
      admin1: place.admin1?.text,
      country: place.country?.text,
      countryCode: place.countryCode ?? undefined,
    }));
    const duplicate = duplicateDestination(destinations);
    if (duplicate) return fail('INVALID_ARGUMENTS', duplicate.message);
    const now = ctx.now();
    try {
      const comparison = await compareDestinations({
        destinations,
        activity,
        when,
        durationHours,
        unit: ctx.unit,
        now,
      });
      const byIndex = (index: number) => resolved[index];
      const first = comparison.destinations.find((d) => d.index === 0);
      const local = first?.timezone ? clockInTimeZone(now, first.timezone) : null;
      const winner = comparison.winner;
      const leader = winner && winner.strength !== 'tie' ? byIndex(winner.index) : undefined;
      const firstTime = first?.fetchedAt ?? undefined;
      return {
        ok: true as const,
        data: {
          activity: comparison.activity,
          range: comparison.range,
          unit: comparison.unit,
          destinations: comparison.destinations.map((d) => ({
            index: d.index,
            name: byIndex(d.index).name,
            place: byIndex(d.index),
            rank: d.rank,
            tripScore: d.tripScore,
            label: d.label,
            labelText: d.labelText,
            status: d.status,
            avgTemp: d.status === 'ok' ? d.metrics.temperature.avg : null,
            rainPeak: d.status === 'ok' ? d.metrics.rainChance.peak : null,
            humidityAvg: d.status === 'ok' ? d.metrics.humidity.avg : null,
            windAvg: d.status === 'ok' ? d.metrics.wind.avg : null,
            bestDay: d.bestDay,
            hazards: Object.entries(d.hazards)
              .filter(([, dates]) => dates.length)
              .map(([risk]) => risk),
            reasonLimiting: d.limiting[0]?.text,
            reasonHelping: d.helping[0]?.text,
            driverMetrics:
              d.status === 'ok'
                ? { uvMax: d.metrics.uv.max, visibilityMin: d.metrics.visibility.min }
                : undefined,
          })),
          winner: winner ? { ...winner, name: byIndex(winner.index).name } : null,
          leader: comparison.leader,
          tradeoffs: comparison.tradeoffs.map((t) => t.text),
          dayScores:
            comparison.range.days <= 4
              ? comparison.dayMatrix.map((day) => ({
                  weekday: day.weekday,
                  date: day.date,
                  scores: Object.fromEntries(
                    day.cells.map((c) => [byIndex(c.destinationIndex).name.text, c.score]),
                  ),
                }))
              : undefined,
          notes: comparison.notes,
          horizonNote: comparison.horizonNote,
          disclaimer: activityDisclaimer,
          officialWarningsReminder: comparison.destinations.some((d) => d.officialWarningsReminder),
        },
        meta: {
          sources: ['Open-Meteo'],
          fetchedAt: firstTime,
          stale: comparison.meta.anyStale,
          units: comparison.units,
          localDate: local?.localDate,
          localTime: local?.localTime,
          timezone: first?.timezone ?? undefined,
          location: leader,
        },
        notes: [activityToolNote],
      };
    } catch (error) {
      if (error instanceof AppError && error.code === 'VALIDATION_ERROR')
        return fail(
          error.message.includes('outside the forecast window')
            ? 'DATE_OUT_OF_RANGE'
            : 'INVALID_ARGUMENTS',
          error.message,
        );
      if (error instanceof AppError && error.code === 'UPSTREAM_ERROR')
        return fail('UPSTREAM_UNAVAILABLE', error.message, { retryable: true });
      throw error;
    }
  },
  *degrade(result) {
    const compact = { ...result.data, dayScores: undefined };
    yield { ...result, data: compact };
    yield {
      ...result,
      data: {
        ...compact,
        destinations: compact.destinations.map((d) => ({
          ...d,
          reasonLimiting: undefined,
          reasonHelping: undefined,
        })),
      },
    };
  },
});
