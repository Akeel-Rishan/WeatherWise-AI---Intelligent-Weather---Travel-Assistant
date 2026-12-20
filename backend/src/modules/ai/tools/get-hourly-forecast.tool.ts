import { getHourly, getLocalClock } from '../../weather/weather.service.js';
import { compactHour, summarizeHours } from '../lib/compact.js';
import { locationFailure } from '../lib/location-ref.js';
import { parseWhen, validateWhen } from '../lib/when-parser.js';
import { defineTool } from './registry.js';
import { toolSchemas } from './schemas.js';
import { fail } from './types.js';
import { resolveWeatherLocation, weatherInput, weatherResult } from './weather-context.js';

export const getHourlyForecastTool = defineTool({
  name: 'getHourlyForecast',
  description:
    'Get hourly weather for one local day, today by default, optionally between local hours. Never guess coordinates. Use getWeatherForecast to cover multiple days.',
  inputSchema: toolSchemas.getHourlyForecast,
  async handler({ location, when, fromHour, toHour }, ctx) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const input = weatherInput(place.location, ctx);
    const clock = await getLocalClock(input.lat, input.lon, ctx.now);
    const range = parseWhen(when, { localToday: clock.localDate, mode: 'forecast' });
    if ('ok' in range) return range;
    const invalid = validateWhen(range, clock.localDate, { mode: 'forecast', maxDays: 1 });
    if (invalid) return invalid;
    const min =
      fromHour ?? (range.startDate === clock.localDate ? Number(clock.localTime.slice(0, 2)) : 0);
    const max = toHour ?? 23;
    if (min > max)
      return fail(
        'INVALID_ARGUMENTS',
        'toHour is before the starting hour. Provide an earlier fromHour or a later toHour.',
      );
    ctx.signal?.throwIfAborted();
    const data = await getHourly({ ...input, date: range.startDate, hours: 24 });
    const rows = data.hourly
      .filter((row) => {
        const hour = Number(row.time.slice(11, 13));
        return hour >= min && hour <= max;
      })
      .slice(0, 24)
      .map(compactHour);
    return weatherResult(
      { date: range.startDate, rows, summary: summarizeHours(rows) },
      place,
      clock,
      data.meta,
      data.meta.units,
    );
  },
  *degrade(result) {
    const original = result.data.rows;
    const compact = original.map(
      ({ time, temperature, feelsLike, rainChance, rainMm, condition, isDay }) => ({
        time,
        temperature,
        feelsLike,
        rainChance,
        rainMm,
        condition,
        isDay,
      }),
    );
    for (let stride = 1; stride <= Math.max(1, compact.length); stride *= 2) {
      const rows = compact.filter((_, index) => index % stride === 0);
      yield {
        ...result,
        data: { date: result.data.date, rows, summary: summarizeHours(rows) },
        notes: [
          ...(result.notes ?? []),
          stride === 1
            ? 'Optional hourly fields omitted to fit the output budget.'
            : 'Hourly rows sampled every ' +
              stride +
              ' hours. The summary covers returned rows only.',
        ],
      };
    }
  },
});
