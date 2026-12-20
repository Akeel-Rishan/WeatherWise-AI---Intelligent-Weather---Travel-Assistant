import { env } from '../../../config/env.js';
import { getHistorical } from '../../weather/historical.service.js';
import { clockInTimeZone } from '../../weather/lib/time.js';
import { getLocalClock } from '../../weather/weather.service.js';
import { compactStats, roundValue } from '../lib/compact.js';
import { locationFailure } from '../lib/location-ref.js';
import { parseWhen, validateWhen } from '../lib/when-parser.js';
import { defineTool } from './registry.js';
import { toolSchemas } from './schemas.js';
import { resolveWeatherLocation, weatherInput, weatherResult } from './weather-context.js';

export const getHistoricalWeatherTool = defineTool({
  name: 'getHistoricalWeather',
  description:
    'Get a deterministic summary and statistics for completed local dates. Short ranges include daily rows. Use getWeatherForecast for today or future dates.',
  inputSchema: toolSchemas.getHistoricalWeather,
  async handler({ location, when }, ctx) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const input = weatherInput(place.location, ctx);
    const clock = place.location.timezone
      ? clockInTimeZone(ctx.now(), place.location.timezone)
      : await getLocalClock(input.lat, input.lon, ctx.now);
    const range = parseWhen(when, { localToday: clock.localDate, mode: 'historical' });
    if ('ok' in range) return range;
    const invalid = validateWhen(range, clock.localDate, {
      mode: 'historical',
      minDate: env.HISTORICAL_MIN_DATE,
      maxDays: Math.min(366, env.HISTORICAL_MAX_RANGE_DAYS),
    });
    if (invalid) return invalid;
    ctx.signal?.throwIfAborted();
    const result = await getHistorical(
      { ...input, startDate: range.startDate, endDate: range.endDate },
      { now: ctx.now },
    );
    const { provisionalDays } = result.stats;
    const notes = provisionalDays
      ? ['The latest ' + provisionalDays + ' days are preliminary model data and may be revised.']
      : [];
    const daily =
      result.range.days <= 14
        ? result.daily.map((day) => ({
            date: day.date,
            high: roundValue(day.temperatureMax),
            low: roundValue(day.temperatureMin),
            rainMm: roundValue(day.precipitationSum),
          }))
        : undefined;
    return weatherResult(
      { range: result.range, summary: result.summary, stats: compactStats(result.stats), daily },
      place,
      clockInTimeZone(ctx.now(), result.location.timezone),
      result.meta,
      result.units,
      notes,
    );
  },
  *degrade(result) {
    yield {
      ...result,
      data: { ...result.data, daily: undefined },
      notes: [...(result.notes ?? []), 'Daily rows omitted to fit the tool output budget.'],
    };
  },
});
