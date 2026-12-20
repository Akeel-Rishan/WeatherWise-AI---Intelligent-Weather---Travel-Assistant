import { suitabilityBands } from '../activity-profiles.js';
export function labelFor(score: number | null) {
  if (score === null) return { label: 'insufficient_data', labelText: 'Not enough data' } as const;
  const band = suitabilityBands.find((entry) => score >= entry.min) ?? suitabilityBands[3];
  return { label: band.id, labelText: band.label };
}
