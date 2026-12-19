import { addDaysToDateString } from '@/lib/local-time';

import { MAX_RANGE_DAYS, MIN_DATE } from './limits';

export function getPresets(maxEndDate: string) {
  const previousMonthEnd = addDaysToDateString(`${maxEndDate.slice(0, 7)}-01`, -1);
  const relative = (id: string, label: string, days: number) => ({
    id,
    label,
    startDate: addDaysToDateString(maxEndDate, 1 - Math.min(days, MAX_RANGE_DAYS)),
    endDate: maxEndDate,
  });
  return [
    relative('week', 'Last 7 days', 7),
    relative('month', 'Last 30 days', 30),
    relative('quarter', 'Last 90 days', 90),
    {
      id: 'previous-month',
      label: 'Previous month',
      startDate: `${previousMonthEnd.slice(0, 7)}-01`,
      endDate: previousMonthEnd,
    },
    relative('year', 'Last 12 months', 365),
  ]
    .filter((preset) => preset.endDate >= MIN_DATE)
    .map((preset) => ({
      ...preset,
      startDate: preset.startDate < MIN_DATE ? MIN_DATE : preset.startDate,
    }));
}
