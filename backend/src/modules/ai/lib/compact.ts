import type { SavedRecordSummary } from '../../history/history.types.js';
import type { HistoricalStats } from '../../weather/historical.types.js';
import { addDays } from '../../weather/lib/time.js';
import type {
  DailyForecastItem,
  HourlyForecastItem,
  WeatherOverview,
} from '../../weather/weather.types.js';
import { summarizeLocation } from './location-ref.js';
import { untrustedOrNull } from './sanitize.js';

export const roundValue = (value: number | null | undefined, places = 1) =>
  typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(places)) || 0 : null;

export function compactCurrent({ current, daily }: WeatherOverview) {
  return {
    localTime: current.observedAt.slice(11),
    isDay: current.isDay,
    condition: { label: current.condition.label, category: current.condition.category },
    temperature: roundValue(current.temperature),
    feelsLike: roundValue(current.feelsLike),
    humidity: roundValue(current.humidity, 0),
    precipitationProbability: roundValue(current.precipitationProbability, 0),
    precipitationNow: roundValue(current.precipitation),
    cloudCover: roundValue(current.cloudCover, 0),
    pressure: roundValue(current.pressure),
    visibilityKm: roundValue(current.visibilityKm),
    uvIndex: roundValue(current.uvIndex),
    uvLevel: current.uvLevel,
    wind: {
      speed: roundValue(current.wind.speed),
      gusts: roundValue(current.wind.gusts),
      direction: current.wind.directionCompass,
    },
    sunrise: current.sunrise,
    sunset: current.sunset,
    today: {
      high: roundValue(daily[0]?.temperatureMax),
      low: roundValue(daily[0]?.temperatureMin),
    },
  };
}

export function compactDay(day: DailyForecastItem, localToday: string) {
  return {
    date: day.date,
    weekday: day.weekday,
    relativeLabel:
      day.date === localToday ? 'today' : day.date === addDays(localToday, 1) ? 'tomorrow' : null,
    condition: day.condition.label,
    high: roundValue(day.temperatureMax),
    low: roundValue(day.temperatureMin),
    feelsLikeHigh: roundValue(day.feelsLikeMax),
    feelsLikeLow: roundValue(day.feelsLikeMin),
    rainChanceMax: roundValue(day.precipitationProbabilityMax, 0),
    rainTotalMm: roundValue(day.precipitationSum),
    windMax: roundValue(day.windSpeedMax),
    gustMax: roundValue(day.windGustsMax),
    uvMax: roundValue(day.uvIndexMax),
    uvLevel: day.uvLevel,
    sunrise: day.sunrise,
    sunset: day.sunset,
  };
}

export function compactHour(row: HourlyForecastItem) {
  return {
    time: row.time.slice(11),
    temperature: roundValue(row.temperature),
    feelsLike: roundValue(row.feelsLike),
    rainChance: roundValue(row.precipitationProbability, 0),
    rainMm: roundValue(row.precipitation),
    windSpeed: roundValue(row.windSpeed),
    gusts: roundValue(row.windGusts),
    uvIndex: roundValue(row.uvIndex),
    condition: row.condition.label,
    isDay: row.isDay,
  };
}

export function summarizeHours(
  rows: Pick<ReturnType<typeof compactHour>, 'time' | 'temperature' | 'rainChance' | 'rainMm'>[],
) {
  const temperatures = rows.flatMap((row) => (row.temperature == null ? [] : [row.temperature]));
  const totals = rows.flatMap((row) => (row.rainMm == null ? [] : [row.rainMm]));
  let peakRainChance: { value: number; time: string } | null = null;
  for (const { time, rainChance } of rows) {
    if (
      rainChance !== null &&
      (!peakRainChance ||
        rainChance > peakRainChance.value ||
        (rainChance === peakRainChance.value && time < peakRainChance.time))
    )
      peakRainChance = { value: rainChance, time };
  }
  return {
    minTemp: temperatures.length ? Math.min(...temperatures) : null,
    maxTemp: temperatures.length ? Math.max(...temperatures) : null,
    peakRainChance,
    totalRainMm: totals.length ? roundValue(totals.reduce((sum, amount) => sum + amount, 0)) : null,
  };
}

function datedValue(value: { value: number; date: string } | null) {
  return value && { date: value.date, value: roundValue(value.value) };
}
export function compactStats(stats: HistoricalStats) {
  return {
    temperature: {
      min: datedValue(stats.temperature.min),
      max: datedValue(stats.temperature.max),
      mean: roundValue(stats.temperature.mean),
    },
    rain: {
      totalMm: roundValue(stats.precipitation.total),
      rainyDays: stats.precipitation.rainyDays,
      dryDays: stats.precipitation.dryDays,
      wettestDay: datedValue(stats.precipitation.wettestDay),
    },
    wind: { maxSpeed: datedValue(stats.wind.maxSpeed) },
    coverage: {
      daysWithData: stats.coverage.daysWithData,
      daysMissing: stats.coverage.daysMissing,
    },
    provisionalDays: stats.provisionalDays,
  };
}

export function compactSaved(record: SavedRecordSummary) {
  const {
    id,
    location,
    startDate,
    endDate,
    days,
    unit,
    summary,
    stats,
    notes,
    fetchedAt,
    createdAt,
  } = record;
  return {
    id,
    location: summarizeLocation({
      ...location,
      countryCode: null,
      displayName: [location.name, location.admin1, location.country].filter(Boolean).join(', '),
    }),
    startDate,
    endDate,
    days,
    unit,
    summary,
    stats: stats && compactStats(stats),
    notes: untrustedOrNull(notes),
    savedAt: createdAt,
    fetchedAt,
  };
}
