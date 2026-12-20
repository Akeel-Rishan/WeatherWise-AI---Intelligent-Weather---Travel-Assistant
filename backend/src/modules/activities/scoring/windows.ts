import { scoringRules } from '../activity-profiles.js';
import type { ActivityWindow, Confidence, HourScore } from '../activity.types.js';
import type { ActivityProfile } from '../profile.schema.js';
import { minutesOfDay } from './daylight.js';

const confidenceLevels: Confidence[] = ['low', 'medium', 'high'];
export function weakestConfidence(hours: HourScore[], lower = false): Confidence {
  if (!hours.length) return 'low';
  const index = Math.min(...hours.map((hour) => confidenceLevels.indexOf(hour.confidence)));
  return confidenceLevels[Math.max(0, index - Number(lower))];
}
export function aggregateScore(hours: HourScore[]) {
  const scores = hours.flatMap((hour) =>
    hour.eligible && hour.score !== null ? [hour.score] : [],
  );
  if (!scores.length || scores.length !== hours.length) return null;
  const mean = scores.reduce((total, value) => total + value, 0) / scores.length;
  return Math.round(
    (1 - scoringRules.weakestWeight) * mean + scoringRules.weakestWeight * Math.min(...scores),
  );
}
export function localHour(hour: number) {
  return String(hour).padStart(2, '0') + ':00';
}
export function findWindows(hours: HourScore[], duration: number): ActivityWindow[] {
  const windows: ActivityWindow[] = [];
  for (let i = 0; i + duration <= hours.length; i++) {
    const rows = hours.slice(i, i + duration);
    if (
      rows.some(
        (row, index) => index && minutesOfDay(row.time) - minutesOfDay(rows[index - 1].time) !== 60,
      )
    )
      continue;
    const score = aggregateScore(rows);
    if (score === null) continue;
    windows.push({
      start: rows[0].time,
      end: localHour(minutesOfDay(rows[0].time) / 60 + duration),
      score,
      confidence: weakestConfidence(rows),
      hours: rows,
    });
  }
  return windows;
}
export function pickTopWindows(candidates: ActivityWindow[], max = 3) {
  const selected: ActivityWindow[] = [];
  for (const candidate of [...candidates].sort(
    (a, b) => b.score - a.score || a.start.localeCompare(b.start),
  )) {
    if (selected.some((win) => candidate.start < win.end && candidate.end > win.start)) continue;
    selected.push(candidate);
    if (selected.length >= max) break;
  }
  return selected;
}
export function activityBlocks(hours: HourScore[], profile: ActivityProfile) {
  const byTime = new Map(hours.map((row) => [row.time, row]));
  return Array.from({ length: Math.floor((profile.hours.to - profile.hours.from) / 2) }, (_, i) => {
    const h = profile.hours.from + i * 2;
    const start = localHour(h),
      end = localHour(h + 2);
    const rows = [byTime.get(start), byTime.get(localHour(h + 1))].filter(
      (row): row is HourScore => row !== undefined,
    );
    const failed = rows.find((row) => !row.eligible);
    const ineligibleReason =
      failed &&
      rows.length === 2 &&
      rows.some((row) => row.daylight) &&
      !failed.daylight &&
      /dark|sunrise/.test(failed.ineligibleReason ?? '')
        ? 'Dark for part of this period'
        : (failed?.ineligibleReason ?? null);
    return {
      start,
      end,
      hours: rows,
      score: rows.length === 2 ? aggregateScore(rows) : null,
      eligible: !failed,
      ineligibleReason,
      confidence: weakestConfidence(rows),
    };
  });
}
