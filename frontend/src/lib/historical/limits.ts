import { addDaysToDateString, getNowInTimezone } from '@/lib/local-time';

// These mirror the server defaults for early feedback. The API remains authoritative.
export const MIN_DATE = '1940-01-01';
export const MAX_RANGE_DAYS = 366;
export const MAX_NOTES_LENGTH = 500;

export function getMaxEndDate(location: { timezone: string | null } | null, now = new Date()) {
  if (location?.timezone) {
    try {
      const { dateIso } = getNowInTimezone(location.timezone, now);
      return { maxEndDate: addDaysToDateString(dateIso.slice(0, 10), -1), approximate: false };
    } catch {
      // A location can arrive without a supported IANA timezone.
    }
  }
  return { maxEndDate: addDaysToDateString(now.toISOString().slice(0, 10), -1), approximate: true };
}
