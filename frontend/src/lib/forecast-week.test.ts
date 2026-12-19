import { expect, it } from 'vitest';

import { getRangeBarPosition, getWeekRange } from './forecast-week';

it('computes one range from the available daily highs and lows', () => {
  expect(
    getWeekRange([
      { temperatureMin: 12, temperatureMax: 22 },
      { temperatureMin: null, temperatureMax: 27 },
      { temperatureMin: 9, temperatureMax: null },
    ]),
  ).toEqual({ min: 9, max: 27 });
  expect(getWeekRange([{ temperatureMin: null, temperatureMax: null }])).toEqual({
    min: null,
    max: null,
  });
});

it('positions ranges, clamps edges and keeps even flat readings visible', () => {
  expect(getRangeBarPosition(10, 30, 10, 30)).toEqual({ leftPct: 0, widthPct: 100 });
  expect(getRangeBarPosition(12, 14, 10, 30)).toEqual({ leftPct: 10, widthPct: 10 });
  expect(getRangeBarPosition(31, 34, 10, 30)).toEqual({ leftPct: 92, widthPct: 8 });
  expect(getRangeBarPosition(10, 10, 10, 10)).toEqual({ leftPct: 46, widthPct: 8 });
  expect(getRangeBarPosition(-2, -1, 10, 30)).toEqual({ leftPct: 0, widthPct: 8 });
  expect(getRangeBarPosition(null, 10, 10, 30)).toBeNull();
});
