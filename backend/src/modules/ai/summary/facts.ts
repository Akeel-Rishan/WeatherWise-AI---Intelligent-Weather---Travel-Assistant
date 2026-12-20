import { addDays, getWeekdayShort } from '../../weather/lib/time.js';
import { getWeatherCondition } from '../../weather/lib/weather-codes.js';
import type {
  HourlyForecastItem,
  TemperatureUnit,
  WeatherOverview,
} from '../../weather/weather.types.js';
import { guidelines, threshold } from '../chat/grounding/guidelines.js';
import { summaryClock } from './period.js';

const rounded = (value: number | null | undefined, scale = 1) =>
  value == null || !Number.isFinite(value) ? null : Math.round(value * scale) / scale || 0;

export function hourLabel(iso: string | null | undefined) {
  if (!iso) return null;
  const hour = Number(iso.slice(11, 13));
  const minutes = iso.slice(14, 16);
  return (hour % 12 || 12) + (minutes === '00' ? '' : ':' + minutes) + (hour < 12 ? ' AM' : ' PM');
}

const hourEnd = (iso: string) =>
  new Date(Date.parse(iso + 'Z') + 3_600_000).toISOString().slice(0, 16);
const condition = (row?: { condition: { code: number | null } }) =>
  row ? getWeatherCondition(row.condition.code, true).label : null;

function extreme(
  hours: HourlyForecastItem[],
  get: (row: HourlyForecastItem) => number | null,
  high = true,
) {
  let best: { value: number; at: string } | null = null;
  for (const row of hours) {
    const value = get(row);
    if (value !== null && (!best || (high ? value > best.value : value < best.value)))
      best = { value, at: row.time };
  }
  return best;
}

function windows(hours: HourlyForecastItem[]) {
  const runs: { from: string; last: string; peakChance: number | null }[] = [];
  let driestWindow: { from: string; to: string; maxChance: number } | null = null;
  for (const [index, row] of hours.entries()) {
    const chance = row.precipitationProbability;
    if ((chance ?? -1) >= guidelines.rainChance || (row.precipitation ?? -1) >= 0.5) {
      const last = runs.at(-1);
      if (last && hourEnd(last.last) === row.time) {
        last.last = row.time;
        if (chance !== null) last.peakChance = Math.max(last.peakChance ?? chance, chance);
      } else runs.push({ from: row.time, last: row.time, peakChance: chance });
    }
    const next = hours[index + 1];
    if (
      row.isDay &&
      next?.isDay &&
      hourEnd(row.time) === next.time &&
      chance !== null &&
      next.precipitationProbability !== null
    ) {
      const maxChance = Math.max(chance, next.precipitationProbability);
      if (!driestWindow || maxChance < driestWindow.maxChance)
        driestWindow = { from: row.time, to: hourEnd(next.time), maxChance };
    }
  }
  return {
    rainWindows: runs.slice(0, 2).map((run) => ({
      from: hourLabel(run.from),
      to: hourLabel(hourEnd(run.last)),
      peakChance: rounded(run.peakChance),
    })),
    driestWindow: driestWindow && {
      ...driestWindow,
      from: hourLabel(driestWindow.from),
      to: hourLabel(driestWindow.to),
    },
  };
}

export function buildSummaryFacts({
  overview,
  nowUtc,
  unit,
}: {
  overview: WeatherOverview;
  nowUtc: Date;
  unit: TemperatureUnit;
}) {
  const { localDate, localTime, hour, period } = summaryClock(
    nowUtc,
    overview.location.utcOffsetSeconds,
  );
  const tomorrowDate = addDays(localDate, 1);
  const overnight = period === 'night';
  const end = overnight
    ? (hour < 5 ? localDate : tomorrowDate) + 'T08:00'
    : tomorrowDate + 'T00:00';
  const start = localDate + 'T' + localTime.slice(0, 2) + ':00';
  const hours = overview.hourly
    .filter((row) => row.time >= start && row.time < end)
    .sort((a, b) => a.time.localeCompare(b.time));
  const now = overview.current;
  const today = overview.daily.find((row) => row.date === localDate);
  const tomorrow = overview.daily.find((row) => row.date === tomorrowDate);
  const hottest = extreme(hours, (row) => row.temperature);
  const peak = extreme(hours, (row) => row.precipitationProbability);
  const rain = hours.flatMap((row) => (row.precipitation === null ? [] : [row.precipitation]));
  const gusts = extreme(hours, (row) => row.windGusts)?.value ?? today?.windGustsMax;
  const uv = extreme(
    hours.filter((row) => row.isDay),
    (row) => row.uvIndex,
  )?.value;
  const windowHot = hottest?.value ?? today?.temperatureMax;
  const windowCold =
    extreme(hours, (row) => row.temperature, false)?.value ?? today?.temperatureMin;
  const exposure = [...hours, now, ...(today ? [today] : [])];
  return {
    context: {
      weekday: getWeekdayShort(localDate),
      localDate,
      localTime,
      period,
      windowLabel: overnight ? 'tonight and early tomorrow' : 'the rest of today',
    },
    now: {
      temperature: rounded(now.temperature),
      feelsLike: rounded(now.feelsLike),
      condition: condition(now),
      rainChanceNow: rounded(now.precipitationProbability),
      windSpeed: rounded(now.wind.speed),
      windGusts: rounded(now.wind.gusts),
      uvIndex: rounded(now.uvIndex, 10),
    },
    today: {
      high: rounded(today?.temperatureMax),
      low: rounded(today?.temperatureMin),
      rainChanceMax: rounded(today?.precipitationProbabilityMax),
      rainTotalMm: rounded(today?.precipitationSum, 10),
      windMax: rounded(today?.windSpeedMax),
      gustMax: rounded(today?.windGustsMax),
      uvMax: rounded(today?.uvIndexMax, 10),
      uvLevel: today?.uvLevel?.level ?? null,
      sunrise: hourLabel(today?.sunrise),
      sunset: hourLabel(today?.sunset),
      condition: condition(today),
    },
    window: {
      minTemp: rounded(extreme(hours, (row) => row.temperature, false)?.value),
      maxTemp: rounded(hottest?.value),
      hottestAt: hourLabel(hottest?.at),
      peakRain: peak && { chance: rounded(peak.value), at: hourLabel(peak.at) },
      totalRainMm: rain.length
        ? rounded(
            rain.reduce((sum, value) => sum + value, 0),
            10,
          )
        : null,
      canSayDry:
        hours.length > 0 &&
        hours.every(
          (row) =>
            row.precipitation === 0 &&
            row.precipitationProbability !== null &&
            row.precipitationProbability < 20,
        ),
      ...windows(hours),
    },
    tomorrow: tomorrow
      ? {
          weekday: tomorrow.weekday,
          high: rounded(tomorrow.temperatureMax),
          low: rounded(tomorrow.temperatureMin),
          rainChanceMax: rounded(tomorrow.precipitationProbabilityMax),
          rainTotalMm: rounded(tomorrow.precipitationSum, 10),
          condition: condition(tomorrow),
        }
      : null,
    hazards: {
      thunderstorm: exposure.some((row) => row.condition.category === 'thunderstorm'),
      heavyRain: exposure.some(
        (row) => row.condition.category === 'rain' && row.condition.severity === 3,
      ),
      strongGusts: gusts != null && gusts >= guidelines.gust,
      highUv: uv != null && uv >= guidelines.uv,
      heat:
        (windowHot != null && windowHot >= threshold(guidelines.highC, unit)) ||
        (now.feelsLike !== null && now.feelsLike >= threshold(guidelines.feelsC, unit)),
      cold: windowCold != null && windowCold <= threshold(guidelines.lowC, unit),
    },
    units: overview.meta.units,
  };
}

export type SummaryFacts = ReturnType<typeof buildSummaryFacts>;
