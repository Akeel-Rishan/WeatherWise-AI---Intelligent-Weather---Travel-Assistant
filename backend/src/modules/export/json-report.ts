import type { ReportInput } from './export.types.js';

export const schemaVersion = 1;
export const generator = 'WeatherWise AI';

export function buildJsonSummary({ result, place, record, generatedAt }: ReportInput) {
  const { location, range, unit, units, summary, stats, meta } = result;
  return {
    schemaVersion,
    generatedAt: generatedAt.toISOString(),
    generator,
    source: {
      sources: meta.sources,
      attribution: meta.attribution,
      fetchedAt: meta.fetchedAt,
      containsProvisionalData: meta.containsProvisionalData,
    },
    location: {
      name: place.name,
      admin1: place.admin1,
      country: place.country,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      timezoneAbbreviation: location.timezoneAbbreviation,
      utcOffsetSeconds: location.utcOffsetSeconds,
      elevation: location.elevation,
    },
    range,
    unit,
    units,
    summary,
    aiSummary: null,
    stats,
    record: record ?? null,
  };
}

export function buildJsonReport(input: ReportInput) {
  const { record, ...summary } = buildJsonSummary(input);
  return { ...summary, daily: input.result.daily, record };
}

export function serializeJson(report: object) {
  return JSON.stringify(report, null, 2) + '\n';
}
