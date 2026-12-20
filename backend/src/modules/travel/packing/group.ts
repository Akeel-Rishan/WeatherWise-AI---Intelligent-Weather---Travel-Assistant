import { categoryLabels } from '../config/packing-rules.js';
import { packingCategories, priorities } from '../trip.schemas.js';
import type { PackingItem, TripPlan } from '../trip.types.js';
export function groupPacking(
  items: PackingItem[],
  carryLightApplied: boolean,
): TripPlan['packing'] {
  const ordered = [...items].sort(
    (a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
  );
  return {
    groups: packingCategories.flatMap((category) => {
      const items = ordered.filter((item) => item.category === category);
      return items.length ? [{ category, label: categoryLabels[category], items }] : [];
    }),
    counts: {
      essential: items.filter((i) => i.priority === 'essential').length,
      recommended: items.filter((i) => i.priority === 'recommended').length,
      optional: items.filter((i) => i.priority === 'optional').length,
      total: items.length,
    },
    carryLightApplied,
  };
}
