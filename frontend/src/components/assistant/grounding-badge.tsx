import { BadgeCheck } from 'lucide-react';
export function GroundingBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-text">
      <BadgeCheck className="size-4" aria-hidden="true" />
      Figures checked against live data
    </span>
  );
}
