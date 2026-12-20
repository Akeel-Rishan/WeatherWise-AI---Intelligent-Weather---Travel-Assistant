import {
  formatPercent,
  formatPrecipitation,
  formatWeatherNumber,
  formatWind,
  missingWeatherValue,
} from '@/lib/format-weather';
import { formatLocalTime, formatShortDate } from '@/lib/local-time';
import type { WeatherCondition } from '@/types/weather';
import type { Card, CardOf } from '@/types/chat';
import { comparisonHref } from '@/lib/compare/search-params';

export const unitSymbol = (unit: Card['unit']) => (unit === 'fahrenheit' ? '°F' : '°C');
export function toComparisonView(card: CardOf<'comparison'>) {
  const { data } = card;
  const destinations = [...data.destinations]
    .sort((a, b) => a.index - b.index)
    .map(({ place }) => ({
      name: place.name.text,
      admin1: place.admin1?.text,
      country: place.country?.text,
      countryCode: place.countryCode ?? undefined,
      latitude: place.latitude,
      longitude: place.longitude,
    }));
  return {
    winner: data.winner,
    officialWarningsReminder: data.officialWarningsReminder,
    rows: data.destinations.map((row) => ({
      ...row,
      temperature: temperature(card, row.avgTemp),
      rain: formatPercent(row.rainPeak),
    })),
    href: comparisonHref({
      destinations,
      activity: data.activity.id,
      durationHours: data.activity.durationHours,
      startDate: data.range.startDate,
      endDate: data.range.endDate,
    }),
  };
}
const empty = missingWeatherValue;
function temperature(card: Card, value: number | null | undefined) {
  const number = formatWeatherNumber(value, 'auto');
  return number === empty ? empty : number + (card.units?.temperature ?? unitSymbol(card.unit));
}
export function chatCondition(
  label: string | null | undefined,
  category?: string | null,
  day?: boolean | null,
): WeatherCondition {
  const name = label ?? 'Conditions unavailable';
  const text = name.toLowerCase();
  const kind = category ?? text;
  const is = (pattern: RegExp) => pattern.test(kind + ' ' + text);
  const clear = is(/clear|sunny/),
    partly = is(/partly/);
  const icon = partly
    ? day === false
      ? 'partly-cloudy-night'
      : 'partly-cloudy-day'
    : clear
      ? day === false
        ? 'clear-night'
        : 'clear-day'
      : is(/thunder/)
        ? 'thunderstorm'
        : is(/snow/)
          ? 'snow'
          : is(/drizzle/)
            ? 'drizzle'
            : is(/rain|shower/)
              ? 'rain'
              : is(/fog|mist/)
                ? 'fog'
                : is(/cloud|overcast/)
                  ? 'cloudy'
                  : 'unknown';
  const known = icon === 'unknown' || partly ? 'cloudy' : icon.startsWith('clear') ? 'clear' : icon;
  return {
    code: null,
    label: name,
    description: name,
    icon,
    category: known as WeatherCondition['category'],
    isPrecipitation: /rain|snow|drizzle|thunderstorm/.test(icon),
    severity: 0,
  };
}
export function toCurrentView(card: CardOf<'current'>) {
  const d = card.data;
  const temp = (value: number | null | undefined) => temperature(card, value);
  const wind =
    card.units?.wind === 'km/h'
      ? formatWind(d.wind?.speed, 'km/h')
      : formatWeatherNumber(d.wind?.speed, 'auto');
  return {
    temperature: temp(d.temperature),
    condition: chatCondition(d.condition?.label, d.condition?.category, d.isDay),
    readings: [
      ['Feels like', temp(d.feelsLike)],
      ['High / Low', temp(d.today?.high) + ' / ' + temp(d.today?.low)],
      ['Rain chance', formatPercent(d.precipitationProbability)],
      ['Wind', wind === empty ? empty : [wind, d.wind?.direction].filter(Boolean).join(' ')],
      ['Humidity', formatPercent(d.humidity)],
      [
        'UV index',
        [formatWeatherNumber(d.uvIndex, 'auto'), d.uvLevel?.label].filter(Boolean).join(' · '),
      ],
      [
        'Local time',
        d.localTime
          ? formatLocalTime((card.meta.localDate ?? '2000-01-01') + 'T' + d.localTime)
          : empty,
      ],
    ],
  };
}
export function toForecastView(card: CardOf<'forecast'>) {
  const values = card.data.days.flatMap((day) =>
    [day.low, day.high].filter((n): n is number => n != null),
  );
  const floor = Math.min(...values),
    width = Math.max(1, Math.max(...values) - floor);
  return card.data.days.map((day) => ({
    date: day.date,
    dateLabel: formatShortDate(day.date),
    label:
      day.relativeLabel === 'today'
        ? 'Today'
        : day.relativeLabel === 'tomorrow'
          ? 'Tomorrow'
          : (day.weekday ?? empty),
    condition: chatCondition(day.condition),
    high: temperature(card, day.high),
    low: temperature(card, day.low),
    rain: formatPercent(day.rainChanceMax),
    mm: formatPrecipitation(day.rainTotalMm),
    start: day.low == null ? 0 : ((day.low - floor) / width) * 100,
    span:
      day.high == null || day.low == null ? 0 : Math.max(0, ((day.high - day.low) / width) * 100),
  }));
}
export function toHourlyView(card: CardOf<'hourly'>) {
  const { date, rows, summary } = card.data;
  return {
    rows: rows.map((row) => ({
      time: formatLocalTime(date + 'T' + row.time),
      id: row.time,
      temperature: temperature(card, row.temperature),
      rain: formatPercent(row.rainChance),
      condition: chatCondition(row.condition, null, row.isDay),
    })),
    summary: [
      [
        'Temperature',
        temperature(card, summary?.minTemp) + ' / ' + temperature(card, summary?.maxTemp),
      ],
      [
        'Peak rain chance',
        formatPercent(summary?.peakRainChance?.value) +
          (summary?.peakRainChance?.time
            ? ' at ' + formatLocalTime(date + 'T' + summary.peakRainChance.time)
            : ''),
      ],
      ['Total rain', formatPrecipitation(summary?.totalRainMm)],
    ],
  };
}
export function toHistoricalView(card: CardOf<'historical'>) {
  const { range, summary, stats } = card.data;
  return {
    range,
    summary,
    displayRange: range.startDate + ' – ' + range.endDate,
    provisionalDays: stats?.provisionalDays ?? 0,
    readings: [
      ['Minimum', temperature(card, stats?.temperature?.min?.value)],
      ['Maximum', temperature(card, stats?.temperature?.max?.value)],
      ['Average', temperature(card, stats?.temperature?.mean)],
      ['Total rain', formatPrecipitation(stats?.rain?.totalMm)],
      ['Rainy days', formatWeatherNumber(stats?.rain?.rainyDays)],
    ],
  };
}
export function toSavedView(card: CardOf<'saved'>) {
  const data = 'record' in card.data ? [card.data.record] : card.data.records;
  return data.map((record) => ({
    id: record.id,
    title: record.location?.displayName.text ?? 'Saved record',
    date: record.startDate + ' – ' + record.endDate,
    unit: unitSymbol(record.unit),
    summary: record.summary,
    notes: record.notes?.text,
  }));
}
import { formatHour, formatTimeRange } from '@/lib/planner/format';
export function toActivityView(card: CardOf<'activity'>) {
  const data = card.data;
  const top = data.top?.[0];
  const best = data.bestWindow ?? top;
  const date = data.date ?? top?.date ?? data.days?.[0]?.date;
  return {
    title: data.activity.label,
    date,
    time: best ? formatTimeRange(best.start, best.end) : null,
    score: best?.score ?? data.score ?? null,
    label: best?.label ?? data.label ?? ('insufficient_data' as const),
    blocks:
      data.blocks?.slice(0, 4).map((block) => {
        const [start, end] = block.time.split('-');
        return {
          ...block,
          time: start && end ? formatHour(start) + ' – ' + formatHour(end) : block.time,
        };
      }) ?? [],
    reasons: best?.reasons ?? [],
    warning: Boolean(data.officialWarningsReminder || data.warnings?.length),
    hazards: Object.entries(data.hazards ?? {})
      .filter(([, active]) => active)
      .map(([key]) => key),
  };
}
import { tripHref } from '@/lib/trip/search-params';
import { toComparisonPlace } from '@/lib/compare/presets';
import { optionLocation } from '@/lib/chat/request';

export function toTripView(card: CardOf<'trip'>) {
  const { trip, days, packing } = card.data;
  return {
    days: days.map((day) => ({
      ...day,
      temperature: temperature(card, day.low) + ' / ' + temperature(card, day.high),
      rain: formatPercent(day.rainChanceMax),
    })),
    essentials: packing.essential.slice(0, 4),
    href: card.location
      ? tripHref({
          destination: toComparisonPlace(optionLocation(card.location)),
          tripType: trip.tripType.id,
          startDate: trip.startDate,
          days: trip.days,
          activities: trip.activities.map((item) => item.id),
          preferences: trip.preferences,
          includeTravelDays: trip.includeTravelDays,
          when: trip.when ?? undefined,
        })
      : null,
  };
}
