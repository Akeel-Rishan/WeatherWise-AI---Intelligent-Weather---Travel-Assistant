export const periodBoundaries = [5, 12, 17, 21] as const;
const titles = {
  morning: 'This morning',
  afternoon: 'This afternoon',
  evening: 'This evening',
  night: 'Tonight',
} as const;
export type SummaryPeriod = keyof typeof titles;

export function getPeriod(hour: number): SummaryPeriod {
  const [morning, afternoon, evening, night] = periodBoundaries;
  if (hour < morning || hour >= night) return 'night';
  if (hour < afternoon) return 'morning';
  if (hour < evening) return 'afternoon';
  return 'evening';
}

export function getTitle(period: SummaryPeriod) {
  return titles[period];
}

export function summaryClock(nowUtc: Date, utcOffsetSeconds: number) {
  const iso = new Date(nowUtc.getTime() + utcOffsetSeconds * 1000).toISOString().slice(0, 16);
  const localTime = iso.slice(11);
  const hour = Number(localTime.slice(0, 2));
  return { localDate: iso.slice(0, 10), localTime, hour, period: getPeriod(hour) };
}
