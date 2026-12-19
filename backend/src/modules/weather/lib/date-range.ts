import { addDays, compareDates, daysBetweenInclusive, isValidDateString } from './time.js';

export type DateRange = { startDate: string; endDate: string };
type DateIssue = { path: keyof DateRange; message: string };
type RangeLimits = { minDate: string; maxDays: number; utcToday: string };

export function validateDateRange(range: DateRange, limits: RangeLimits): DateIssue[] {
  const { startDate, endDate } = range;
  const invalidDates: DateIssue[] = [];
  for (const path of ['startDate', 'endDate'] as const) {
    if (!isValidDateString(range[path])) {
      invalidDates.push({ path, message: 'Use a valid YYYY-MM-DD date' });
    }
  }
  if (invalidDates.length) return invalidDates;

  if (compareDates(startDate, endDate) > 0) {
    return [{ path: 'startDate', message: 'Start date must be on or before end date' }];
  }
  if (compareDates(startDate, limits.minDate) < 0) {
    return [{ path: 'startDate', message: `Start date cannot be earlier than ${limits.minDate}` }];
  }
  const days = daysBetweenInclusive(startDate, endDate);
  if (days > limits.maxDays) {
    return [
      {
        path: 'endDate',
        message: `Date range cannot exceed ${limits.maxDays} days (requested ${days})`,
      },
    ];
  }
  if (compareDates(endDate, addDays(limits.utcToday, 1)) > 0) {
    return [{ path: 'endDate', message: 'End date cannot be in the future' }];
  }
  return [];
}

export function validateCompletedDays(endDate: string, localToday: string): DateIssue | undefined {
  const yesterday = addDays(localToday, -1);
  if (compareDates(endDate, yesterday) > 0) {
    return {
      path: 'endDate',
      message: `End date must be on or before ${yesterday} (yesterday in this location's local time)`,
    };
  }
}

export function splitDateRange({ startDate, endDate }: DateRange, archiveCutoff: string) {
  const recentStart = addDays(archiveCutoff, 1);
  return {
    archive:
      startDate <= archiveCutoff
        ? { startDate, endDate: endDate <= archiveCutoff ? endDate : archiveCutoff }
        : null,
    recent:
      endDate >= recentStart
        ? { startDate: startDate >= recentStart ? startDate : recentStart, endDate }
        : null,
  };
}
