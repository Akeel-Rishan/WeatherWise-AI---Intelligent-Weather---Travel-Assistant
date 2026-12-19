import type { DailyForecastItem, HourlyForecastItem } from '@/types/weather';

import { formatHourLabel, formatShortDate, parseLocalIso } from './local-time';

export function buildHourlyChartRows(
  hourly: readonly HourlyForecastItem[],
  { nowLocalIso }: { nowLocalIso?: string } = {},
) {
  const currentHour = nowLocalIso && parseLocalIso(nowLocalIso) ? nowLocalIso.slice(0, 13) : null;
  return hourly.map(
    ({
      time,
      isDay,
      temperature,
      feelsLike,
      precipitationProbability,
      precipitation,
      windSpeed,
      condition,
      humidity,
    }) => ({
      time,
      label: formatHourLabel(time),
      isDay,
      temperature,
      feelsLike,
      precipitationProbability,
      precipitation,
      windSpeed,
      condition: condition.label,
      humidity,
      isNow: currentHour !== null && time.slice(0, 13) === currentHour,
    }),
  );
}

export function buildDailyChartRows(daily: readonly DailyForecastItem[]) {
  return daily.map(
    ({
      date,
      weekday,
      temperatureMax,
      temperatureMin,
      feelsLikeMax,
      feelsLikeMin,
      precipitationProbabilityMax,
      precipitationSum,
      condition,
    }) => ({
      date,
      label: `${weekday} ${Number(date.slice(8))}`,
      tempMax: temperatureMax,
      tempMin: temperatureMin,
      feelsLikeMax,
      feelsLikeMin,
      precipitationProbabilityMax,
      precipitationSum,
      condition: condition.label,
    }),
  );
}

export type HourlyChartRow = ReturnType<typeof buildHourlyChartRows>[number];
export type DailyChartRow = ReturnType<typeof buildDailyChartRows>[number];
export type ForecastChartRow = HourlyChartRow | DailyChartRow;
export type TemperatureKey =
  | 'temperature'
  | 'feelsLike'
  | 'tempMin'
  | 'tempMax'
  | 'tempMean'
  | 'feelsLikeMin'
  | 'feelsLikeMax';

export function getTemperatureDomain(
  rows: readonly Partial<Record<TemperatureKey, number | null>>[],
  keys: readonly TemperatureKey[],
): [number, number] {
  const values = rows.flatMap((row) =>
    keys.flatMap((key) => {
      const value = row[key];
      return typeof value === 'number' && Number.isFinite(value) ? [value] : [];
    }),
  );
  if (!values.length) return [0, 10];
  return [Math.floor(Math.min(...values) - 2), Math.ceil(Math.max(...values) + 2)];
}

export function getRainReading(row: ForecastChartRow) {
  return 'time' in row
    ? { key: row.time, probability: row.precipitationProbability, amount: row.precipitation }
    : { key: row.date, probability: row.precipitationProbabilityMax, amount: row.precipitationSum };
}

export function getChartRowLabel(row: ForecastChartRow) {
  return 'time' in row
    ? `${row.label}, ${formatShortDate(row.time.slice(0, 10))}`
    : formatShortDate(row.date);
}

export function summarizeRange(rows: readonly ForecastChartRow[]) {
  let minTemp: number | null = null;
  let maxTemp: number | null = null;
  let totalPrecipitation: number | null = null;
  let peak: { value: number; label: string; key: string } | null = null;

  for (const row of rows) {
    const low = 'time' in row ? row.temperature : row.tempMin;
    const high = 'time' in row ? row.temperature : row.tempMax;
    if (low !== null) minTemp = minTemp === null ? low : Math.min(low, minTemp);
    if (high !== null) maxTemp = maxTemp === null ? high : Math.max(high, maxTemp);
    const { key, probability, amount } = getRainReading(row);
    if (amount !== null) totalPrecipitation = (totalPrecipitation ?? 0) + amount;
    if (
      probability !== null &&
      (!peak || probability > peak.value || (probability === peak.value && key < peak.key))
    ) {
      peak = { value: probability, label: row.label, key };
    }
  }

  return {
    minTemp,
    maxTemp,
    totalPrecipitation:
      totalPrecipitation === null ? null : Math.round(totalPrecipitation * 100) / 100,
    peakRainProbability: peak && { value: peak.value, label: peak.label },
  };
}
