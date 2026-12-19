import { unitSymbols } from '@/lib/default-unit';
import { formatWeatherNumber } from '@/lib/format-weather';
import { formatShortDate } from '@/lib/local-time';
import type { SavedRecordSummary } from '@/types/history';

type RecordLocation = SavedRecordSummary['location'];
const englishRegions = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
const countryCodes = new Map<string, string>();

export function countryCodeFor(country: string | null) {
  if (!country) return null;
  if (!countryCodes.size) {
    for (let first = 65; first <= 90; first++) {
      for (let second = 65; second <= 90; second++) {
        const code = String.fromCharCode(first, second);
        const label = englishRegions.of(code)?.toLowerCase();
        if (label && !countryCodes.has(label)) countryCodes.set(label, code);
      }
    }
  }
  return countryCodes.get(country.trim().toLowerCase()) ?? null;
}

export function unitSymbol(unit: SavedRecordSummary['unit']) {
  return unitSymbols[unit];
}

export function formatRecordRange(start: string, end: string) {
  const startYear = start.slice(0, 4);
  const endYear = end.slice(0, 4);
  const last = `${formatShortDate(end)} ${endYear}`;
  if (start === end) return last;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))} – ${last}`;
  return `${formatShortDate(start)}${startYear === endYear ? '' : ` ${startYear}`} – ${last}`;
}

export function locationSecondary({ name, admin1, country }: RecordLocation) {
  const labels = new Set([name.trim().toLowerCase()]);
  return [admin1, country]
    .flatMap((entry) => {
      const label = entry?.trim();
      if (!label || labels.has(label.toLowerCase())) return [];
      labels.add(label.toLowerCase());
      return [label];
    })
    .join(', ');
}

export function formatLocationLabel(location: RecordLocation) {
  return [location.name, locationSecondary(location)].filter(Boolean).join(', ');
}

export function statsPreview(record: SavedRecordSummary) {
  const stats = record.stats;
  const temp = (value: number | null | undefined) =>
    value == null ? '—' : `${formatWeatherNumber(value, 'auto')}${unitSymbol(record.unit)}`;
  const rain = stats?.precipitation.total;
  return {
    avg: temp(stats?.temperature.mean),
    min: temp(stats?.temperature.min?.value),
    max: temp(stats?.temperature.max?.value),
    rain: rain == null ? '—' : `${formatWeatherNumber(rain, 'auto')} mm`,
  };
}

export function isDegraded(record: SavedRecordSummary) {
  return record.integrity === 'degraded' || record.stats === null;
}
