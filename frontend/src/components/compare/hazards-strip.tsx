import { ShieldAlert } from 'lucide-react';
import type { Destination } from '@/types/compare';

const labels = {
  thunderstorm: 'Thunderstorms',
  heavyRain: 'Heavy rain',
  strongGusts: 'Strong gusts',
  highUv: 'High UV',
  heat: 'Heat',
  lowVisibility: 'Low visibility',
};
export function HazardsStrip({ destination }: { destination: Destination }) {
  return (
    <ul
      aria-label={'Hazards for ' + destination.name}
      className="flex flex-wrap gap-2 empty:hidden"
    >
      {(Object.keys(labels) as (keyof typeof labels)[])
        .filter((key) => destination.hazards[key].length > 0)
        .map((key) => (
          <li
            key={key}
            title={destination.hazards[key].join(', ')}
            className="inline-flex items-center gap-1 rounded-full border bg-danger-surface px-2 py-1 text-xs text-danger-text"
          >
            <ShieldAlert aria-hidden className="size-3" />
            {labels[key]}
          </li>
        ))}
    </ul>
  );
}
