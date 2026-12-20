import type { WeatherUnits } from '../../weather/weather.types.js';
import type { ComparisonRow, Destination } from '../compare.types.js';

export function bestIndexes<T extends { index: number }>(
  items: T[],
  read: (item: T) => number | null,
  high = false,
) {
  const readings = items.flatMap((item) => {
    const value = read(item);
    return value === null ? [] : [{ index: item.index, value }];
  });
  const best = (high ? Math.max : Math.min)(...readings.map(({ value }) => value));
  return readings.filter(({ value }) => value === best).map(({ index }) => index);
}
export function comparisonRows(destinations: Destination[], units: WeatherUnits): ComparisonRow[] {
  const ok = destinations.filter((d) => d.status === 'ok');
  function row(
    id: string,
    label: string,
    unit: string,
    read: (d: Destination) => number | null,
    detail: (d: Destination) => string | null = () => null,
    best = read,
    high = false,
  ): ComparisonRow {
    return {
      id,
      label,
      unit,
      kind: id === 'tripScore' ? 'score' : 'metric',
      values: destinations.map((d) => {
        const value = read(d);
        return {
          destinationIndex: d.index,
          value,
          display: value === null ? '—' : value + unit,
          detail: value === null ? null : detail(d),
        };
      }),
      bestIndexes: bestIndexes(
        ok.filter((d) => read(d) !== null),
        best,
        high,
      ),
    };
  }
  return [
    row(
      'temperature',
      'Average temperature',
      units.temperature,
      (d) => d.metrics.temperature.avg,
      (d) => {
        const { min, max } = d.metrics.temperature;
        return min === null || max === null ? null : min + '–' + max + units.temperature;
      },
      (d) => d.factorScores.temperature,
      true,
    ),
    row(
      'rainChance',
      'Peak rain chance',
      '%',
      (d) => d.metrics.rainChance.peak,
      (d) => (d.metrics.rainChance.avg === null ? null : 'Avg ' + d.metrics.rainChance.avg + '%'),
    ),
    row('rainMm', 'Total precipitation', ' ' + units.precipitation, (d) => d.metrics.rainMm.total),
    row('humidity', 'Average humidity', '%', (d) => d.metrics.humidity.avg),
    row(
      'wind',
      'Average wind',
      ' ' + units.wind,
      (d) => d.metrics.wind.avg,
      (d) =>
        d.metrics.gust.max === null ? null : 'Max gust ' + d.metrics.gust.max + ' ' + units.wind,
    ),
    row('uv', 'Maximum UV', '', (d) => d.metrics.uv.max),
    row(
      'tripScore',
      'Suitability score',
      '/100',
      (d) => d.tripScore,
      (d) => d.labelText,
      (d) => d.tripScore,
      true,
    ),
  ];
}
