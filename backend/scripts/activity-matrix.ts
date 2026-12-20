import { activityIds, activityProfiles } from '../src/modules/activities/activity-profiles.js';
import { scoreHour } from '../src/modules/activities/scoring/score-hour.js';
import { getWeatherCondition } from '../src/modules/weather/lib/weather-codes.js';
import type { HourlyForecastItem } from '../src/modules/weather/weather.types.js';

const perfect: HourlyForecastItem = {
  time: '2026-12-19T12:00',
  isDay: true,
  temperature: 25,
  feelsLike: 25,
  precipitationProbability: 0,
  precipitation: 0,
  windSpeed: 10,
  windGusts: 18,
  uvIndex: 4,
  humidity: 55,
  visibilityKm: 20,
  cloudCover: 0,
  condition: getWeatherCondition(0, true),
};
export const activityScenarios = {
  perfect,
  hot_humid: { ...perfect, feelsLike: 38, humidity: 85, uvIndex: 10 },
  light_rain: { ...perfect, precipitationProbability: 60, precipitation: 0.4 },
  heavy_rain: { ...perfect, precipitationProbability: 90, precipitation: 4 },
  thunderstorm: { ...perfect, condition: getWeatherCondition(95, true) },
  cold_windy: { ...perfect, feelsLike: 8, windSpeed: 35, windGusts: 55 },
  foggy: { ...perfect, visibilityKm: 0.8 },
  night_perfect: { ...perfect, isDay: false },
};
export function activityMatrix() {
  return activityIds.map((activity) => ({
    activity,
    ...Object.fromEntries(
      Object.entries(activityScenarios).map(([scenario, hour]) => [
        scenario,
        scoreHour(hour, activityProfiles[activity]).score,
      ]),
    ),
  }));
}
const rows = activityMatrix();
const columns = ['activity', ...Object.keys(activityScenarios)];
console.log('| ' + columns.join(' | ') + ' |');
console.log('| ' + columns.map(() => '---').join(' | ') + ' |');
for (const row of rows)
  console.log(
    '| ' +
      [
        row.activity,
        ...Object.keys(activityScenarios).map((column) => row[column as keyof typeof row] ?? '—'),
      ].join(' | ') +
      ' |',
  );
