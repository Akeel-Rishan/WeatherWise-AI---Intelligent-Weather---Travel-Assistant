import { parseWhen } from '../../ai/lib/when-parser.js';
import { relative } from '../../activities/scoring/score-day.js';
import { addDays, daysBetweenInclusive, getWeekdayShort } from '../../weather/lib/time.js';
import { AppError } from '../../../utils/AppError.js';
import type { TripInput, TripPlan } from '../trip.types.js';

export function windowFor(localDate: string) {
  return { from: localDate, to: addDays(localDate, 6) };
}
export function travelDates(localDate: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(localDate, i);
    return { date, weekday: getWeekdayShort(date), relativeLabel: relative(i) };
  });
}
const displayDate = (date: string) =>
  getWeekdayShort(date) +
  ' ' +
  Number(date.slice(8)) +
  ' ' +
  new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z'),
  );
export function tripRange(
  input: Pick<TripInput, 'when' | 'startDate' | 'days'>,
  localDate: string,
  maxDays = 7,
): Pick<TripPlan['trip'], 'startDate' | 'endDate' | 'days' | 'label' | 'resolvedFrom' | 'when'> {
  const fail = (path: string, message: string) =>
    new AppError('VALIDATION_ERROR', message, [{ path, message, ...windowFor(localDate) }]);
  let { startDate, days } = input;
  const { when } = input;
  let endDate: string;
  if (when) {
    const parsed = parseWhen(when, { mode: 'forecast', localToday: localDate });
    if ('ok' in parsed) throw fail('when', parsed.error.message);
    ({ startDate, endDate } = parsed);
  } else {
    if (!startDate || !days) throw fail('startDate', 'Enter a start date and trip length.');
    endDate = addDays(startDate, days - 1);
  }
  days = daysBetweenInclusive(startDate, endDate);
  if (days < 1 || days > maxDays)
    throw fail(when ? 'when' : 'days', 'Plan a trip of one to ' + maxDays + ' days.');
  const { from, to } = windowFor(localDate);
  if (startDate < from || endDate > to)
    throw fail(
      when ? 'when' : 'startDate',
      'Trip dates must fall between ' + from + ' and ' + to + ' for this destination.',
    );
  return {
    startDate,
    endDate,
    days,
    when: when ?? null,
    resolvedFrom: when ? 'when' : 'dates',
    label: displayDate(startDate) + (startDate === endDate ? '' : ' – ' + displayDate(endDate)),
  };
}
