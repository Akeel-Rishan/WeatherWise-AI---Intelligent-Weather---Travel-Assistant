import { packingRules } from '../config/packing-rules.js';
import type { TripFacts } from '../engine/trip-facts.js';
import type { PackingItem, TripInput } from '../trip.types.js';

export function evaluatePacking(facts: TripFacts, unit: TripInput['unit']) {
  const carryLightApplied = facts.preferences.includes('carry_light');
  const items: PackingItem[] = packingRules.flatMap((rule) => {
    if (!rule.predicate(facts)) return [];
    const priority = typeof rule.priority === 'function' ? rule.priority(facts) : rule.priority;
    if (priority === 'optional' && carryLightApplied) return [];
    return [
      {
        id: rule.id,
        category: rule.category,
        label: rule.label,
        priority,
        quantityHint: rule.quantity ? 'x' + rule.quantity(facts.tripDays) : null,
        reason: rule.reasonTemplate(facts, unit),
      },
    ];
  });
  return { items, carryLightApplied };
}
