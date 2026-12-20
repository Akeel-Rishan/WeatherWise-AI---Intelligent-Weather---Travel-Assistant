import { formatTimeRange } from '@/lib/planner/format';
import { modes } from '@/lib/trip/format';
import type { TripSlot } from '@/types/trip';
export function ModeBadge({ mode }: { mode: TripSlot['mode'] }) {
  const { icon: Icon, label } = modes[mode];
  return (
    <span
      data-slot={mode}
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold [background:var(--slot-surface)] [color:var(--slot-color)]"
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}
export function SlotCell({ slot }: { slot: TripSlot }) {
  return (
    <div className="min-w-0 space-y-2 wrap-anywhere">
      <div className="flex flex-wrap items-center gap-2">
        <ModeBadge mode={slot.mode} />
        <span className="text-xs text-content-muted">{formatTimeRange(slot.from, slot.to)}</span>
      </div>
      {slot.suggestions.length > 0 && (
        <ul className="space-y-1 text-sm">
          {slot.suggestions.map(({ text, kind }) => (
            <li key={text} className={kind === 'planned' ? 'font-medium' : undefined}>
              {text}
            </li>
          ))}
        </ul>
      )}
      {(slot.travelNote ?? slot.reasons[0]) && (
        <p className="text-xs leading-relaxed text-content-muted">
          {slot.travelNote ?? slot.reasons[0]}
        </p>
      )}
    </div>
  );
}
