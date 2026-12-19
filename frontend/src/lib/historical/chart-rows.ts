import { formatPrecipitation, formatTemp } from '@/lib/format-weather';
import { formatShortDate } from '@/lib/local-time';
import type { HistoricalDailyRecord, HistoricalWeatherResult } from '@/types/historical';

export function buildHistoricalChartRows(daily: readonly HistoricalDailyRecord[]) {
  return daily.map((day) => ({
    date: day.date,
    label: formatShortDate(day.date),
    weekday: day.weekday,
    tempMax: day.temperatureMax,
    tempMin: day.temperatureMin,
    tempMean: day.temperatureMean,
    precipitationSum: day.precipitationSum,
    provisional: day.provisional,
    condition: day.condition.label,
    rainHours: day.precipitationHours,
    band:
      day.temperatureMin === null || day.temperatureMax === null
        ? null
        : ([day.temperatureMin, day.temperatureMax] as [number, number]),
  }));
}
export type HistoricalChartRow = ReturnType<typeof buildHistoricalChartRows>[number];

export function getXAxisTicks(rows: readonly HistoricalChartRow[], containerWidth: number) {
  if (!rows.length) return [];
  const target = Math.min(8, Math.max(4, Math.floor(containerWidth / 80)));
  if (rows.length <= target) return rows.map((row) => row.date);
  if (rows.length <= 14) {
    const step = Math.ceil((rows.length - 1) / (target - 1));
    return rows
      .filter((_, index) => index % step === 0 || index === rows.length - 1)
      .map(({ date }) => date);
  }
  const monthly = rows.length > 90;
  const candidates = rows.filter(
    (row, index) =>
      index === 0 ||
      (monthly ? row.date.slice(0, 7) !== rows[index - 1].date.slice(0, 7) : index % 7 === 0),
  );
  const step = Math.ceil(candidates.length / target);
  return candidates.filter((_, index) => index % step === 0).map(({ date }) => date);
}

export function dayHasWeatherData(day: HistoricalDailyRecord) {
  return (
    [
      day.temperatureMax,
      day.temperatureMin,
      day.temperatureMean,
      day.feelsLikeMax,
      day.feelsLikeMin,
      day.precipitationSum,
      day.rainSum,
      day.snowfallSum,
      day.precipitationHours,
      day.windSpeedMax,
      day.windGustsMax,
    ].some((value) => value !== null) || day.condition.code !== null
  );
}

export function summarizeHistorical(result: HistoricalWeatherResult) {
  const { temperature, precipitation } = result.stats;
  const temp = (value: number | null) =>
    formatTemp(value, { unitSymbol: result.units.temperature, withUnit: true, precision: 1 });
  const rain = (value: number | null) => formatPrecipitation(value, result.units.precipitation);
  const tempCaption =
    temperature.min && temperature.max
      ? `Low ${temp(temperature.min.value)} · High ${temp(temperature.max.value)} · Mean ${temp(temperature.mean)}`
      : temperature.mean !== null
        ? `Mean ${temp(temperature.mean)}`
        : 'Temperature data is unavailable.';
  const rainCaption =
    result.daily.length > 0 && result.daily.every((row) => row.precipitationSum === 0)
      ? 'No measurable rain in this period'
      : precipitation.total === null
        ? 'Rainfall measurements are unavailable.'
        : `${rain(precipitation.total)} total · ${rain(precipitation.averagePerDay)} per day`;
  return { temperature: tempCaption, rain: rainCaption };
}
