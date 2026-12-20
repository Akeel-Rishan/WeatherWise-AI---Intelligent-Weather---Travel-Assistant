import { activityIds } from '../../activities/activity-profiles.js';
import { packingRules, categoryLabels } from './packing-rules.js';
import { limits, slotHours } from './slots.js';
import { suggestionPools } from './suggestion-pools.js';
import { tripTypes } from './trip-types.js';

export function validateTripConfig({
  rules = packingRules,
  pools = suggestionPools,
  hours = slotHours,
  thresholds = limits,
} = {}) {
  const ids = new Set<string>();
  for (const rule of rules) {
    if (ids.has(rule.id)) throw new Error('Duplicate packing rule ' + rule.id);
    ids.add(rule.id);
    if (
      !(rule.category in categoryLabels) ||
      (typeof rule.priority === 'string' &&
        !['essential', 'recommended', 'optional'].includes(rule.priority))
    )
      throw new Error('Invalid packing category or priority for ' + rule.id);
  }
  for (const poolsForType of Object.values(pools))
    for (const labels of Object.values(poolsForType))
      if (labels.length < 6 || labels.some((label) => !label.trim() || /\d/.test(label)))
        throw new Error('Invalid trip suggestion pool.');
  for (const { from, to } of Object.values(hours))
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > 24 || to <= from)
      throw new Error('Invalid trip slot hours.');
  const {
    outdoor,
    flexible,
    childrenOutdoor,
    childrenFlexible,
    rainFlex,
    rainIndoor,
    heatFlex,
    heatIndoor,
  } = thresholds;
  if (!(
    0 <= flexible &&
    flexible < outdoor &&
    outdoor <= 100 &&
    flexible <= childrenFlexible &&
    childrenFlexible < childrenOutdoor &&
    outdoor <= childrenOutdoor &&
    childrenOutdoor <= 100 &&
    0 <= rainFlex &&
    rainFlex < rainIndoor &&
    rainIndoor <= 100 &&
    heatFlex < heatIndoor
  ))
    throw new Error('Invalid trip thresholds.');
  for (const profile of Object.values(tripTypes))
    if (profile.defaults.some((id) => !activityIds.includes(id)))
      throw new Error('Invalid default trip activity.');
}
validateTripConfig();
