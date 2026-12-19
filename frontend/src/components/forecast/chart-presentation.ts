import { formatPercent, formatPrecipitation, formatTemp } from '@/lib/format-weather';
import { type ForecastChartRow, getRainReading, summarizeRange } from '@/lib/chart-data';
import type { WeatherUnits } from '@/types/weather';

export type ForecastTab = 'temperature' | 'rain';
export type ForecastRange = 'hourly' | 'daily';
export type ChartData = {
  rows: ForecastChartRow[];
  range: ForecastRange;
  units: WeatherUnits;
};

export function getChartReading(
  tab: ForecastTab,
  { rows, range, units }: ChartData,
  period: string,
  saved: boolean,
) {
  const summary = summarizeRange(rows);
  const showProbability = rows.some((row) => getRainReading(row).probability !== null);
  const showAmount = rows.some((row) => (getRainReading(row).amount ?? 0) > 0);
  const showTemperature = rows.some((row) =>
    'time' in row
      ? row.temperature !== null || row.feelsLike !== null
      : row.tempMin !== null || row.tempMax !== null,
  );
  const noRain =
    rows.length > 0 &&
    rows.every((row) => {
      const { probability, amount } = getRainReading(row);
      return probability === 0 && amount === 0;
    });
  const availableAmounts = rows.every((row) => getRainReading(row).amount !== null);
  const temp = (value: number | null) =>
    formatTemp(value, { unitSymbol: units.temperature, withUnit: true });

  const rainDetails = [
    summary.peakRainProbability &&
      `Peak rain chance ${formatPercent(summary.peakRainProbability.value)} ${range === 'daily' ? 'on' : 'around'} ${summary.peakRainProbability.label}`,
    summary.totalPrecipitation !== null &&
      `${formatPrecipitation(summary.totalPrecipitation, units.precipitation)} ${availableAmounts ? 'expected' : 'across available readings'}`,
  ].filter(Boolean);
  const temperatureDetails =
    summary.minTemp === null && summary.maxTemp === null
      ? 'Temperature range unavailable.'
      : `Low ${temp(summary.minTemp)} · High ${temp(summary.maxTemp)}`;
  let caption = tab === 'temperature' ? temperatureDetails : rainDetails.join(' · ');
  if (tab === 'rain' && noRain) caption = 'No rain expected in this period.';
  return {
    caption,
    description:
      `${tab === 'temperature' ? 'Temperature' : 'Rain'} forecast for ${period}.${saved ? ' Showing saved data.' : ''} ${tab === 'rain' && !showProbability ? 'Rain probability unavailable. ' : ''}${caption}`.trim(),
    showTemperature,
    showProbability,
    showAmount,
  };
}
