import type { WeatherUnits } from '@/types/weather';

export const missingWeatherValue = '—';
const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0, useGrouping: false });
const decimal = new Intl.NumberFormat('en', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
});
const flexible = new Intl.NumberFormat('en', { maximumFractionDigits: 1, useGrouping: false });

export function formatWeatherNumber(
  value: number | null | undefined,
  precision: 0 | 1 | 'auto' = 0,
): string {
  if (value == null || !Number.isFinite(value)) return missingWeatherValue;
  const threshold = precision === 0 ? 0.5 : 0.05;
  const number = value < 0 && value > -threshold ? 0 : value;
  return (precision === 0 ? whole : precision === 1 ? decimal : flexible).format(number);
}

function measurement(
  value: number | null | undefined,
  unit: string,
  precision: 0 | 1 | 'auto' = 0,
) {
  const number = formatWeatherNumber(value, precision);
  return number === missingWeatherValue ? number : `${number}${unit}`;
}

export function formatTemp(
  value: number | null | undefined,
  {
    withUnit = false,
    unitSymbol,
    precision = 0,
  }: {
    withUnit?: boolean;
    unitSymbol: WeatherUnits['temperature'];
    precision?: 0 | 1;
  },
): string {
  return measurement(value, withUnit ? unitSymbol : '°', precision);
}

export function formatPercent(value: number | null | undefined) {
  return measurement(value, '%');
}

export function formatWind(speed: number | null | undefined, unit: WeatherUnits['wind']) {
  return measurement(speed, ` ${unit}`, 'auto');
}

export function formatPressure(value: number | null | undefined) {
  return measurement(value, ' hPa');
}

export function formatVisibility(km: number | null | undefined) {
  return measurement(km, ' km', 1);
}

export function formatPrecipitation(
  value: number | null | undefined,
  unit: WeatherUnits['precipitation'] = 'mm',
) {
  return measurement(value, ` ${unit}`, 1);
}
