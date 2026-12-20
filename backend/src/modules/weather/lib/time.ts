const MINUTE_FORMAT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY_MS = 86_400_000;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type CalendarParts = { year: number; month: number; day: number; hour: number; minute: number };

function utcTimestamp({ year, month, day, hour, minute }: CalendarParts): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
}

export function parseLocalIso(localIso: string): CalendarParts {
  const match = MINUTE_FORMAT.exec(localIso);
  if (localIso.length !== 16 || !match)
    throw new RangeError('Expected a local ISO date and minute.');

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

export function isValidDateString(value: string): boolean {
  return value.length === 10 && isLocalIso(`${value}T00:00`);
}

export function compareDates(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = utcTimestamp(parseLocalIso(`${startDate}T00:00`));
  const end = utcTimestamp(parseLocalIso(`${endDate}T00:00`));
  return (end.getTime() - start.getTime()) / DAY_MS + 1;
}

export function formatDateLong(dateString: string): string {
  const { year, month, day } = parseLocalIso(`${dateString}T00:00`);
  return `${day} ${months[month - 1]} ${String(year).padStart(4, '0')}`;
}

export function dateInTimeZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${get('year')?.padStart(4, '0')}-${get('month')}-${get('day')}`;
}

export function clockInTimeZone(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const localDate = `${get('year').padStart(4, '0')}-${get('month')}-${get('day')}`;
  const localTime = `${get('hour')}:${get('minute')}`;
  const local = utcTimestamp(parseLocalIso(`${localDate}T${localTime}`));
  const utcOffsetSeconds =
    (local.getTime() + Number(get('second')) * 1000 - Math.floor(now.getTime() / 1000) * 1000) /
    1000;
  return { timezone, utcOffsetSeconds, localDate, localTime, weekday: getWeekdayShort(localDate) };
}
