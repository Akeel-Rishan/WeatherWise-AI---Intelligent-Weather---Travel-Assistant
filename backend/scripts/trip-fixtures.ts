import { readFileSync } from 'node:fs';
import { getWeatherCondition } from '../src/modules/weather/lib/weather-codes.js';
import { addDays } from '../src/modules/weather/lib/time.js';
import { unitsFor } from '../src/modules/weather/lib/units.js';
import { mapForecast } from '../src/modules/weather/weather.mapper.js';
import { openMeteoForecastSchema } from '../src/modules/weather/providers/open-meteo-forecast.provider.js';
import type { ActivityForecast } from '../src/modules/activities/scoring/score-day.js';
import type { HourlyForecastItem } from '../src/modules/weather/weather.types.js';
import { WEATHER_ATTRIBUTION } from '../src/modules/weather/weather.schemas.js';

export const tripInstant = new Date('2026-12-19T03:00:00Z');
export const forecastFixture = openMeteoForecastSchema.parse(
  JSON.parse(
    readFileSync(new URL('../src/modules/weather/fixtures/colombo.json', import.meta.url), 'utf8'),
  ),
);
export const tripScenarios = [
  'cool_rainy_hills',
  'hot_humid_coast',
  'perfect_mild',
  'stormy_windy',
  'foggy_road',
] as const;
export type Scenario = (typeof tripScenarios)[number];

export function syntheticForecast(scenario: Scenario, timezone = 'Asia/Colombo'): ActivityForecast {
  const { forecast } = mapForecast(forecastFixture);
  const dates = Array.from({ length: 8 }, (_, i) => addDays('2026-12-18', i));
  const hourlyByDate = Object.fromEntries(
    dates.map((date) => [
      date,
      Array.from({ length: 24 }, (_, hour): HourlyForecastItem => {
        const isDay = hour >= 6 && hour < 18;
        const change = hour >= 11 && hour < 16;
        const temp =
          scenario === 'cool_rainy_hills'
            ? change
              ? 19
              : 12
            : scenario === 'hot_humid_coast'
              ? change
                ? 37
                : 27
              : change
                ? 27
                : 20;
        const wet = scenario === 'cool_rainy_hills' || scenario === 'stormy_windy';
        return {
          time: date + 'T' + String(hour).padStart(2, '0') + ':00',
          isDay,
          temperature: temp,
          feelsLike: temp,
          humidity: scenario === 'hot_humid_coast' ? 85 : 55,
          precipitationProbability: wet ? 70 : 0,
          precipitation: wet ? (hour >= 12 && hour < 16 ? 2 : 0) : 0,
          windSpeed: scenario === 'stormy_windy' ? 45 : 10,
          windGusts: scenario === 'stormy_windy' ? 60 : 18,
          cloudCover: wet ? 85 : 10,
          uvIndex: isDay ? (scenario === 'hot_humid_coast' ? 11 : 4) : 0,
          visibilityKm: scenario === 'foggy_road' ? 0.8 : 20,
          condition: getWeatherCondition(scenario === 'stormy_windy' ? 95 : wet ? 61 : 0, isDay),
        };
      }),
    ]),
  );
  return {
    location: {
      ...forecast.location,
      timezone,
      requestedLatitude: forecast.location.latitude,
      requestedLongitude: forecast.location.longitude,
    },
    daily: dates.map((date, i) => ({
      ...forecast.daily[i % forecast.daily.length],
      date,
      sunrise: date + 'T06:00',
      sunset: date + 'T18:00',
    })),
    hourlyByDate,
    meta: {
      source: 'Open-Meteo',
      attribution: WEATHER_ATTRIBUTION,
      fetchedAt: tripInstant.toISOString(),
      cached: false,
      stale: false,
      units: unitsFor('celsius'),
    },
  };
}
