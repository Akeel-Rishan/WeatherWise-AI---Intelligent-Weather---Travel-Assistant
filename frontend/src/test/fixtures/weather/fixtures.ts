import { hourlyWeatherSchema, weatherOverviewSchema } from '@/types/weather';

import aucklandResponse from './auckland.json';
import aucklandHourlyResponse from './auckland-hourly.json';
import colomboResponse from './colombo.json';
import colomboHourlyResponse from './colombo-hourly.json';

export const colomboWeather = weatherOverviewSchema.parse(colomboResponse.data);
export const aucklandWeather = weatherOverviewSchema.parse(aucklandResponse.data);
export const colomboHourly = hourlyWeatherSchema.parse(colomboHourlyResponse.data);
export const aucklandHourly = hourlyWeatherSchema.parse(aucklandHourlyResponse.data);
export const colomboFahrenheit = weatherOverviewSchema.parse({
  ...colomboWeather,
  current: { ...colomboWeather.current, temperature: 83.1, feelsLike: 87.3 },
  daily: colomboWeather.daily.map((day) =>
    day.isToday ? { ...day, temperatureMax: 84.9, temperatureMin: 76.6 } : day,
  ),
  meta: { ...colomboWeather.meta, units: { ...colomboWeather.meta.units, temperature: '°F' } },
});
export const nullWeather = weatherOverviewSchema.parse({
  ...colomboWeather,
  current: {
    ...colomboWeather.current,
    visibilityKm: null,
    uvIndex: null,
    uvLevel: null,
    precipitationProbability: null,
    wind: { speed: null, gusts: null, directionDegrees: null, directionCompass: null },
  },
});

export const nullForecast = weatherOverviewSchema.parse({
  ...colomboWeather,
  hourly: colomboWeather.hourly.map((hour) => ({
    ...hour,
    temperature: null,
    feelsLike: null,
    precipitationProbability: null,
    precipitation: null,
    windSpeed: null,
  })),
  daily: colomboWeather.daily.map((day) => ({
    ...day,
    temperatureMin: null,
    temperatureMax: null,
    precipitationProbabilityMax: null,
    precipitationSum: null,
  })),
});
