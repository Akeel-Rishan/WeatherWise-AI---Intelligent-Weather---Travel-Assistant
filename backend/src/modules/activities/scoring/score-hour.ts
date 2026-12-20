import type { DailyForecastItem, HourlyForecastItem } from '../../weather/weather.types.js';
import { defaultCurves, scoringRules as r } from '../activity-profiles.js';
import type { Cap, HourScore } from '../activity.types.js';
import type { ActivityProfile } from '../profile.schema.js';
import { factorNames } from '../profile.schema.js';
import { interpolate, trapezoid } from '../curves.js';
import { daylightAtHour, minutesOfDay } from './daylight.js';

export function capsFor(raw: HourlyForecastItem, profile: ActivityProfile): Cap[] {
  const caps: Cap[] = [];
  if (raw.condition.category === 'thunderstorm') caps.push('thunderstorm');
  if (
    (raw.precipitation ?? -1) >= r.heavyRainMm ||
    ((raw.precipitationProbability ?? -1) >= r.mixedCapChance &&
      (raw.precipitation ?? -1) >= r.mixedCapMm)
  )
    caps.push('heavy_rain');
  if (raw.condition.category === 'snow' || raw.condition.icon === 'freezing-rain')
    caps.push('snow_or_ice');
  if ((raw.windGusts ?? -1) >= profile.gustCapKmh) caps.push('strong_gusts');
  if (raw.feelsLike !== null && (raw.feelsLike >= r.extremeHotC || raw.feelsLike <= r.extremeColdC))
    caps.push('extreme_temperature');
  if (raw.visibilityKm !== null && raw.visibilityKm < r.veryLowVisibilityKm)
    caps.push('low_visibility');
  return caps;
}

export function scoreHour(
  raw: HourlyForecastItem,
  profile: ActivityProfile,
  day?: Pick<DailyForecastItem, 'sunrise' | 'sunset'>,
  pastBefore?: string,
): HourScore {
  const time = raw.time.slice(-5);
  const { daylight, reason } = daylightAtHour(raw, day);
  const hour = minutesOfDay(time) / 60;
  const ineligibleReason =
    pastBefore && time < pastBefore
      ? 'Already passed'
      : hour < profile.hours.from || hour >= profile.hours.to
        ? 'Outside typical hours'
        : profile.daylight === 'required' && !daylight
          ? reason
          : null;
  const curves = { ...defaultCurves, ...profile.overrides };
  const calc = (name: keyof typeof defaultCurves, value: number | null) =>
    value === null ? null : interpolate(value, curves[name]);
  const rain = [
    calc('rainChance', raw.precipitationProbability),
    calc('rainMm', raw.precipitation),
  ].filter((value): value is number => value !== null);
  const factors = {
    rain: rain.length ? Math.min(...rain) : null,
    temperature: raw.feelsLike === null ? null : trapezoid(raw.feelsLike, profile.temperature),
    wind: calc('wind', raw.windSpeed),
    uv: daylight ? calc('uv', raw.uvIndex) : null,
    humidity: calc('humidity', raw.humidity),
    visibility: calc('visibility', raw.visibilityKm),
  };
  let applicable = 0,
    present = 0,
    weighted = 0;
  for (const name of factorNames) {
    if (name === 'uv' && !daylight) continue;
    const weight = profile.weights[name];
    applicable += weight;
    const value = factors[name];
    if (value === null) continue;
    present += weight;
    weighted += weight * value;
  }
  const coverage = applicable ? Math.min(1, present / applicable) : 0;
  const confidence =
    coverage + 1e-9 >= r.confidenceHigh
      ? 'high'
      : coverage + 1e-9 >= r.confidenceMedium
        ? 'medium'
        : 'low';
  const capsApplied = capsFor(raw, profile);
  const base = present ? weighted / present : 0;
  const penalty = profile.daylight === 'preferred' && !daylight ? profile.darkPenalty : 0;
  const score =
    ineligibleReason || factors.temperature === null || factors.rain === null
      ? null
      : Math.round(
          Math.max(0, Math.min(100, base - penalty, ...capsApplied.map((cap) => r.cap[cap]))),
        );
  return {
    time,
    eligible: !ineligibleReason,
    ineligibleReason,
    daylight,
    score,
    confidence,
    coverage,
    factors,
    capsApplied,
    raw,
  };
}
