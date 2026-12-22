import { expect, it } from 'vitest';
import { parseDailyCsv } from './downloads';

it('decodes UTF-8 labels, quotes, commas and empty daily values', () => {
  const csv = Buffer.from(
    '\uFEFFname,notes,covered\r\nÉlla,"Field, notes with ""quotes""",\r\n',
    'utf8',
  );
  expect(parseDailyCsv(csv)).toEqual([
    { name: 'Élla', notes: 'Field, notes with "quotes"', covered: '' },
  ]);
});

it('requires the documented UTF-8 BOM and CRLF record separators', () => {
  expect(() => parseDailyCsv(Buffer.from('date\r\n2026-12-19\r\n'))).toThrow('UTF-8 BOM');
  expect(() => parseDailyCsv(Buffer.from('\uFEFFdate\n2026-12-19\n'))).toThrow('CRLF');
});
