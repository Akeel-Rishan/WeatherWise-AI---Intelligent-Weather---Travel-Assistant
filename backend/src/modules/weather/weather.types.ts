import type { z } from 'zod';

import type {
  currentData,
  currentValidation,
  currentWeather,
  dailyData,
  dailyItem,
  dailyValidation,
  hourlyData,
  hourlyItem,
  hourlyValidation,
  overviewData,
  overviewValidation,
  temperatureUnit,
  uvLevel,
  weatherCondition,
  weatherLocation,
  weatherMeta,
  weatherUnits,
} from './weather.schemas.js';

export type TemperatureUnit = z.infer<typeof temperatureUnit>;
export type UvLevel = z.infer<typeof uvLevel>;
export type WeatherCondition = z.infer<typeof weatherCondition>;
export type WeatherUnits = z.infer<typeof weatherUnits>;
export type WeatherMeta = z.infer<typeof weatherMeta>;
export type WeatherLocation = z.infer<typeof weatherLocation>;
export type CurrentWeather = z.infer<typeof currentWeather>;
export type HourlyForecastItem = z.infer<typeof hourlyItem>;
export type DailyForecastItem = z.infer<typeof dailyItem>;

export type OverviewQuery = z.infer<typeof overviewValidation.query>;
export type CurrentQuery = z.infer<typeof currentValidation.query>;
export type HourlyQuery = z.infer<typeof hourlyValidation.query>;
export type DailyQuery = z.infer<typeof dailyValidation.query>;

export type WeatherOverview = z.infer<typeof overviewData>;
export type WeatherCurrent = z.infer<typeof currentData>;
export type WeatherHourly = z.infer<typeof hourlyData>;
export type WeatherDaily = z.infer<typeof dailyData>;

export type ForecastBundle = {
  location: Omit<WeatherLocation, 'requestedLatitude' | 'requestedLongitude'>;
  current: CurrentWeather;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
};
