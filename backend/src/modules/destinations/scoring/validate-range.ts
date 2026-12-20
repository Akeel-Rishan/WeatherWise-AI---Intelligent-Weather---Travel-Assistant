import { parseWhen } from '../../ai/lib/when-parser.js';
import { addDays, daysBetweenInclusive } from '../../weather/lib/time.js';
import { AppError } from '../../../utils/AppError.js';
import type { CompareInput, ComparisonRange } from '../compare.types.js';

const labels: Record<string, string> = {
  today: 'today',
  tomorrow: 'tomorrow',
  this_weekend: 'this weekend',
  next_weekend: 'next weekend',
  next_3_days: 'over the next 3 days',
  next_5_days: 'over the next 5 days',
  next_7_days: 'over the next 7 days',
};
function invalid(path: string, message: string, details?: { from: string; to: string }) {
  return new AppError('VALIDATION_ERROR', message, [{ path, message, ...details }]);
}
export function resolveComparisonRange(
  { when, startDate, endDate }: Pick<CompareInput, 'when' | 'startDate' | 'endDate'>,
  localToday: string,
): ComparisonRange {
  if (when) {
    const parsed = parseWhen(when, { mode: 'forecast', localToday });
    if ('ok' in parsed) throw invalid('when', parsed.error.message);
    ({ startDate, endDate } = parsed);
  }
  if (!startDate || !endDate) throw invalid('startDate', 'Enter a complete date range.');
  const days = daysBetweenInclusive(startDate, endDate);
  if (days < 1 || days > 7)
    throw invalid(
      when ? 'when' : 'endDate',
      'Select between one and seven calendar days in order.',
    );
  return {
    startDate,
    endDate,
    days,
    resolvedFrom: when ? 'when' : 'dates',
    when: when ?? null,
    label:
      (when ? labels[when] : undefined) ??
      (days === 1 ? 'on ' + startDate : 'from ' + startDate + ' to ' + endDate),
  };
}
export function validateComparisonRange(
  range: ComparisonRange,
  destinations: { index: number; name: string; today: string }[],
) {
  const windows = destinations.map(({ today, ...place }) => ({
    ...place,
    from: today,
    to: addDays(today, 6),
  }));
  const from = windows
    .map((w) => w.from)
    .sort()
    .at(-1);
  const to = windows.map((w) => w.to).sort()[0];
  if (!from || !to) throw invalid('startDate', 'A forecast window could not be determined.');
  for (const window of windows) {
    const date =
      range.startDate < window.from
        ? range.startDate
        : range.endDate > window.to
          ? range.endDate
          : null;
    if (date)
      throw invalid(
        range.resolvedFrom === 'when' ? 'when' : date === range.startDate ? 'startDate' : 'endDate',
        'Date ' +
          date +
          ' is outside the forecast window for ' +
          window.name +
          ' (' +
          window.from +
          ' to ' +
          window.to +
          ').',
        { from, to },
      );
  }
  return { from, to };
}
