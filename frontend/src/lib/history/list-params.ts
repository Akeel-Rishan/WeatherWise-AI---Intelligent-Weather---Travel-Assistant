import { isValidDateString } from '@/lib/historical/date-range';
import { normalizeLocationQuery } from '@/lib/format-location';
import type { SavedRecordSummary } from '@/types/history';

export const sortOptions = {
  createdAt: 'Saved',
  updatedAt: 'Updated',
  locationName: 'Location',
  startDate: 'Start date',
  endDate: 'End date',
} as const;

export type ListParams = {
  page: number;
  pageSize: number;
  q: string;
  unit: SavedRecordSummary['unit'] | '';
  dateFrom: string;
  dateTo: string;
  sortBy: keyof typeof sortOptions;
  order: 'asc' | 'desc';
};
export const defaultListParams: ListParams = {
  page: 1,
  pageSize: 10,
  q: '',
  unit: '',
  dateFrom: '',
  dateTo: '',
  sortBy: 'createdAt',
  order: 'desc',
};

export const filterKeys = ['q', 'unit', 'dateFrom', 'dateTo'] as const;
export const emptyFilters = { q: '', unit: '', dateFrom: '', dateTo: '' } as const;
export const savedRecordsPath = '/history/saved';

export function normalizeQuery(q: string) {
  return normalizeLocationQuery(q).slice(0, 100).trimEnd();
}

function positiveInteger(value: string | null, fallback: number, max: number) {
  if (!value || !/^\d+$/u.test(value)) return fallback;
  return Math.min(max, Math.max(1, Number(value)));
}

export function parseListParams(params: Pick<URLSearchParams, 'get'>): ListParams {
  const readDate = (key: 'dateFrom' | 'dateTo') => {
    const value = params.get(key) ?? '';
    return isValidDateString(value) ? value : '';
  };
  const unit = params.get('unit');
  const sortBy = params.get('sortBy');
  const dateFrom = readDate('dateFrom');
  const dateTo = readDate('dateTo');
  const reversed = dateFrom && dateTo && dateFrom > dateTo;
  return {
    page: positiveInteger(params.get('page'), 1, Number.MAX_SAFE_INTEGER),
    pageSize: positiveInteger(params.get('pageSize'), 10, 50),
    q: normalizeQuery(params.get('q') ?? ''),
    unit: unit === 'celsius' || unit === 'fahrenheit' ? unit : '',
    dateFrom: reversed ? '' : dateFrom,
    dateTo: reversed ? '' : dateTo,
    sortBy:
      sortBy && Object.hasOwn(sortOptions, sortBy) ? (sortBy as ListParams['sortBy']) : 'createdAt',
    order: params.get('order') === 'asc' ? 'asc' : 'desc',
  };
}

export function buildListParams(params: ListParams) {
  return new URLSearchParams(
    Object.entries(params)
      .filter(
        ([key, value]) => value !== '' && value !== defaultListParams[key as keyof ListParams],
      )
      .map(([key, value]) => [key, String(value)]),
  );
}

export function toApiQuery(params: ListParams) {
  const query = buildListParams(params);
  query.set('page', String(params.page));
  query.set('pageSize', String(params.pageSize));
  return query;
}

export function countActiveFilters(params: ListParams) {
  return filterKeys.filter((key) => params[key]).length;
}

export function listHref(params: ListParams) {
  const query = buildListParams(params).toString();
  return query ? `${savedRecordsPath}?${query}` : savedRecordsPath;
}
