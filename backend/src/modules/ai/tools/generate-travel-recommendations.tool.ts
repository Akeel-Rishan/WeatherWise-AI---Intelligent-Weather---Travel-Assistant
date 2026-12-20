import { z } from 'zod';
import { AppError } from '../../../utils/AppError.js';
import { recognizeActivity, activityIds } from '../../activities/activity-profiles.js';
import { activityToolNote } from '../../activities/activity.types.js';
import { preferenceIds, tripTypeIds } from '../../travel/config/trip-types.js';
import { getTripPlan } from '../../travel/plan.service.js';
import { getLocalClock } from '../../weather/weather.service.js';
import { parseWhen, forecastGrammar } from '../lib/when-parser.js';
import { locationFailure } from '../lib/location-ref.js';
import { locationRef, textField } from './schemas.js';
import { defineTool } from './registry.js';
import { fail } from './types.js';
import { resolveWeatherLocation, weatherInput, weatherResult } from './weather-context.js';

const activities = z
  .array(
    z
      .string()
      .trim()
      .max(40)
      .refine((s) => Boolean(recognizeActivity(s)), 'Use a catalog activity'),
  )
  .max(4)
  .default([])
  .describe(
    'Up to four catalog activity IDs or common synonyms. IDs: ' +
      activityIds.join(', ') +
      '. Soccer means football, trek means hiking, jogging means running.',
  );
const schema = z.strictObject({
  location: locationRef,
  tripType: z
    .enum(tripTypeIds)
    .default('sightseeing')
    .describe(
      'Trip type. Family trip means family_vacation, beach means beach_holiday, hike means hiking_trip, work means business_travel, driving means road_trip.',
    ),
  activities,
  preferences: z
    .array(z.enum(preferenceIds))
    .max(5)
    .default([])
    .describe('Optional preferences, for example carry_light or avoid_rain.'),
  when: textField(64, 'Local start or range. ' + forecastGrammar).default('tomorrow'),
  days: z
    .number()
    .int()
    .min(1)
    .max(7)
    .default(3)
    .describe('Days for a single start date. A period already defines the length.'),
  includeTravelDays: z
    .boolean()
    .default(false)
    .describe('Reserve arrival and return slots when true.'),
});

export const generateTravelRecommendationsTool = defineTool({
  name: 'generateTravelRecommendations',
  description:
    'Build a deterministic weather-aware trip itinerary and packing checklist from one local forecast.',
  inputSchema: schema,
  async handler(
    { location, tripType, activities, preferences, when, days, includeTravelDays },
    ctx,
  ) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const input = weatherInput(place.location, ctx);
    const now = ctx.now();
    const clock = await getLocalClock(input.lat, input.lon, () => now);
    const parsed = parseWhen(when, { localToday: clock.localDate, mode: 'forecast' });
    if ('ok' in parsed)
      return !parsed.ok && parsed.error.code === 'DATE_OUT_OF_RANGE' && parsed.error.validRange
        ? fail(
            'DATE_OUT_OF_RANGE',
            'Trip dates must fall between ' +
              parsed.error.validRange.from +
              ' and ' +
              parsed.error.validRange.to +
              ' for this destination. Choose fewer days or an earlier start.',
            { validRange: parsed.error.validRange },
          )
        : parsed;
    const period =
      parsed.startDate !== parsed.endDate || /weekend|next_[357]_days|\.\./i.test(when);
    const target = {
      name: place.location.name.text,
      latitude: input.lat,
      longitude: input.lon,
      admin1: place.location.admin1?.text,
      country: place.location.country?.text,
      countryCode: place.location.countryCode ?? undefined,
    };
    try {
      ctx.signal?.throwIfAborted();
      const plan = await getTripPlan({
        destination: target,
        tripType,
        activities: activities.flatMap((s) => recognizeActivity(s) ?? []),
        preferences,
        ...(period ? { when } : { startDate: parsed.startDate, days }),
        unit: ctx.unit,
        includeTravelDays,
        now,
      });
      const packing = plan.packing.groups.flatMap((g) => g.items);
      const essentials = packing.filter((i) => i.priority === 'essential');
      return weatherResult(
        {
          trip: plan.trip,
          unit: plan.unit,
          days: plan.days.map((day) => ({
            day: day.day,
            weekday: day.weekday,
            date: day.date,
            relativeLabel: day.relativeLabel,
            high: day.high,
            low: day.low,
            rainChanceMax: day.rainChanceMax,
            condition: day.condition?.label ?? null,
            tags: day.tags,
            slots: Object.fromEntries(
              Object.entries(day.slots).map(([key, slot]) => [
                key,
                {
                  mode: slot.mode,
                  score: slot.score,
                  note: slot.travelNote ?? slot.reasons[0] ?? null,
                  ideas: slot.suggestions.slice(0, 2).map((s) => s.text),
                },
              ]),
            ),
          })),
          highlights: plan.highlights.map(
            ({ activity, activityId, date, weekday, start, end, score }) => ({
              activity,
              activityId,
              date,
              weekday,
              start,
              end,
              score,
            }),
          ),
          packing: {
            essential: essentials.map(
              (i) => i.label + (i.quantityHint ? ' ' + i.quantityHint : ''),
            ),
            recommended: packing.filter((i) => i.priority === 'recommended').map((i) => i.label),
            optional: packing.filter((i) => i.priority === 'optional').map((i) => i.label),
          },
          whyItems: essentials.slice(0, 3).map(({ label, reason }) => ({ label, reason })),
          rain: {
            level: plan.rainPreparation.level,
            peakChance: plan.rainPreparation.peakChance,
            peakWeekday: plan.rainPreparation.peakWeekday,
            tips: plan.rainPreparation.tips,
          },
          considerations: plan.considerations.slice(0, 5).map((c) => c.text),
          alternatives: plan.alternatives.slice(0, 3).map((a) => a.text),
          warnings: plan.warnings,
          horizonNote: plan.horizonNote,
          disclaimer: plan.disclaimer,
        },
        place,
        clock,
        plan.meta,
        plan.units,
        [activityToolNote, "Suggestions are activity types; specific venues aren't included."],
      );
    } catch (error) {
      if (error instanceof AppError && error.code === 'VALIDATION_ERROR') {
        const details = z
          .array(z.object({ from: z.string(), to: z.string() }))
          .safeParse(error.details).data?.[0];
        return fail(
          details ? 'DATE_OUT_OF_RANGE' : 'INVALID_ARGUMENTS',
          error.message + (details ? ' Choose fewer days or an earlier start.' : ''),
          { validRange: details },
        );
      }
      throw error;
    }
  },
  *degrade(result) {
    const days = result.data.days.map((day) => ({
      ...day,
      slots: Object.fromEntries(
        Object.entries(day.slots).map(([id, slot]) => [id, { ...slot, note: null }]),
      ),
    }));
    let data = { ...result.data, days };
    yield { ...result, data };
    data = { ...data, alternatives: [] };
    yield { ...result, data };
    data = { ...data, packing: { ...data.packing, optional: [] } };
    yield { ...result, data };
    yield {
      ...result,
      data: {
        ...data,
        days: days.map((day) => ({
          ...day,
          slots: Object.fromEntries(
            Object.entries(day.slots).map(([id, slot]) => [
              id,
              { ...slot, ideas: slot.ideas.slice(0, 1) },
            ]),
          ),
        })),
      },
    };
  },
});
