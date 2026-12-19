import { type ForecastChartRow, getRainReading } from '@/lib/chart-data';

export const axisText = {
  fill: 'var(--content-muted)',
  fontSize: 11,
  fontVariantNumeric: 'tabular-nums',
};
export const gridStroke = 'var(--border)';
export const primaryStroke = 'var(--brand-text)';
export const secondaryStroke = 'var(--weather-snow)';
export const rainFill = 'var(--weather-rain)';
export const tooltipBounds = { x: false, y: false };

export function makeChartTicks(rows: ForecastChartRow[], hourly: boolean) {
  const keys = rows.map((row) => getRainReading(row).key);
  const labels = new Map(keys.map((key, index) => [key, rows[index].label]));
  const ticks = hourly
    ? keys.filter((_, index) => index % 4 === 0 || index === keys.length - 1)
    : keys;
  return { ticks, tickFormatter: (key: string) => labels.get(key) ?? key };
}
