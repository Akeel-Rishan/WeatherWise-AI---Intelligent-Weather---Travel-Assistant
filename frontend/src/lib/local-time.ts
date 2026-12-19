const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const weekdayOffsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];

export function parseLocalIso(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(iso);
  if (!match || iso.length !== 16) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lastDay = month === 2 && leap ? 29 : monthDays[month - 1];
  if (year < 1 || !lastDay || day < 1 || day > lastDay || hour > 23 || minute > 59) return null;
  return { year, month, day, hour, minute };
}

export function localIsoToMinutesOfDay(iso: string): number | null {
  const parts = parseLocalIso(iso);
  return parts ? parts.hour * 60 + parts.minute : null;
}

export function formatLocalTime(iso: string | null, { hour12 = true } = {}): string {
  const parts = iso === null ? null : parseLocalIso(iso);
  if (!parts) return '—';
  const minute = String(parts.minute).padStart(2, '0');
  if (!hour12) return `${String(parts.hour).padStart(2, '0')}:${minute}`;
  return `${parts.hour % 12 || 12}:${minute} ${parts.hour < 12 ? 'AM' : 'PM'}`;
}

export function formatLocalDateLong(iso: string): string {
  const parts = parseLocalIso(iso);
  if (!parts) return '—';
  return `${weekdayOf(parts.year, parts.month, parts.day)}, ${parts.day} ${months[parts.month - 1]}`;
}

function weekdayOf(year: number, month: number, day: number): string {
  // January and February belong to the prior year in Sakamoto's weekday formula.
  const y = month < 3 ? year - 1 : year;
  const index =
    (y +
      Math.floor(y / 4) -
      Math.floor(y / 100) +
      Math.floor(y / 400) +
      weekdayOffsets[month - 1] +
      day) %
    7;
  return weekdays[index];
}

export function getWeekdayName(date: string): string {
  const parts = parseLocalIso(`${date}T00:00`);
  return parts ? weekdayOf(parts.year, parts.month, parts.day) : '—';
}

export function addDaysToDateString(date: string, days: number): string {
  const parts = parseLocalIso(`${date}T00:00`);
  if (!parts || !Number.isSafeInteger(days)) return '—';
  const result = new Date(0);
  result.setUTCFullYear(parts.year, parts.month - 1, parts.day + days);
  const year = result.getUTCFullYear();
  return year >= 1 && year <= 9999 ? result.toISOString().slice(0, 10) : '—';
}

export function getRelativeDayLabel(date: string, todayDate: string): string {
  if (date === todayDate) return 'Today';
  if (date === addDaysToDateString(todayDate, 1)) return 'Tomorrow';
  return getWeekdayName(date);
}

export function formatShortDate(date: string): string {
  const parts = parseLocalIso(`${date}T00:00`);
  return parts ? `${parts.day} ${months[parts.month - 1].slice(0, 3)}` : '—';
}

export function formatHourLabel(iso: string, { hour12 = true } = {}): string {
  const parts = parseLocalIso(iso);
  if (!parts) return '—';
  if (!hour12) return `${String(parts.hour).padStart(2, '0')}:00`;
  return `${parts.hour % 12 || 12} ${parts.hour < 12 ? 'AM' : 'PM'}`;
}

export function isMidnightHour(iso: string): boolean {
  return localIsoToMinutesOfDay(iso) === 0;
}

export function getNowInTimezone(timeZone: string, now = new Date()): { dateIso: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const hour = values.hour === '24' ? '00' : values.hour;
  return {
    dateIso: `${values.year.padStart(4, '0')}-${values.month}-${values.day}T${hour}:${values.minute}`,
  };
}

export function formatUtcOffset(seconds: number): string {
  if (seconds === 0) return 'UTC';
  const minutes = Math.floor(Math.abs(seconds) / 60);
  const fraction = minutes % 60;
  return `UTC${seconds < 0 ? '-' : '+'}${Math.floor(minutes / 60)}${fraction ? `:${String(fraction).padStart(2, '0')}` : ''}`;
}
