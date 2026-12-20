import { formatActivityRange } from '../../activities/scoring/reasons.js';
import { activityProfiles, type ActivityId } from '../../activities/activity-profiles.js';
import { suggestionPools } from '../config/suggestion-pools.js';
import type { TripType } from '../config/trip-types.js';
import type { SlotId, TripSlot } from '../trip.types.js';
export type PlannedWindow = { activityId: ActivityId; start: string; end: string; score: number };

export function suggestionsFor(
  mode: TripSlot['mode'],
  slot: SlotId,
  type: TripType,
  dayIndex: number,
  windows: PlannedWindow[],
  used: Set<string>,
): TripSlot['suggestions'] {
  if (mode === 'passed' || mode === 'travel') return [];
  const pool = suggestionPools[type];
  const outdoor = slot === 'evening' ? pool.evening_outdoor : pool.outdoor_day;
  const indoor = slot === 'evening' ? pool.evening_indoor : pool.indoor_day;
  const selected: TripSlot['suggestions'] = [];
  function idea(labels: string[]) {
    const rotated = [
      ...labels.slice(dayIndex % labels.length),
      ...labels.slice(0, dayIndex % labels.length),
    ];
    const text = rotated.find(
      (value) => !used.has(value) && !selected.some((item) => item.text === value),
    );
    if (text) selected.push({ kind: 'idea', text });
  }
  for (const w of windows.slice(0, mode === 'outdoor' ? 2 : mode === 'flexible' ? 1 : 0)) {
    const text =
      activityProfiles[w.activityId].label +
      ' · best ' +
      formatActivityRange(w.start, w.end) +
      ' (' +
      w.score +
      '/100)';
    if (!used.has(text)) selected.push({ kind: 'planned', activityId: w.activityId, text });
  }
  if (mode === 'flexible') {
    idea(outdoor);
    idea(indoor);
  } else {
    while (selected.length < 3) {
      const before = selected.length;
      idea(mode === 'indoor' ? indoor : outdoor);
      if (before === selected.length) break;
    }
  }
  for (const item of selected) used.add(item.text);
  return selected;
}
