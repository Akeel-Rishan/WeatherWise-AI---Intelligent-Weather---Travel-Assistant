import { z } from 'zod';
import { activityDisclaimer, activityToolNote } from '../../activities/activity.types.js';
import { activityIds, activityProfiles } from '../../activities/activity-profiles.js';
import { getActivityPlan, getBestWindowsAcrossDays } from '../../activities/plan.service.js';
import { getLocalClock } from '../../weather/weather.service.js';
import { activityDayAndHours } from '../lib/activity-time.js';
import { locationFailure } from '../lib/location-ref.js';
import { parseWhen, validateWhen, forecastGrammar } from '../lib/when-parser.js';
import { defineTool } from './registry.js';
import { locationRef, textField } from './schemas.js';
import { fail } from './types.js';
import { resolveWeatherLocation, weatherInput, weatherResult } from './weather-context.js';

const activity = z
  .enum(activityIds)
  .describe(
    'Activity ID. ' +
      activityIds
        .map(
          (id) =>
            id +
            ' (' +
            [activityProfiles[id].label, ...activityProfiles[id].synonyms].join(', ') +
            ')',
        )
        .join('; ') +
      '.',
  );
const whenField = textField(
  64,
  'Local forecast date or period. ' +
    forecastGrammar +
    '. A single day may include morning, afternoon, evening, or tonight.',
);
const single = z.strictObject({
  location: locationRef,
  activity,
  when: whenField.default('today'),
});
const multiple = z.strictObject({
  location: locationRef,
  activity,
  when: whenField.default('next_5_days'),
  durationHours: z
    .number()
    .int()
    .min(1)
    .max(6)
    .describe('Optional activity duration in hours, one to six.')
    .optional(),
});
const notes = [activityToolNote];

export const calculateActivityScoreTool = defineTool({
  name: 'calculateActivityScore',
  description:
    'Score local outdoor activity windows for one date using the deterministic planner. For multiple days use findBestTimeWindow.',
  inputSchema: single,
  async handler({ location, activity, when }, ctx) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const input = weatherInput(place.location, ctx);
    const clock = await getLocalClock(input.lat, input.lon, ctx.now);
    const { date, range } = activityDayAndHours(when);
    const parsed = parseWhen(date, { localToday: clock.localDate, mode: 'forecast' });
    if ('ok' in parsed) return parsed;
    if (parsed.startDate !== parsed.endDate)
      return fail('INVALID_ARGUMENTS', 'Use findBestTimeWindow for several days');
    const invalid = validateWhen(parsed, clock.localDate, { mode: 'forecast', maxDays: 1 });
    if (invalid) return invalid;
    ctx.signal?.throwIfAborted();
    const plan = await getActivityPlan({
      ...input,
      activity,
      date: parsed.startDate,
      outlook: false,
      requestedHours: range,
      now: ctx.now(),
    });
    const {
      score,
      label,
      bestWindow,
      hazards,
      officialWarningsReminder,
      confidence,
      horizonNote,
      noWindowReason,
    } = plan.summary;
    return weatherResult(
      {
        activity: plan.activity,
        date: plan.date,
        weekday: plan.weekday,
        relativeLabel: plan.relativeLabel,
        score,
        label,
        bestWindow: bestWindow
          ? {
              start: bestWindow.start,
              end: bestWindow.end,
              score: bestWindow.score,
              label: bestWindow.label,
              metrics: {
                rainChanceMax: bestWindow.metrics.rainChanceMax,
                rainMm: bestWindow.metrics.rainMm,
                feelsLikeMin: bestWindow.metrics.feelsLikeMin,
                feelsLikeMax: bestWindow.metrics.feelsLikeMax,
                windMax: bestWindow.metrics.windMax,
                gustMax: bestWindow.metrics.gustMax,
                uvMax: bestWindow.metrics.uvMax,
                humidityMax: bestWindow.metrics.humidityMax,
              },
              reasons: bestWindow.reasons.slice(0, 2).map((reason) => reason.text),
            }
          : null,
        blocks: plan.blocks.map((block) => ({
          time: block.start + '-' + block.end,
          score: block.score,
          label: block.label,
          note:
            block.reasons.find((reason) => reason.kind === 'limiting')?.text ??
            block.ineligibleReason,
          metrics: block.score === null ? undefined : block.metrics,
        })),
        hazards,
        officialWarningsReminder,
        confidence,
        horizonNote,
        noWindowReason,
        disclaimer: activityDisclaimer,
      },
      place,
      clock,
      plan.meta,
      plan.units,
      notes,
    );
  },
  *degrade(result) {
    yield {
      ...result,
      data: {
        ...result.data,
        blocks: result.data.blocks.filter((block) => block.score !== null).slice(0, 4),
      },
    };
  },
});
export const findBestTimeWindowTool = defineTool({
  name: 'findBestTimeWindow',
  description:
    'Compare best outdoor activity windows over one to seven local forecast days using the deterministic planner.',
  inputSchema: multiple,
  async handler({ location, activity, when, durationHours }, ctx) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const input = weatherInput(place.location, ctx);
    const clock = await getLocalClock(input.lat, input.lon, ctx.now);
    const range = parseWhen(when, { localToday: clock.localDate, mode: 'forecast' });
    if ('ok' in range) return range;
    const invalid = validateWhen(range, clock.localDate, { mode: 'forecast', maxDays: 7 });
    if (invalid) return invalid;
    ctx.signal?.throwIfAborted();
    const plan = await getBestWindowsAcrossDays({
      ...input,
      activity,
      startDate: range.startDate,
      endDate: range.endDate,
      durationHours,
      now: ctx.now(),
    });
    return weatherResult(
      {
        activity: plan.activity,
        durationHours: plan.activity.durationHours,
        days: plan.days.map(({ date, weekday, relativeLabel, summary }) => ({
          date,
          weekday,
          relativeLabel,
          confidence: summary.confidence,
          bestWindow: summary.bestWindow
            ? {
                start: summary.bestWindow.start,
                end: summary.bestWindow.end,
                score: summary.bestWindow.score,
                label: summary.bestWindow.label,
              }
            : null,
        })),
        top: plan.top.map(({ date, weekday, start, end, score, label, reasons, metrics }) => ({
          date,
          weekday,
          start,
          end,
          score,
          label,
          metrics,
          reasons: reasons.slice(0, 2).map((reason) => reason.text),
        })),
        warnings: plan.warnings,
        horizonNote: plan.horizonNote,
        disclaimer: activityDisclaimer,
      },
      place,
      clock,
      plan.meta,
      plan.units,
      notes,
    );
  },
  *degrade(result) {
    yield {
      ...result,
      data: {
        ...result.data,
        top: result.data.top.map((window) => ({ ...window, reasons: window.reasons.slice(0, 1) })),
      },
    };
  },
});
