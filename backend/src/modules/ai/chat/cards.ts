import type { ToolMeta } from '../tools/types.js';
import {
  resolvedLocation,
  type Card,
  type ChatResponse,
  type Clarification,
} from './chat.schemas.js';
import { object, string, type ToolExecution } from './data.js';

const types: Record<string, Card['type']> = {
  getCurrentWeather: 'current',
  getWeatherForecast: 'forecast',
  getHourlyForecast: 'hourly',
  getHistoricalWeather: 'historical',
  getSavedWeather: 'saved',
  calculateActivityScore: 'activity',
  findBestTimeWindow: 'activity',
  compareDestinations: 'comparison',
  generateTravelRecommendations: 'trip',
};
const labels: Record<string, string> = {
  resolveLocation: 'Location lookup',
  getCurrentWeather: 'Current weather',
  getWeatherForecast: 'Forecast',
  getHourlyForecast: 'Hourly forecast',
  getHistoricalWeather: 'Historical weather',
  getSavedWeather: 'Saved weather',
  calculateActivityScore: 'Activity suitability',
  findBestTimeWindow: 'Best activity windows',
  compareDestinations: 'Destination comparison',
  generateTravelRecommendations: 'Trip plan',
};

export function placeKey(location?: { latitude: number; longitude: number } | null) {
  return location ? location.latitude.toFixed(4) + ',' + location.longitude.toFixed(4) : '';
}
export function labelFor(name: string) {
  return labels[name] ?? 'Tool lookup';
}
export function reportTool(entry: ToolExecution) {
  const { name, result, durationMs } = entry;
  const place = result.ok ? result.meta.location?.name.text : undefined;
  const period = result.ok ? string(object(entry.args).when)?.replaceAll('_', ' ') : undefined;
  return {
    name: labels[name] ? name : 'unknown',
    ok: result.ok,
    label: [labelFor(name), place, period].filter(Boolean).join(' · '),
    durationMs,
  };
}
export function getClarification(entries: ToolExecution[]): Clarification | null {
  for (const { result } of [...entries].reverse()) {
    const data = result.ok ? object(result.data) : {};
    const raw =
      result.ok && data.status === 'ambiguous'
        ? data.candidates
        : !result.ok && result.error.code === 'NEEDS_CLARIFICATION'
          ? result.error.candidates
          : undefined;
    const options = resolvedLocation.array().max(5).safeParse(raw).data;
    if (options?.length)
      return {
        kind: 'location',
        question:
          !result.ok && result.error.ambiguousFor
            ? 'Which ' + result.error.ambiguousFor + ' did you mean?'
            : 'Which place did you mean?',
        options,
        ...(!result.ok && result.error.ambiguousFor
          ? { ambiguousFor: result.error.ambiguousFor }
          : {}),
      };
  }
  return null;
}
export function clarificationText(clarification: Clarification) {
  return (
    clarification.question +
    '\n\n' +
    clarification.options.map((option) => '- ' + option.displayName.text).join('\n')
  );
}

export function buildCards(entries: ToolExecution[], fallbackUnit: Card['unit']) {
  const cards: Card[] = [];
  const seen = new Set<string>();
  for (const { name, result } of [...entries].reverse()) {
    const type = types[name];
    if (!type || !result.ok) continue;
    const data = object(result.data);
    const record = object(data.record);
    const location =
      result.meta.location ?? resolvedLocation.safeParse(record.location).data ?? null;
    const key = type + '|' + placeKey(location);
    if (seen.has(key) || !Object.keys(data).length) continue;
    seen.add(key);
    const units = result.meta.units ?? null;
    const unit =
      record.unit === 'fahrenheit' || units?.temperature === '°F'
        ? 'fahrenheit'
        : record.unit === 'celsius' || units?.temperature === '°C'
          ? 'celsius'
          : fallbackUnit;
    const { fetchedAt, cached, stale, timezone, localDate } = result.meta;
    cards.push({
      type,
      title: labelFor(name),
      location,
      unit,
      units,
      data,
      meta: {
        fetchedAt: fetchedAt ?? null,
        cached: cached ?? false,
        stale: stale ?? false,
        timezone: timezone ?? location?.timezone ?? null,
        localDate: localDate ?? null,
      },
    });
    if (cards.length === 3) break;
  }
  return cards;
}
export function buildSources(entries: ToolExecution[]) {
  const seen = new Map<string, ChatResponse['sources'][number]>();
  for (const { result } of entries) {
    if (!result.ok) continue;
    const { location, cached, stale, fetchedAt }: ToolMeta = result.meta;
    for (const name of result.meta.sources) {
      const key = name + '|' + placeKey(location);
      const previous = seen.get(key);
      seen.set(key, {
        name,
        location,
        cached: cached ?? false,
        stale: stale || previous?.stale || false,
        fetchedAt: fetchedAt ?? previous?.fetchedAt ?? null,
      });
    }
  }
  return [...seen.values()];
}
