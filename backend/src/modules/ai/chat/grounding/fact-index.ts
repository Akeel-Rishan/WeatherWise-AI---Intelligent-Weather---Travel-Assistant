import type { ToolResult } from '../../tools/types.js';
import { number, object, weatherUnit } from '../data.js';
import type { FactClass } from './extract-claims.js';

type Unit = 'celsius' | 'fahrenheit';
export type Fact = { value: number; class: FactClass; unit?: Unit; derived?: boolean };
export type FactIndex = { facts: Fact[]; weatherToolsUsed: boolean };
const fields: Record<FactClass, ReadonlySet<string>> = {
  temperature: new Set([
    'temperature',
    'feelsLike',
    'high',
    'low',
    'feelsLikeHigh',
    'feelsLikeLow',
    'feelsLikeMin',
    'feelsLikeMax',
    'minTemp',
    'maxTemp',
    'temperatureMax',
    'temperatureMin',
    'avgTemp',
  ]),
  percent: new Set([
    'humidity',
    'precipitationProbability',
    'cloudCover',
    'rainChance',
    'rainChanceMax',
    'peakRainChance',
    'peakChance',
    'rainChanceNow',
    'maxChance',
    'humidityMax',
    'humidityAvg',
    'rainPeak',
  ]),
  speed: new Set([
    'speed',
    'gusts',
    'windSpeed',
    'windGusts',
    'windMax',
    'gustMax',
    'maxSpeed',
    'windAvg',
  ]),
  precipitation: new Set([
    'precipitationNow',
    'rainTotalMm',
    'rainMm',
    'totalRainMm',
    'totalMm',
    'wettestDay',
  ]),
  pressure: new Set(['pressure']),
  uv: new Set(['uvIndex', 'uvMax']),
  count: new Set([
    'days',
    'daysWithData',
    'daysMissing',
    'rainyDays',
    'dryDays',
    'provisionalDays',
    'total',
  ]),
  score: new Set(['score', 'bestScore', 'tripScore', 'margin']),
};
const fieldClass = new Map(
  Object.entries(fields).flatMap(([kind, keys]) =>
    Array.from(keys, (key) => [key, kind as FactClass] as const),
  ),
);

export function buildFactIndex(
  results: ToolResult[],
  weatherToolsUsed = results.length > 0,
): FactIndex {
  const facts: Fact[] = [];
  let derived = 0;
  let base = 0;
  for (const result of results) {
    if (!result.ok) continue;
    const temps = new Map<Unit, Set<number>>();
    function visit(node: unknown, unit: Unit, path: string[], depth: number) {
      if (depth > 12 || base >= 400 || node == null) return;
      if (Array.isArray(node)) {
        for (const value of node) visit(value, unit, path, depth + 1);
        return;
      }
      const value = number(node);
      const key = path.at(-1) ?? '';
      const parent = path.at(-2) ?? '';
      if (value !== undefined) {
        const kind =
          (parent === 'scores' && path.includes('dayScores') ? 'score' : fieldClass.get(key)) ??
          (key === 'chance' && parent === 'peakRain' ? 'percent' : undefined) ??
          (key === 'value'
            ? (fieldClass.get(parent) ?? (path.includes('temperature') ? 'temperature' : undefined))
            : key === 'mean' && parent === 'temperature'
              ? 'temperature'
              : undefined);
        if (!kind) return;
        facts.push({ value, class: kind, ...(kind === 'temperature' ? { unit } : {}) });
        base++;
        if (kind === 'temperature' && Math.abs(value) < 200) {
          if (!temps.has(unit)) temps.set(unit, new Set());
          temps.get(unit)?.add(value);
        }
        return;
      }
      const record = object(node);
      const nextUnit =
        record.unit === 'fahrenheit' || record.unit === 'celsius' ? record.unit : unit;
      for (const [property, child] of Object.entries(record)) {
        if (
          property === 'location' ||
          property === 'notes' ||
          property === 'latitude' ||
          property === 'longitude' ||
          property === 'displayName'
        )
          continue;
        visit(child, nextUnit, [...path, property], depth + 1);
      }
    }
    visit(result.data, weatherUnit(result.meta), [], 0);
    for (const [unit, temp] of temps) {
      const values = [...temp];
      for (let i = 0; i < values.length && derived < 298; i++)
        for (let j = i + 1; j < values.length && derived < 298; j++) {
          facts.push(
            { value: Math.abs(values[i] - values[j]), class: 'temperature', unit, derived: true },
            { value: (values[i] + values[j]) / 2, class: 'temperature', unit, derived: true },
          );
          derived += 2;
        }
    }
    const payload = object(result.data);
    const daily = Array.isArray(payload.days)
      ? payload.days
      : Array.isArray(payload.daily)
        ? payload.daily
        : [];
    const rain = daily.map((entry) => {
      const row = object(entry);
      return number(row.rainTotalMm ?? row.rainMm);
    });
    if (derived < 300 && rain.length > 1 && rain.every((value) => value !== undefined)) {
      facts.push({
        value: rain.reduce((sum, v) => sum + (v ?? 0), 0),
        class: 'precipitation',
        derived: true,
      });
      derived++;
    }
  }
  return { facts, weatherToolsUsed };
}
