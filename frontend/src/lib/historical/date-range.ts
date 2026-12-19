import { formatShortDate, parseLocalIso } from '@/lib/local-time';

import { MAX_RANGE_DAYS, MIN_DATE } from './limits';

export function isValidDateString(date: string) {
  return parseLocalIso(`${date}T00:00`) !== null;
}

export function compareDates(a: string, b: string) {
  return a < b ? -1 : a === b ? 0 : 1;
}

function utcDay(date: string) {
  const parts = parseLocalIso(`${date}T00:00`);
  if (!parts) return null;
  const day = new Date(0);
  day.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return day.getTime() / 86400000;
}

export function daysBetweenInclusive(startDate: string, endDate: string) {
  const start = utcDay(startDate);
  const end = utcDay(endDate);
  return start === null || end === null || end < start ? 0 : end - start + 1;
}

export type RangeFields = { startDate: string; endDate: string };
export type RangeError = { field: keyof RangeFields; message: string };

export function validateRange({
  startDate,
  endDate,
  maxEndDate,
}: RangeFields & { maxEndDate: string }): RangeError[] {
  const invalid = (['startDate', 'endDate'] as const).flatMap((field) =>
    isValidDateString(field === 'startDate' ? startDate : endDate)
      ? []
      : [{ field, message: 'Use a valid YYYY-MM-DD date' }],
  );
  if (invalid.length) return invalid;
  if (compareDates(startDate, endDate) > 0)
    return [{ field: 'startDate', message: 'Start date must be on or before end date' }];
  if (startDate < MIN_DATE)
    return [{ field: 'startDate', message: `Start date cannot be earlier than ${MIN_DATE}` }];
  const days = daysBetweenInclusive(startDate, endDate);
  if (days > MAX_RANGE_DAYS)
    return [
      {
        field: 'endDate',
        message: `Date range cannot exceed ${MAX_RANGE_DAYS} days (requested ${days})`,
      },
    ];
  if (endDate > maxEndDate)
    return [{ field: 'endDate', message: `End date must be on or before ${maxEndDate}` }];
  return [];
}

export function formatDateRange({ startDate, endDate, days }: RangeFields & { days: number }) {
  const start = formatShortDate(startDate);
  const end = formatShortDate(endDate);
  const year = endDate.slice(0, 4);
  const label =
    startDate === endDate
      ? `${end} ${year}`
      : `${start}${startDate.startsWith(year) ? '' : ` ${startDate.slice(0, 4)}`} – ${end} ${year}`;
  return `${label} · ${days} ${days === 1 ? 'day' : 'days'}`;
}
