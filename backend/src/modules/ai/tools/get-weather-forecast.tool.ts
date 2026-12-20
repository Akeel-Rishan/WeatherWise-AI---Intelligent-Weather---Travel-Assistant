import { clockInTimeZone, daysBetweenInclusive } from '../../weather/lib/time.js';
import { getDaily } from '../../weather/weather.service.js';
import { compactDay } from '../lib/compact.js';
import { locationFailure } from '../lib/location-ref.js';
import { parseWhen, validateWhen } from '../lib/when-parser.js';
import { defineTool } from './registry.js';
import { toolSchemas } from './schemas.js';
import { fail } from './types.js';
import { resolveWeatherLocation, weatherInput, weatherResult } from './weather-context.js';

export const getWeatherForecastTool = defineTool({
  name: 'getWeatherForecast',
  description:
    'Get daily conditions, highs, lows and rain in the next seven local days. The default is five days. Pass a place name, here, or known coordinates. Use getHistoricalWeather for past dates.',
  inputSchema: toolSchemas.getWeatherForecast,
  async handler({ location, when }, ctx) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const data = await getDaily({ ...weatherInput(place.location, ctx), days: 7 });
    const clock = clockInTimeZone(ctx.now(), data.location.timezone);
    const range = parseWhen(when, { localToday: clock.localDate, mode: 'forecast' });
    if ('ok' in range) return range;
    const invalid = validateWhen(range, clock.localDate, { mode: 'forecast', maxDays: 7 });
    if (invalid) return invalid;
    const days = data.daily
      .filter((day) => day.date >= range.startDate && day.date <= range.endDate)
      .map((day) => compactDay(day, clock.localDate));
    if (!days.length)
      return fail('UPSTREAM_UNAVAILABLE', 'Forecast readings for this period are not available.', {
        retryable: true,
      });
    const notes =
      days.length < daysBetweenInclusive(range.startDate, range.endDate)
        ? ['Some requested dates are missing from the provider forecast.']
        : [];
    return weatherResult({ days }, place, clock, data.meta, data.meta.units, notes);
  },
  *degrade(result) {
    const days = result.data.days.map(
      ({ date, weekday, relativeLabel, high, low, condition, rainChanceMax, rainTotalMm }) => ({
        date,
        weekday,
        relativeLabel,
        high,
        low,
        condition,
        rainChanceMax,
        rainTotalMm,
      }),
    );
    for (let count = days.length; count > 0; count--)
      yield {
        ...result,
        data: { days: days.slice(0, count) },
        notes: [
          ...(result.notes ?? []),
          'Forecast details or later days omitted to fit the tool output budget.',
        ],
      };
  },
});
