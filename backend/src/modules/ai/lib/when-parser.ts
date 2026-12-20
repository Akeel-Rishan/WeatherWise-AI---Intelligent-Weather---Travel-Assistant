import { validateCompletedDays, validateDateRange } from '../../weather/lib/date-range.js';
import {
  addDays,
  daysBetweenInclusive,
  getWeekdayShort,
  isValidDateString,
} from '../../weather/lib/time.js';
import { fail } from '../tools/types.js';

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const forecastGrammar =
  'today, tomorrow, day_after_tomorrow, this_weekend, next_weekend, monday through sunday, next_3_days, next_5_days, next_7_days, YYYY-MM-DD, or YYYY-MM-DD..YYYY-MM-DD';
export const historicalGrammar =
  'yesterday, last_7_days, last_30_days, last_week, last_month, month_to_date, YYYY-MM-DD, or YYYY-MM-DD..YYYY-MM-DD';
export type WhenMode = 'forecast' | 'historical';
export type ParsedWhen = {
  startDate: string;
  endDate: string;
  label: string;
  kind: 'date' | 'range' | 'relative';
};

export function parseWhen(
  input: string,
  { localToday, mode }: { localToday: string; mode: WhenMode },
) {
  const value = input.trim().toLowerCase();
  const dow = shortDays.indexOf(getWeekdayShort(localToday));
  const day = (offset: number) => addDays(localToday, offset);
  function relative(
    startDate: string,
    endDate = startDate,
    label = value.replaceAll('_', ' '),
  ): ParsedWhen {
    return { startDate, endDate, label, kind: 'relative' };
  }

  const [startDate, endDate = startDate, ...extra] = value.split('..');
  if (
    !extra.length &&
    isValidDateString(startDate) &&
    isValidDateString(endDate) &&
    startDate <= endDate
  ) {
    return {
      startDate,
      endDate,
      label: value,
      kind: value.includes('..') ? 'range' : 'date',
    } satisfies ParsedWhen;
  }
  if (mode === 'forecast') {
    const offset = ['today', 'tomorrow', 'day_after_tomorrow'].indexOf(value);
    if (offset !== -1) return relative(day(offset));
    const weekday = weekdays.indexOf(value);
    if (weekday !== -1) return relative(day((weekday - dow + 7) % 7));
    const match = /^next_([357])_days$/.exec(value);
    if (match) return relative(localToday, day(Number(match[1]) - 1));
    if (value === 'this_weekend')
      return dow === 0
        ? relative(localToday, localToday, 'rest of the weekend')
        : relative(day(6 - dow), day(7 - dow));
    if (value === 'next_weekend') {
      const saturday = dow === 0 ? 6 : 13 - dow;
      return relative(day(saturday), day(saturday + 1));
    }
  } else {
    if (value === 'yesterday') return relative(day(-1));
    if (value === 'last_7_days') return relative(day(-7), day(-1));
    if (value === 'last_30_days') return relative(day(-30), day(-1));
    if (value === 'last_week') {
      const sinceMonday = (dow + 6) % 7;
      return relative(day(-sinceMonday - 7), day(-sinceMonday - 1));
    }
    const first = localToday.slice(0, 7) + '-01';
    if (value === 'month_to_date') {
      if (first === localToday)
        return fail(
          'INVALID_ARGUMENTS',
          'This month has no completed days yet. Try yesterday or last_month.',
        );
      return relative(first, day(-1));
    }
    if (value === 'last_month') {
      const last = addDays(first, -1);
      return relative(last.slice(0, 7) + '-01', last);
    }
  }
  return fail(
    'INVALID_ARGUMENTS',
    'Use ' + (mode === 'forecast' ? forecastGrammar : historicalGrammar) + '.',
  );
}

export function validateWhen(
  range: ParsedWhen,
  localToday: string,
  limits:
    | { mode: 'forecast'; maxDays: number }
    | { mode: 'historical'; minDate: string; maxDays: number },
) {
  if (limits.mode === 'historical') {
    const validRange = { from: limits.minDate, to: addDays(localToday, -1) };
    const issue =
      validateDateRange(range, {
        minDate: limits.minDate,
        maxDays: limits.maxDays,
        utcToday: localToday,
      })[0] ?? validateCompletedDays(range.endDate, localToday);
    return issue ? fail('DATE_OUT_OF_RANGE', issue.message, { validRange }) : undefined;
  }
  const validRange = { from: localToday, to: addDays(localToday, 6) };
  if (range.startDate < validRange.from || range.endDate > validRange.to) {
    return fail(
      'DATE_OUT_OF_RANGE',
      'Forecasts cover ' +
        validRange.from +
        ' to ' +
        validRange.to +
        ' for this location. For earlier dates use getHistoricalWeather.',
      { validRange },
    );
  }
  if (daysBetweenInclusive(range.startDate, range.endDate) > limits.maxDays) {
    return fail(
      'INVALID_ARGUMENTS',
      limits.maxDays === 1
        ? 'Hourly forecasts require a single day.'
        : 'This tool accepts up to ' + limits.maxDays + ' days.',
    );
  }
  return undefined;
}
