import type { TemperatureUnit, WeatherUnits } from '../weather.types.js';

export function roundOne(value: number): number;
export function roundOne(value: number | null | undefined): number | null;
export function roundOne(value: number | null | undefined): number | null {
  if (value == null) return null;
  return (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * 10)) / 10 || 0;
}

export function roundWhole(value: number | null | undefined): number | null {
  return value == null ? null : Math.round(value) || 0;
}

export function roundPercentage(value: number | null | undefined): number | null {
  return value == null ? null : Math.min(100, Math.max(0, Math.round(value)));
}

export function celsiusToFahrenheit(celsius: number): number {
  return roundOne((celsius * 9) / 5 + 32);
}

export function convertTemperature(value: number, unit: TemperatureUnit): number;
export function convertTemperature(
  value: number | null | undefined,
  unit: TemperatureUnit,
): number | null;
export function convertTemperature(
  value: number | null | undefined,
  unit: TemperatureUnit,
): number | null {
  if (value == null) return null;
  return unit === 'fahrenheit' ? celsiusToFahrenheit(value) : roundOne(value);
}

export function metersToKilometers(value: number | null | undefined): number | null {
  return value == null ? null : roundOne(value / 1_000);
}

export function unitsFor(unit: TemperatureUnit): WeatherUnits {
  return {
    temperature: unit === 'fahrenheit' ? '°F' : '°C',
    wind: 'km/h',
    precipitation: 'mm',
    pressure: 'hPa',
    visibility: 'km',
  };
}
