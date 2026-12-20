import { describe, expect, it } from 'vitest';
import { clockInTimeZone } from '../../weather/lib/time.js';
import { parseWhen, validateWhen } from './when-parser.js';

const saturday = '2026-12-19';
const forecast = (when: string, localToday = saturday) =>
  parseWhen(when, { localToday, mode: 'forecast' });
const historical = (when: string, localToday = saturday) =>
  parseWhen(when, { localToday, mode: 'historical' });

describe('local forecast grammar', () => {
  it.each([
    ['today', saturday, saturday],
    ['tomorrow', '2026-12-20', '2026-12-20'],
    ['day_after_tomorrow', '2026-12-21', '2026-12-21'],
    ['this_weekend', saturday, '2026-12-20'],
    ['next_weekend', '2026-12-26', '2026-12-27'],
    ['saturday', saturday, saturday],
    ['sunday', '2026-12-20', '2026-12-20'],
    ['monday', '2026-12-21', '2026-12-21'],
    ['next_5_days', saturday, '2026-12-23'],
  ])('%s has the expected range', (keyword, startDate, endDate) =>
    expect(forecast(keyword)).toMatchObject({ startDate, endDate }),
  );
  it.each([
    ['this_weekend', '2026-12-20', '2026-12-20', '2026-12-20'],
    ['next_weekend', '2026-12-20', '2026-12-26', '2026-12-27'],
    ['this_weekend', '2026-12-21', '2026-12-26', '2026-12-27'],
    ['this_weekend', '2026-12-25', '2026-12-26', '2026-12-27'],
    ['this_weekend', '2026-12-30', '2027-01-02', '2027-01-03'],
    ['tomorrow', '2028-02-28', '2028-02-29', '2028-02-29'],
  ])('computes %s from %s', (keyword, today, startDate, endDate) =>
    expect(forecast(keyword, today)).toMatchObject({ startDate, endDate }),
  );
  it('distinguishes weekend calendar rules from the seven day provider limit', () => {
    const friday = forecast('this_weekend', '2026-12-25');
    if ('ok' in friday) throw new Error('Expected a range');
    expect(validateWhen(friday, '2026-12-25', { mode: 'forecast', maxDays: 7 })).toBeUndefined();
    for (const where of ['next_weekend', '2026-12-18', '2026-12-26']) {
      const range = forecast(where);
      if ('ok' in range) throw new Error('Expected a range');
      expect(validateWhen(range, saturday, { mode: 'forecast', maxDays: 7 })).toMatchObject({
        error: { code: 'DATE_OUT_OF_RANGE', validRange: { from: saturday, to: '2026-12-25' } },
      });
    }
  });
  it('resolves across time zones with the same instant and honors DST offsets', () => {
    const time = new Date('2026-12-19T03:00:00Z');
    const auckland = clockInTimeZone(time, 'Pacific/Auckland');
    const losAngeles = clockInTimeZone(time, 'America/Los_Angeles');
    expect(auckland).toEqual({
      timezone: 'Pacific/Auckland',
      localDate: saturday,
      localTime: '16:00',
      weekday: 'Sat',
      utcOffsetSeconds: 46800,
    });
    expect(losAngeles).toMatchObject({
      localDate: '2026-12-18',
      localTime: '19:00',
      utcOffsetSeconds: -28800,
    });
    expect(forecast('tomorrow', auckland.localDate)).toMatchObject({ startDate: '2026-12-20' });
    expect(forecast('tomorrow', losAngeles.localDate)).toMatchObject({ startDate: saturday });
    expect(forecast('this_weekend', auckland.localDate)).toEqual(
      forecast('this_weekend', losAngeles.localDate),
    );
    expect(historical('yesterday', auckland.localDate)).toMatchObject({ startDate: '2026-12-18' });
    expect(historical('yesterday', losAngeles.localDate)).toMatchObject({
      startDate: '2026-12-17',
    });
  });
});

describe('historical calendar', () => {
  it.each([
    ['yesterday', saturday, '2026-12-18', '2026-12-18'],
    ['last_7_days', saturday, '2026-12-12', '2026-12-18'],
    ['last_30_days', saturday, '2026-11-19', '2026-12-18'],
    ['last_week', '2026-12-21', '2026-12-14', '2026-12-20'],
    ['last_month', '2027-01-08', '2026-12-01', '2026-12-31'],
    ['month_to_date', saturday, '2026-12-01', '2026-12-18'],
    ['2026-12-01..2026-12-10', saturday, '2026-12-01', '2026-12-10'],
  ])('computes %s from %s', (keyword, today, startDate, endDate) =>
    expect(historical(keyword, today)).toMatchObject({ startDate, endDate }),
  );
  it('rejects invalid syntax, unfinished days and oversized ranges', () => {
    expect(historical('month_to_date', '2026-12-01')).toMatchObject({
      error: { code: 'INVALID_ARGUMENTS' },
    });
    expect(forecast('2026-02-29')).toMatchObject({
      error: { message: expect.stringContaining('day_after_tomorrow') },
    });
    for (const when of ['2024-01-01..2025-03-01', saturday, '1939-01-01']) {
      const range = historical(when);
      if ('ok' in range) throw new Error('Expected a range');
      expect(
        validateWhen(range, saturday, { mode: 'historical', minDate: '1940-01-01', maxDays: 366 }),
      ).toMatchObject({ error: { code: 'DATE_OUT_OF_RANGE' } });
    }
  });
});
