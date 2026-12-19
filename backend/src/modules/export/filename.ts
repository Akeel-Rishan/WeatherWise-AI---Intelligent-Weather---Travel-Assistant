import type { HistoricalWeatherResult } from '../weather/historical.types.js';
import type { ExportOptions, ExportFormat } from './export.types.js';

function slug(place: string) {
  return (
    place
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-|-$/gu, '')
      .slice(0, 40)
      .replace(/-$/u, '') || 'location'
  );
}

function datePart(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/u.test(date) ? date : 'unknown-date';
}

export function buildFilename({
  place,
  startDate,
  endDate,
  unit,
  format,
  layout,
}: ExportOptions & {
  place: string;
  startDate: string;
  endDate: string;
  unit: HistoricalWeatherResult['unit'];
}) {
  const letter = unit === 'fahrenheit' ? 'f' : 'c';
  const report = format === 'csv' && layout === 'report' ? '_report' : '';
  return `weatherwise_${slug(place)}_${datePart(startDate)}_${datePart(endDate)}_${letter}${report}.${format}`;
}

export function buildListFilename(generatedAt: Date, count: number, format: ExportFormat) {
  return `weatherwise_history_${generatedAt.toISOString().slice(0, 10)}_${count}-records.${format}`;
}

export function contentDisposition(filename: string) {
  const safe = filename.replace(/["/\\\p{Cc}]/gu, '').trim();
  const unicode = !safe || safe === '.' || safe === '..' ? 'weatherwise-export' : safe;
  const ascii = unicode.replace(/[^a-zA-Z0-9_.-]/gu, '_');
  const encoded = encodeURIComponent(unicode).replace(
    /['()\x2a]/gu,
    (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase(),
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
