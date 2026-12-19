import { readApiError, readApiJson, requestApi } from '@/lib/api';
import { parseFilename } from '@/lib/download/parse-content-disposition';
import { roundCoordinate } from '@/lib/format-location';
import { toApiQuery, type ListParams } from '@/lib/history/list-params';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { Location } from '@/types/location';

export type ExportFormat = 'csv' | 'json';
export type ExportOptions = { format: ExportFormat; layout?: 'data' | 'report' };

function appendOptions(query: URLSearchParams, { format, layout }: ExportOptions) {
  query.set('format', format);
  if (format === 'csv' && layout) query.set('layout', layout);
  return query;
}

export function exportRecordUrl(id: string, options: ExportOptions) {
  return `/api/history/${encodeURIComponent(id)}/export?${appendOptions(new URLSearchParams(), options)}`;
}

export function exportListUrl(params: ListParams, { format }: { format: ExportFormat }) {
  const query = toApiQuery(params);
  query.delete('page');
  query.delete('pageSize');
  return `/api/history/export?${appendOptions(query, { format })}`;
}

export function exportExplorerUrl({
  location,
  startDate,
  endDate,
  unit,
  ...options
}: ExportOptions & {
  location: Pick<Location, 'latitude' | 'longitude' | 'name' | 'admin1' | 'country'>;
  startDate: string;
  endDate: string;
  unit: HistoricalWeatherResult['unit'];
}) {
  const query = new URLSearchParams({
    lat: String(roundCoordinate(location.latitude)),
    lon: String(roundCoordinate(location.longitude)),
    startDate,
    endDate,
    unit,
  });
  for (const field of ['name', 'admin1', 'country'] as const) {
    const value = location[field]?.trim().slice(0, 120);
    if (value) query.set(field, value);
  }
  return `/api/weather/historical/export?${appendOptions(query, options)}`;
}

export function downloadExport(url: string, { signal }: { signal?: AbortSignal } = {}) {
  const format = new URLSearchParams(url.split('?')[1]).get('format') === 'json' ? 'json' : 'csv';
  const expectedType = format === 'csv' ? 'text/csv' : 'application/json';
  return requestApi(
    url,
    async (response, requestSignal) => {
      if (!response.ok) throw readApiError(response, await readApiJson(response, requestSignal));
      const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
      if (type !== expectedType)
        throw readApiError(response, undefined, 'Unexpected export file from server');
      const blob = await response.blob();
      const filename = parseFilename(
        response.headers.get('Content-Disposition'),
        `weatherwise-export.${format}`,
      );
      return { blob, filename, size: blob.size };
    },
    signal,
    undefined,
  );
}
