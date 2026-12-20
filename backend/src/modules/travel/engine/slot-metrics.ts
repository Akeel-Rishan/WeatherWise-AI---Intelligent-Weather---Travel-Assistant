import type { HourlyForecastItem } from '../../weather/weather.types.js';

const severity = ['unknown', 'clear', 'cloudy', 'fog', 'drizzle', 'rain', 'snow', 'thunderstorm'];
export function readings(
  hours: HourlyForecastItem[],
  read: (hour: HourlyForecastItem) => number | null,
) {
  return hours.map(read).filter((n): n is number => n !== null);
}
export const min = (values: number[]) => (values.length ? Math.min(...values) : null);
export const max = (values: number[]) => (values.length ? Math.max(...values) : null);
export const sum = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) : null);
export const avg = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
export function dominantCondition(hours: HourlyForecastItem[]) {
  const counts = new Map<string, { count: number; condition: HourlyForecastItem['condition'] }>();
  for (const { condition } of hours) {
    const row = counts.get(condition.category);
    if (row) row.count++;
    else counts.set(condition.category, { count: 1, condition });
  }
  return (
    [...counts.values()].sort(
      (a, b) =>
        b.count - a.count ||
        b.condition.severity - a.condition.severity ||
        severity.indexOf(b.condition.category) - severity.indexOf(a.condition.category),
    )[0]?.condition ?? null
  );
}
export function slotMetrics(hours: HourlyForecastItem[]) {
  const rainChanceMax = max(readings(hours, (h) => h.precipitationProbability));
  return {
    feelsLikeMin: min(readings(hours, (h) => h.feelsLike)),
    feelsLikeMax: max(readings(hours, (h) => h.feelsLike)),
    rainChanceMax,
    rainPeakAt:
      rainChanceMax === null
        ? null
        : (hours.find((h) => h.precipitationProbability === rainChanceMax)?.time.slice(-5) ?? null),
    rainMm: sum(readings(hours, (h) => h.precipitation)),
    windMax: max(readings(hours, (h) => h.windSpeed)),
    gustMax: max(readings(hours, (h) => h.windGusts)),
    uvMax: max(readings(hours, (h) => (h.isDay ? h.uvIndex : null))),
    humidityAvg: avg(readings(hours, (h) => h.humidity)),
    visibilityMin: min(readings(hours, (h) => h.visibilityKm)),
    thunderstorm: hours.some((h) => h.condition.category === 'thunderstorm'),
    condition: dominantCondition(hours),
    darkShare: hours.length ? hours.filter((h) => !h.isDay).length / hours.length : null,
  };
}
