import { scoringRules as r } from '../activity-profiles.js';
import type { HourScore } from '../activity.types.js';
import type { ActivityProfile } from '../profile.schema.js';

export function hazardsFor(hours: HourScore[], profile: ActivityProfile) {
  const rows = hours.filter((hour) => hour.eligible).map((hour) => hour.raw);
  return {
    thunderstorm: rows.some((row) => row.condition.category === 'thunderstorm'),
    heavyRain: rows.some(
      (row) =>
        (row.precipitation ?? -1) >= r.heavyRainMm ||
        ((row.precipitationProbability ?? -1) >= r.severeChance &&
          (row.precipitation ?? -1) >= r.severeRainMm),
    ),
    strongGusts: rows.some((row) => (row.windGusts ?? -1) >= profile.gustCapKmh),
    highUv: rows.some((row) => (row.uvIndex ?? -1) >= r.uvHigh),
    heat: rows.some((row) => (row.feelsLike ?? -Infinity) >= r.heatC),
    lowVisibility: rows.some(
      (row) => row.visibilityKm !== null && row.visibilityKm < r.lowVisibilityKm,
    ),
  };
}
export function hasOfficialWarnings(hazards: ReturnType<typeof hazardsFor>) {
  return hazards.thunderstorm || hazards.heavyRain || hazards.strongGusts;
}
