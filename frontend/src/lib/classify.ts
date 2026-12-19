import { formatTemp } from './format-weather';
import type { WeatherUnits } from '@/types/weather';

// Display thresholds in %, hPa, km and km/h. Wind bands group the Beaufort scale.
export const weatherThresholds = {
  humidity: { dryBelow: 30, comfortableThrough: 60, humidThrough: 80 },
  clouds: {
    clearThrough: 10,
    mostlyClearThrough: 30,
    partlyCloudyThrough: 70,
    mostlyCloudyThrough: 90,
  },
  pressure: { lowBelow: 1009, normalThrough: 1022 },
  visibility: { poorBelow: 2, moderateThrough: 10 },
  wind: { calmBelow: 1, lightBelow: 20, moderateBelow: 39, strongBelow: 62 },
  feelsLikeDeadZone: 1,
} as const;

export function classifyHumidity(value: number | null) {
  if (value === null) return null;
  const { dryBelow, comfortableThrough, humidThrough } = weatherThresholds.humidity;
  if (value < dryBelow) return 'Dry';
  if (value <= comfortableThrough) return 'Comfortable';
  return value <= humidThrough ? 'Humid' : 'Very humid';
}

export function classifyCloudCover(value: number | null) {
  if (value === null) return null;
  const { clearThrough, mostlyClearThrough, partlyCloudyThrough, mostlyCloudyThrough } =
    weatherThresholds.clouds;
  if (value <= clearThrough) return 'Clear';
  if (value <= mostlyClearThrough) return 'Mostly clear';
  if (value <= partlyCloudyThrough) return 'Partly cloudy';
  return value <= mostlyCloudyThrough ? 'Mostly cloudy' : 'Overcast';
}

export function classifyPressure(value: number | null) {
  if (value === null) return null;
  const { lowBelow, normalThrough } = weatherThresholds.pressure;
  if (value < lowBelow) return 'Low';
  return value <= normalThrough ? 'Normal' : 'High';
}

export function classifyVisibility(value: number | null) {
  if (value === null) return null;
  const { poorBelow, moderateThrough } = weatherThresholds.visibility;
  if (value < poorBelow) return 'Poor';
  return value <= moderateThrough ? 'Moderate' : 'Good';
}

export function classifyWind(value: number | null) {
  if (value === null) return null;
  const { calmBelow, lightBelow, moderateBelow, strongBelow } = weatherThresholds.wind;
  if (value < calmBelow) return 'Calm';
  if (value < lightBelow) return 'Light breeze';
  if (value < moderateBelow) return 'Moderate breeze';
  return value < strongBelow ? 'Strong breeze' : 'Gale+';
}

export function describeFeelsLike(
  actual: number | null,
  feelsLike: number | null,
  unitSymbol: WeatherUnits['temperature'],
) {
  if (actual === null || feelsLike === null) return null;
  const difference = feelsLike - actual;
  if (Math.abs(difference) <= weatherThresholds.feelsLikeDeadZone) return 'Similar to actual';
  return `${difference > 0 ? 'Warmer' : 'Cooler'} than actual by ${formatTemp(Math.abs(difference), { unitSymbol, withUnit: true })}`;
}
