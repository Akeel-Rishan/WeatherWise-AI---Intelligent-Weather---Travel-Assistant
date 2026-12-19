export type TemperatureUnit = 'celsius' | 'fahrenheit';

export const unitSymbols = { celsius: '°C', fahrenheit: '°F' } as const;

export function getDefaultUnit(locale?: string): TemperatureUnit {
  if (!locale) return 'celsius';
  try {
    const region = new Intl.Locale(locale).region;
    return region === 'US' || region === 'LR' || region === 'MM' ? 'fahrenheit' : 'celsius';
  } catch {
    return 'celsius';
  }
}
