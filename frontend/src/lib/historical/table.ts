import type { HistoricalDailyRecord } from '@/types/historical';

export function sortDailyRows(daily: readonly HistoricalDailyRecord[], order: 'asc' | 'desc') {
  return [...daily].sort((a, b) =>
    order === 'asc' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
  );
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.max(1, Math.min(page, totalPages));
  const index = (current - 1) * pageSize;
  const rows = items.slice(index, index + pageSize);
  return {
    rows,
    page: current,
    totalPages,
    first: rows.length ? index + 1 : 0,
    last: index + rows.length,
  };
}
