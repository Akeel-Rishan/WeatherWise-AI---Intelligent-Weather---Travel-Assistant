import type { SummaryPeriod } from '@/types/summary';

export const summaryPeriodBoundaries = [5, 12, 17, 21] as const;
export function getSummaryPeriod(localIso: string): SummaryPeriod {
  const hour = Number(localIso.slice(11, 13));
  const [morning, afternoon, evening, night] = summaryPeriodBoundaries;
  if (hour < morning || hour >= night) return 'night';
  if (hour < afternoon) return 'morning';
  if (hour < evening) return 'afternoon';
  return 'evening';
}
