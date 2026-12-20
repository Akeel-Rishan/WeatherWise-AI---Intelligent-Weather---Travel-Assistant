import { clockInTimeZone } from '../../weather/lib/time.js';
import { getOverview } from '../../weather/weather.service.js';
import { compactCurrent } from '../lib/compact.js';
import { locationFailure } from '../lib/location-ref.js';
import { defineTool } from './registry.js';
import { toolSchemas } from './schemas.js';
import { resolveWeatherLocation, weatherInput, weatherResult } from './weather-context.js';

export const getCurrentWeatherTool = defineTool({
  name: 'getCurrentWeather',
  description:
    'Get current conditions and today’s high and low in the caller’s unit. Pass a place name, here, or known coordinates. Never guess coordinates.',
  inputSchema: toolSchemas.getCurrentWeather,
  async handler({ location }, ctx) {
    const place = await resolveWeatherLocation(location, ctx);
    if (place.status !== 'resolved') return locationFailure(place);
    const current = await getOverview({ ...weatherInput(place.location, ctx), days: 1, hours: 1 });
    const clock = clockInTimeZone(ctx.now(), current.location.timezone);
    return weatherResult(
      { location: { ...place.location, timezone: clock.timezone }, ...compactCurrent(current) },
      place,
      clock,
      current.meta,
      current.meta.units,
    );
  },
  *degrade(result) {
    const { temperature, condition, feelsLike, wind, today, localTime } = result.data;
    yield {
      ...result,
      data: { temperature, condition, feelsLike, wind, today, localTime },
      notes: [
        ...(result.notes ?? []),
        'Optional current readings omitted to fit the tool output budget.',
      ],
    };
  },
});
