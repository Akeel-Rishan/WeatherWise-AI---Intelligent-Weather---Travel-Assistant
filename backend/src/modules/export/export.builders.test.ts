import { describe, expect, it } from 'vitest';

import type { SavedRecordDetail } from '../history/history.types.js';
import { historicalExample } from '../weather/historical.examples.js';

import { encodeCsv } from './csv.js';
import {
  buildListExport,
  buildListJson,
  buildRecordExport,
  dailyColumns,
  fromHistoricalResult,
  fromSavedRecord,
  listColumns,
} from './export.builders.js';
import { jsonListSchema, jsonReportSchema } from './export.schemas.js';
import { buildFilename, buildListFilename, contentDisposition } from './filename.js';
import { buildJsonReport } from './json-report.js';

const now = new Date('2026-12-19T18:32:01Z');
const place = { name: 'Pointe-à-Pitre', admin1: null, country: 'Guadeloupe' };
const record: SavedRecordDetail = {
  id: 'f512bb89-1433-48fe-a87e-26142fdaf39e',
  location: { ...place, latitude: 6.9271, longitude: 79.8612, timezone: 'Asia/Colombo' },
  ...historicalExample.range,
  unit: historicalExample.unit,
  units: historicalExample.units,
  stats: historicalExample.stats,
  daily: historicalExample.daily,
  summary: historicalExample.summary,
  notes: '-5 is cold, "quoted"\nSecond line',
  dataSource: 'Open-Meteo',
  fetchedAt: now.toISOString(),
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  containsProvisionalData: false,
  integrity: 'ok',
};

describe('CSV encoder', () => {
  it('writes RFC-style fields, preserves Unicode and long fields, and controls the BOM', () => {
    const unicode = 'සිංහල தமிழ் à 😀';
    const long = 'a'.repeat(9000);
    expect(
      encodeCsv([
        [
          'plain',
          'comma,here',
          '"quote"',
          ' LF\r\nnew\nline',
          'space ',
          null,
          undefined,
          true,
          false,
        ],
        [unicode, long],
      ]),
    ).toBe(
      '\uFEFFplain,"comma,here","""quote"""," LF\nnew\nline","space ",,,true,false\r\n' +
        unicode +
        ',' +
        long +
        '\r\n',
    );
    expect(encodeCsv([['no BOM']], { bom: false })).toBe('no BOM\r\n');
  });

  it('keeps signed numbers numeric, expands exponent notation and omits nonfinite values', () => {
    expect(encodeCsv([[-2.5, 1e21, -1.234e-8, Infinity, -Infinity, NaN, 0]], { bom: false })).toBe(
      '-2.5,1000000000000000000000,-0.00000001234,,,,0\r\n',
    );
  });

  it('neutralizes formula-like strings after cleaning control characters', () => {
    expect(
      encodeCsv(
        [
          [
            '=1+2',
            '+text',
            '-5 text',
            '@text',
            '\ttext',
            '\rtext',
            '\0=hidden',
            ' \u00a0＝wide',
            'normal =,+,-,@',
          ],
        ],
        { bom: false },
      ),
    ).toBe(
      "'=1+2,'+text,'-5 text,'@text,'text,'text,'=hidden,' \u00a0＝wide,\"normal =,+,-,@\"\r\n",
    );
    expect(encodeCsv([['inside\0a\x7fb', '\nline']], { bom: false })).toBe(
      'insideab,"\'\nline"\r\n',
    );
  });
});

describe('weather export builders', () => {
  it('keeps the daily column order and stored precision for both units', () => {
    expect(dailyColumns('celsius').join(',')).toBe(
      'location_name,admin1,country,latitude,longitude,timezone,date,weekday,condition,temperature_max_c,temperature_min_c,temperature_mean_c,feels_like_max_c,feels_like_min_c,precipitation_sum_mm,rain_sum_mm,snowfall_sum_cm,precipitation_hours,wind_speed_max_kmh,wind_gusts_max_kmh,sunrise,sunset,daylight_hours,data_origin,provisional,data_source',
    );
    const input = fromHistoricalResult(
      {
        ...historicalExample,
        unit: 'fahrenheit',
        units: { ...historicalExample.units, temperature: '°F' },
        daily: [
          {
            ...historicalExample.daily[0],
            temperatureMax: 89.123456,
            temperatureMin: -2.5,
            temperatureMean: null,
          },
        ],
      },
      place,
      now,
    );
    const file = buildRecordExport(input, { format: 'csv' });
    expect(file.body.split('\r\n')[0]).toContain(
      'temperature_max_f,temperature_min_f,temperature_mean_f',
    );
    expect(file.body.split('\r\n')[1]).toContain(',89.123456,-2.5,,');
    expect(file.filename).toBe('weatherwise_pointe-a-pitre_2026-12-01_2026-12-03_f.csv');
  });

  it('adds a report preamble, blank separator and protected saved notes', () => {
    const file = buildRecordExport(fromSavedRecord(record, now), {
      format: 'csv',
      layout: 'report',
    });
    expect(file.body).toContain(
      '\uFEFFReport,WeatherWise AI weather report\r\nGenerated,2026-12-19T18:32:01.000Z\r\n',
    );
    expect(file.body).toContain(
      'AI summary,\r\nNotes,"\'-5 is cold, ""quoted""\nSecond line"\r\n\r\nlocation_name',
    );
    expect(file.filename).toMatch(/_report\.csv$/);
  });

  it('versions JSON, preserves nulls and the complete statistics and daily records, and keeps stable top-level keys', () => {
    const input = fromSavedRecord(record, now);
    const body = buildRecordExport(input, { format: 'json', layout: 'report' });
    const json = jsonReportSchema.parse(JSON.parse(body.body));
    expect(json).toMatchObject({
      aiSummary: null,
      daily: record.daily,
      stats: record.stats,
      record: { notes: record.notes },
      location: { elevation: null },
    });
    expect(Object.keys(buildJsonReport(input))).toEqual([
      'schemaVersion',
      'generatedAt',
      'generator',
      'source',
      'location',
      'range',
      'unit',
      'units',
      'summary',
      'aiSummary',
      'stats',
      'daily',
      'record',
    ]);
    expect(body.body.startsWith('{\n  "schemaVersion": 1,')).toBe(true);
    expect(body.body.endsWith('\n')).toBe(true);
    expect(body.filename).not.toContain('_report');
  });

  it('writes neutral mixed-unit list columns and keeps degraded rows with empty statistics', () => {
    const records: SavedRecordDetail[] = [
      record,
      {
        ...record,
        integrity: 'degraded',
        unit: 'fahrenheit',
        units: { ...record.units, temperature: '°F' },
      },
    ];
    const filters = { sortBy: 'createdAt', order: 'desc' } as const;
    const csv = buildListExport(records, filters, now, 'csv').body;
    expect(listColumns.join(',')).toBe(
      'record_id,location_name,admin1,country,latitude,longitude,timezone,start_date,end_date,days,unit,temperature_min,temperature_min_date,temperature_max,temperature_max_date,temperature_mean,precipitation_total_mm,rainy_days,days_with_data,days_missing,provisional_days,contains_provisional_data,summary,notes,data_source,fetched_at,created_at,updated_at,integrity',
    );
    expect(csv.startsWith('\uFEFF' + listColumns.join(','))).toBe(true);
    expect(csv).toContain(',fahrenheit,,,,,,,,,,,false,');
    expect(csv.split('\r\n')[2]).toMatch(/,degraded$/);
    const json = jsonListSchema.parse(buildListJson(records, filters, now));
    expect(json.count).toBe(2);
    expect(json.records[1]).toMatchObject({
      integrity: 'degraded',
      stats: null,
      unit: 'fahrenheit',
    });
    expect(Object.hasOwn(buildListJson(records, filters, now).records[0], 'daily')).toBe(false);
    expect(json.filters).toMatchObject({ q: null, order: 'desc' });
  });
});

it('makes filenames ASCII, bounded, deterministic and safe in both disposition parameters', () => {
  const options = {
    startDate: '2026-12-01',
    endDate: '2026-12-10',
    unit: 'fahrenheit',
    format: 'csv',
    layout: 'report',
  } as const;
  expect(buildFilename({ ...options, place: 'Pointe-à-Pitre / café"' })).toBe(
    'weatherwise_pointe-a-pitre-cafe_2026-12-01_2026-12-10_f_report.csv',
  );
  expect(buildFilename({ ...options, place: 'தமிழ் \\ සිංහල' })).toContain('_location_');
  expect(buildFilename({ ...options, place: 'x'.repeat(90) }).split('_')[1]).toHaveLength(40);
  expect(buildListFilename(now, 12, 'json')).toBe('weatherwise_history_2026-12-19_12-records.json');
  expect(contentDisposition('é /\\name"\n.csv')).toBe(
    'attachment; filename="__name.csv"; filename*=UTF-8\'\'%C3%A9%20name.csv',
  );
});
