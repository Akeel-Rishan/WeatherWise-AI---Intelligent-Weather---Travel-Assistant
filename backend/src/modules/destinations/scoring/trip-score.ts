import type { Confidence } from '../../activities/activity.types.js';

const confidenceOrder = ['low', 'medium', 'high'] as const;
export const TRIP_FORMULA = '70% average of daily best-window scores + 30% weakest day';
export function lowerConfidence(a: Confidence, b: Confidence) {
  return confidenceOrder[Math.min(confidenceOrder.indexOf(a), confidenceOrder.indexOf(b))];
}
export function scoreTrip(days: ReadonlyArray<{ score: number | null; confidence: Confidence }>) {
  const scored = days.filter(
    (day): day is { score: number; confidence: Confidence } => day.score !== null,
  );
  if (!scored.length)
    return {
      tripScore: null,
      confidence: 'low' as const,
      coverage: { daysScored: 0, daysRequested: days.length },
    };
  const values = scored.map(({ score }) => score);
  const weakest = Math.min(...values);
  const average = values.reduce((total, value) => total + value, 0) / scored.length;
  return {
    tripScore: Math.round(0.7 * average + 0.3 * weakest),
    confidence:
      scored.length / days.length < 0.6
        ? ('low' as const)
        : scored.reduce<Confidence>((value, day) => lowerConfidence(value, day.confidence), 'high'),
    coverage: { daysScored: scored.length, daysRequested: days.length },
  };
}
