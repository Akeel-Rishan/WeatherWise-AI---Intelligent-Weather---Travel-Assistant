import type { HistoricalWeatherResult } from '@/types/historical';
import type { SavedRecordDetail } from '@/types/history';

import { isDegraded } from './format-record';

export const historicalAttribution = 'Weather data by Open-Meteo.com (CC BY 4.0)';

export function savedTimezoneOffset(timezone: string | null, instant: string) {
  if (!timezone) return null;
  try {
    const offset = new Intl.DateTimeFormat('en', { timeZone: timezone, timeZoneName: 'longOffset' })
      .formatToParts(new Date(instant))
      .find((part) => part.type === 'timeZoneName')?.value;
    if (offset === 'GMT') return 0;
    const parts = offset?.match(/^GMT([+-])(\d\d):(\d\d)$/);
    return parts
      ? (parts[1] === '-' ? -1 : 1) * (Number(parts[2]) * 3600 + Number(parts[3]) * 60)
      : null;
  } catch {
    return null;
  }
}

export function toHistoricalResult(
  detail: SavedRecordDetail,
): { degraded: true; result: null } | { degraded: false; result: HistoricalWeatherResult } {
  if (isDegraded(detail) || !detail.stats) return { degraded: true, result: null };

  const { latitude, longitude, timezone } = detail.location;
  const sourceLabels = {
    archive: 'Open-Meteo Historical Weather API (ERA5)',
    'recent-model': 'Open-Meteo Forecast API (recent days)',
  };
  const sources = [...new Set(detail.daily.map(({ origin }) => sourceLabels[origin]))];
  return {
    degraded: false,
    result: {
      location: {
        latitude,
        longitude,
        requestedLatitude: latitude,
        requestedLongitude: longitude,
        timezone: timezone ?? 'UTC',
        timezoneAbbreviation: null,
        utcOffsetSeconds: savedTimezoneOffset(timezone, detail.fetchedAt) ?? 0,
        elevation: null,
      },
      range: { startDate: detail.startDate, endDate: detail.endDate, days: detail.days },
      unit: detail.unit,
      units: detail.units,
      daily: detail.daily,
      stats: detail.stats,
      summary: detail.summary ?? '',
      meta: {
        sources: sources.length ? sources : [detail.dataSource],
        attribution: historicalAttribution,
        fetchedAt: detail.fetchedAt,
        cached: false,
        stale: false,
        containsProvisionalData: detail.containsProvisionalData,
      },
    },
  };
}
