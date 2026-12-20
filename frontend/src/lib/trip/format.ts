import { CloudSun, House, Minus, Sun, TrainFront } from 'lucide-react';
import type { PackingEntry } from '@/stores/packing-store';
import type { TripPlan, TripSlot } from '@/types/trip';
export const modes = {
  outdoor: { label: 'Outdoor', icon: Sun },
  flexible: { label: 'Flexible', icon: CloudSun },
  indoor: { label: 'Indoor', icon: House },
  travel: { label: 'Travel', icon: TrainFront },
  passed: { label: 'Already passed', icon: Minus },
} satisfies Record<TripSlot['mode'], { label: string; icon: typeof Sun }>;
export const periods = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };
export const displayReading = (value: number | null, suffix: string) =>
  value === null ? '—' : value + suffix;
export function titleCase(text: string) {
  return text.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase());
}
export function formatPackingText(plan: TripPlan, state: PackingEntry, showOptional = true) {
  const mark = (id: string) => (state.checked.includes(id) ? '☑' : '☐');
  const lines = plan.packing.groups.flatMap((group) =>
    group.items
      .filter((item) => showOptional || item.priority !== 'optional')
      .map(
        (item) =>
          mark(item.id) +
          ' ' +
          item.label +
          (item.quantityHint ? ' ' + item.quantityHint : '') +
          ' (' +
          item.priority +
          '): ' +
          item.reason,
      ),
  );
  return [
    'Packing checklist · ' + plan.destination.name + ' · ' + plan.trip.label,
    ...lines,
    ...state.custom.map((item) => mark(item.id) + ' ' + item.label + ' (added by you)'),
  ].join('\n');
}
