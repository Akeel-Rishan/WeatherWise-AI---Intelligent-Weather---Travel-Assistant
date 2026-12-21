// Step 25 sections 5.4 and 9. Calendar and score invariants across generated inputs.
import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import {
  addDays,
  daysBetweenInclusive,
  getWeekdayShort,
} from '../../src/modules/weather/lib/time.js';
import { splitDateRange, validateDateRange } from '../../src/modules/weather/lib/date-range.js';
import { parseWhen } from '../../src/modules/ai/lib/when-parser.js';
import { scoreTrip, TRIP_FORMULA } from '../../src/modules/destinations/scoring/trip-score.js';
import { roundOne, roundWhole, unitsFor } from '../../src/modules/weather/lib/units.js';

const cases = { numRuns: Number(process.env.FC_RUNS ?? 200) };
const date = fc
  .date({ min: new Date('1970-01-01Z'), max: new Date('2099-12-01Z'), noInvalidDate: true })
  .map((value) => value.toISOString().slice(0, 10));

it('keeps UTC calendar arithmetic reversible through leap days and time zone offsets', () => {
  fc.assert(
    fc.property(date, fc.integer({ min: 0, max: 366 }), (day, length) => {
      const next = addDays(day, length);
      expect(addDays(next, -length)).toBe(day);
      expect(daysBetweenInclusive(day, next)).toBe(length + 1);
      expect(getWeekdayShort(day)).toBe(
        new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(
          new Date(day),
        ),
      );
    }),
    cases,
  );
});

it('round-trips bounded forecast ranges and resolves weekend days', () => {
  fc.assert(
    fc.property(date, fc.integer({ min: 0, max: 6 }), (localToday, offset) => {
      const end = addDays(localToday, offset);
      const result = parseWhen(localToday + '..' + end, { localToday, mode: 'forecast' });
      expect(result).toMatchObject({ startDate: localToday, endDate: end, kind: 'range' });
      const weekend = parseWhen('this_weekend', { localToday, mode: 'forecast' });
      expect(weekend).toHaveProperty('endDate');
      if ('endDate' in weekend) expect(getWeekdayShort(weekend.endDate)).toBe('Sun');
    }),
    cases,
  );
});

it('assigns the inclusive archive cutoff exactly once with no gaps', () => {
  fc.assert(
    fc.property(
      date,
      fc.integer({ min: 0, max: 7 }),
      fc.integer({ min: 0, max: 7 }),
      (cutoff, before, after) => {
        const start = addDays(cutoff, -before),
          end = addDays(cutoff, after);
        expect(splitDateRange({ startDate: start, endDate: end }, cutoff)).toEqual({
          archive: { startDate: start, endDate: cutoff },
          recent: after ? { startDate: addDays(cutoff, 1), endDate: end } : null,
        });
      },
    ),
    cases,
  );
});

it('bounds the trip score by its scored days and ignores missing days', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 7 }),
      (values) => {
        const days = values.map((score) => ({ score, confidence: 'high' as const }));
        const actual = scoreTrip([...days, { score: null, confidence: 'low' }]);
        expect(actual.tripScore).toBeGreaterThanOrEqual(Math.min(...values));
        expect(actual.tripScore).toBeLessThanOrEqual(Math.max(...values));
        expect(actual.tripScore).toBe(scoreTrip(days).tripScore);
      },
    ),
    cases,
  );
});

it('weights the weakest trip day at 30 percent', () => {
  expect(
    scoreTrip([
      { score: 20, confidence: 'high' },
      { score: 100, confidence: 'medium' },
    ]),
  ).toEqual({ tripScore: 48, confidence: 'medium', coverage: { daysScored: 2, daysRequested: 2 } });
  expect(TRIP_FORMULA).toBe('70% average of daily best-window scores + 30% weakest day');
});

it('preserves confidence at exactly 60 percent coverage and reports all missing days', () => {
  const missing = { score: null, confidence: 'low' as const };
  const good = { score: 80, confidence: 'high' as const };
  expect(scoreTrip([good, good, good, missing, missing])).toEqual({
    tripScore: 80,
    confidence: 'high',
    coverage: { daysScored: 3, daysRequested: 5 },
  });
  expect(scoreTrip([missing, missing]).coverage).toEqual({ daysScored: 0, daysRequested: 2 });
});

it('accepts the first archive day and preserves a recent start after the cutoff', () => {
  expect(
    validateDateRange(
      { startDate: '1940-01-01', endDate: '1940-01-01' },
      {
        minDate: '1940-01-01',
        maxDays: 366,
        utcToday: '2026-12-19',
      },
    ),
  ).toEqual([]);
  const recent = { startDate: '2026-12-15', endDate: '2026-12-18' };
  expect(splitDateRange(recent, '2026-12-12')).toEqual({ archive: null, recent });
});

it('preserves missing whole-number measurements and rounds decimal half steps', () => {
  expect(roundWhole(undefined)).toBeNull();
  expect(roundOne(0.35)).toBe(0.4);
  expect(unitsFor('celsius').temperature).toBe('°C');
});
