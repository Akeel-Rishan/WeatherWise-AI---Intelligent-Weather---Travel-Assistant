import type { DailyForecastItem } from '@/types/weather';

type DailyTemperatures = Pick<DailyForecastItem, 'temperatureMin' | 'temperatureMax'>;
const minVisibleWidth = 8;

export function getWeekRange(daily: readonly DailyTemperatures[]) {
  const temperatures = daily.flatMap(({ temperatureMin, temperatureMax }) =>
    [temperatureMin, temperatureMax].filter(
      (value): value is number => value !== null && Number.isFinite(value),
    ),
  );
  return temperatures.length
    ? { min: Math.min(...temperatures), max: Math.max(...temperatures) }
    : { min: null, max: null };
}

export function getRangeBarPosition(
  tempMin: number | null,
  tempMax: number | null,
  weekMin: number | null,
  weekMax: number | null,
) {
  if (tempMin === null || tempMax === null || weekMin === null || weekMax === null) return null;
  if (![tempMin, tempMax, weekMin, weekMax].every(Number.isFinite) || weekMax < weekMin)
    return null;
  if (weekMax === weekMin)
    return { leftPct: (100 - minVisibleWidth) / 2, widthPct: minVisibleWidth };
  const position = (value: number) =>
    Math.min(100, Math.max(0, ((value - weekMin) * 100) / (weekMax - weekMin)));
  const start = position(Math.min(tempMin, tempMax));
  const end = position(Math.max(tempMin, tempMax));
  const widthPct = Math.max(minVisibleWidth, end - start);
  const leftPct = Math.max(0, Math.min(100 - widthPct, (start + end - widthPct) / 2));
  return { leftPct, widthPct };
}
