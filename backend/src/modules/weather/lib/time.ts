const MINUTE_FORMAT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY_MS = 86_400_000;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

type CalendarParts = { year: number; month: number; day: number; hour: number; minute: number };

function utcTimestamp({ year, month, day, hour, minute }: CalendarParts): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
}

export function parseLocalIso(localIso: string): CalendarParts {
  const match = MINUTE_FORMAT.exec(localIso);
  if (!match) throw new RangeError('Expected a local ISO date and minute.');

  const [, year, month, day, hour, minute] = match.map(Number);
  const parts = { year, month, day, hour, minute };
  const date = utcTimestamp(parts);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute
  ) {
    throw new RangeError('Invalid local calendar date or time.');
  }
  return parts;
}

export function isLocalIso(value: string): boolean {
  try {
    parseLocalIso(value);
    return true;
  } catch {
    return false;
  }
}

export function localToUtcIso(localIso: string, utcOffsetSeconds: number): string {
  const timestamp = utcTimestamp(parseLocalIso(localIso));
  return new Date(timestamp.getTime() - utcOffsetSeconds * 1_000).toISOString();
}

export function floorToHour(localIso: string): string {
  parseLocalIso(localIso);
  return `${localIso.slice(0, 13)}:00`;
}

export function getWeekdayShort(dateString: string): (typeof weekdays)[number] {
  return weekdays[utcTimestamp(parseLocalIso(`${dateString}T00:00`)).getUTCDay()];
}

export function addDays(dateString: string, count: number): string {
  const date = utcTimestamp(parseLocalIso(`${dateString}T00:00`));
  return new Date(date.getTime() + count * DAY_MS).toISOString().slice(0, 10);
}
