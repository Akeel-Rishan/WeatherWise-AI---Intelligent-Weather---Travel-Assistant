import { expect, it } from 'vitest';

import { normalizeLocationQuery, parseLocationQuery } from './locations.parser.js';

it.each([
  ['6.9271, 79.8612', 6.9271, 79.8612],
  ['6.9271,79.8612', 6.9271, 79.8612],
  ['6.9271 79.8612', 6.9271, 79.8612],
  ['6.9271° N, 79.8612° E', 6.9271, 79.8612],
  ['6.9271°S 79.8612°W', -6.9271, -79.8612],
  ['-6.9271 -79.8612', -6.9271, -79.8612],
])('parses the coordinate pair %s', (query, lat, lon) => {
  expect(parseLocationQuery(query)).toEqual({ kind: 'coordinates', lat, lon });
});

it.each([
  ['91,0', 'Latitude must be between -90 and 90'],
  ['0,-181', 'Longitude must be between -180 and 180'],
  ['91°S, 0°E', 'Latitude must be between -90 and 90'],
])('rejects out-of-range coordinates %s with a specific message', (query, message) => {
  expect(() => parseLocationQuery(query)).toThrow(
    expect.objectContaining({
      code: 'VALIDATION_ERROR',
      details: [{ path: 'q', message, source: 'query' }],
    }),
  );
});

it.each(['London', '00100', 'SW1A 1AA'])('treats %s as text', (query) => {
  expect(parseLocationQuery(query)).toEqual({ kind: 'text', query });
});

it('normalizes whitespace and control characters and measures the normalized length', () => {
  expect(normalizeLocationQuery('  London\u0000\t  Ontario\n')).toBe('London Ontario');
  expect(parseLocationQuery('  ' + 'A'.repeat(100) + '  ')).toMatchObject({ kind: 'text' });
  expect(() => parseLocationQuery('A'.repeat(101))).toThrow();
  expect(() => parseLocationQuery(' a ')).toThrow();
});
