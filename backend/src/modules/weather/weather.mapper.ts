import { degreesToCompass, getDaylightHours, getUvLevel } from './lib/derive.js';
import { floorToHour, getWeekdayShort, localToUtcIso } from './lib/time.js';
import {
  convertTemperature,
  metersToKilometers,
  roundOne,
  roundPercentage,
  roundWhole,
} from './lib/units.js';
import { getWeatherCondition } from './lib/weather-codes.js';
import type { OpenMeteoForecast } from './providers/open-meteo-forecast.provider.js';
import type {
  CurrentWeather,
  DailyForecastItem,
  ForecastBundle,
  HourlyForecastItem,
  TemperatureUnit,
  WeatherLocation,
} from './weather.types.js';

type WeatherGrid = Omit<WeatherLocation, 'requestedLatitude' | 'requestedLongitude'>;
type OpenMeteoGrid = Pick<
  OpenMeteoForecast,
  | 'latitude'
  | 'longitude'
  | 'elevation'
  | 'timezone'
  | 'timezone_abbreviation'
  | 'utc_offset_seconds'
>;

export function mapWeatherGrid(raw: OpenMeteoGrid): WeatherGrid {
  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    elevation: raw.elevation ?? null,
    timezone: raw.timezone,
    timezoneAbbreviation: raw.timezone_abbreviation ?? null,
    utcOffsetSeconds: raw.utc_offset_seconds,
  };
}

function dayFlag(value: 0 | 1 | null | undefined): boolean | null {
  return value == null ? null : value === 1;
}

function zipTimes<T>(
  series: { time: (string | null)[] },
  map: (time: string, index: number) => T,
): { rows: T[]; misaligned: boolean } {
  const columns: unknown[] = Object.values(series);
  const lengths = columns.filter(Array.isArray).map((column) => column.length);
  const shortest = Math.min(...lengths);
  const rows = series.time
    .slice(0, shortest)
    .flatMap((time, index) => (time ? [map(time, index)] : []));
  return { rows, misaligned: lengths.some((length) => length !== shortest) };
}

function mapHourly(
  raw: OpenMeteoForecast['hourly'],
  time: string,
  index: number,
): HourlyForecastItem {
  const isDay = dayFlag(raw.is_day?.[index]);
  return {
    time,
    isDay,
    temperature: roundOne(raw.temperature_2m?.[index]),
    feelsLike: roundOne(raw.apparent_temperature?.[index]),
    humidity: roundPercentage(raw.relative_humidity_2m?.[index]),
    precipitationProbability: roundPercentage(raw.precipitation_probability?.[index]),
    precipitation: roundOne(raw.precipitation?.[index]),
    cloudCover: roundPercentage(raw.cloud_cover?.[index]),
    windSpeed: roundOne(raw.wind_speed_10m?.[index]),
    windGusts: roundOne(raw.wind_gusts_10m?.[index]),
    uvIndex: raw.uv_index?.[index] ?? null,
    visibilityKm: metersToKilometers(raw.visibility?.[index]),
    condition: getWeatherCondition(raw.weather_code?.[index] ?? null, isDay ?? true),
  };
}

function mapDaily(
  raw: OpenMeteoForecast['daily'],
  date: string,
  index: number,
  today: string,
): DailyForecastItem {
  const uvIndexMax = raw.uv_index_max?.[index] ?? null;
  return {
    date,
    weekday: getWeekdayShort(date),
    isToday: date === today,
    temperatureMax: roundOne(raw.temperature_2m_max?.[index]),
    temperatureMin: roundOne(raw.temperature_2m_min?.[index]),
    feelsLikeMax: roundOne(raw.apparent_temperature_max?.[index]),
    feelsLikeMin: roundOne(raw.apparent_temperature_min?.[index]),
    precipitationSum: roundOne(raw.precipitation_sum?.[index]),
    precipitationProbabilityMax: roundPercentage(raw.precipitation_probability_max?.[index]),
    windSpeedMax: roundOne(raw.wind_speed_10m_max?.[index]),
    windGustsMax: roundOne(raw.wind_gusts_10m_max?.[index]),
    uvIndexMax,
    uvLevel: getUvLevel(uvIndexMax),
    sunrise: raw.sunrise?.[index] ?? null,
    sunset: raw.sunset?.[index] ?? null,
    daylightHours: getDaylightHours(raw.daylight_duration?.[index]),
    condition: getWeatherCondition(raw.weather_code?.[index] ?? null, true),
  };
}

function mapCurrent(
  raw: OpenMeteoForecast['current'],
  utcOffsetSeconds: number,
  slot: HourlyForecastItem | undefined,
  today: DailyForecastItem | undefined,
): CurrentWeather {
  const isDay = dayFlag(raw.is_day);
  const direction = raw.wind_direction_10m ?? null;
  const uvIndex = raw.uv_index === undefined ? (slot?.uvIndex ?? null) : raw.uv_index;
  const visibilityKm =
    raw.visibility === undefined
      ? (slot?.visibilityKm ?? null)
      : metersToKilometers(raw.visibility);
  return {
    observedAt: raw.time,
    observedAtUtc: localToUtcIso(raw.time, utcOffsetSeconds),
    isDay,
    temperature: roundOne(raw.temperature_2m),
    feelsLike: roundOne(raw.apparent_temperature),
    humidity: roundPercentage(raw.relative_humidity_2m),
    precipitation: roundOne(raw.precipitation),
    precipitationProbability: slot?.precipitationProbability ?? null,
    cloudCover: roundPercentage(raw.cloud_cover),
    pressure: roundWhole(raw.pressure_msl),
    visibilityKm,
    uvIndex,
    uvLevel: getUvLevel(uvIndex),
    wind: {
      speed: roundOne(raw.wind_speed_10m),
      gusts: roundOne(raw.wind_gusts_10m),
      directionDegrees: direction,
      directionCompass: degreesToCompass(direction),
    },
    condition: getWeatherCondition(raw.weather_code ?? null, isDay ?? true),
    sunrise: today?.sunrise ?? null,
    sunset: today?.sunset ?? null,
    daylightHours: today?.daylightHours ?? null,
  };
}

export function mapForecast(raw: OpenMeteoForecast): {
  forecast: ForecastBundle;
  misaligned: ('hourly' | 'daily')[];
} {
  const localDate = raw.current.time.slice(0, 10);
  const localHour = floorToHour(raw.current.time);
  const hourly = zipTimes(raw.hourly, (time, index) => mapHourly(raw.hourly, time, index));
  const daily = zipTimes(raw.daily, (date, index) => mapDaily(raw.daily, date, index, localDate));
  const misaligned: ('hourly' | 'daily')[] = [];
  if (hourly.misaligned) misaligned.push('hourly');
  if (daily.misaligned) misaligned.push('daily');

  return {
    misaligned,
    forecast: {
      location: mapWeatherGrid(raw),
      current: mapCurrent(
        raw.current,
        raw.utc_offset_seconds,
        hourly.rows.find(({ time }) => time === localHour),
        daily.rows.find(({ isToday }) => isToday),
      ),
      hourly: hourly.rows,
      daily: daily.rows,
    },
  };
}

export function nextHours(
  hourly: HourlyForecastItem[],
  observedAt: string,
  count: number,
): HourlyForecastItem[] {
  const hour = floorToHour(observedAt);
  const exact = hourly.findIndex(({ time }) => time === hour);
  const start = exact < 0 ? hourly.findIndex(({ time }) => time >= observedAt) : exact;
  return start < 0 ? [] : hourly.slice(start, start + count);
}

export function formatCurrent(current: CurrentWeather, unit: TemperatureUnit): CurrentWeather {
  return {
    ...current,
    temperature: convertTemperature(current.temperature, unit),
    feelsLike: convertTemperature(current.feelsLike, unit),
  };
}

export function formatHourly(
  hourly: HourlyForecastItem[],
  unit: TemperatureUnit,
): HourlyForecastItem[] {
  return hourly.map((item) => ({
    ...item,
    temperature: convertTemperature(item.temperature, unit),
    feelsLike: convertTemperature(item.feelsLike, unit),
  }));
}

export function formatDaily(
  daily: DailyForecastItem[],
  unit: TemperatureUnit,
): DailyForecastItem[] {
  return daily.map((item) => ({
    ...item,
    temperatureMax: convertTemperature(item.temperatureMax, unit),
    temperatureMin: convertTemperature(item.temperatureMin, unit),
    feelsLikeMax: convertTemperature(item.feelsLikeMax, unit),
    feelsLikeMin: convertTemperature(item.feelsLikeMin, unit),
  }));
}
