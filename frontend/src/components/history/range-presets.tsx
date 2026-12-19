import { Button } from '@/components/ui/button';
import type { RangeFields } from '@/lib/historical/date-range';
import type { getPresets } from '@/lib/historical/presets';
import { cn } from '@/lib/utils';

export function RangePresets({
  presets,
  selected,
  disabled,
  onSelect,
}: {
  presets: ReturnType<typeof getPresets>;
  selected: RangeFields;
  disabled?: boolean;
  onSelect: (range: RangeFields) => void;
}) {
  return (
    <div role="group" aria-label="Date range presets" className="flex flex-wrap gap-1.5">
      {presets.map(({ id, label, startDate, endDate }) => {
        const active = selected.startDate === startDate && selected.endDate === endDate;
        return (
          <Button
            key={id}
            type="button"
            variant={active ? 'secondary' : 'outline'}
            className={cn(
              'min-h-10 rounded-full px-3 text-xs',
              active && 'border border-brand-text/45 bg-accent text-accent-foreground',
            )}
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onSelect({ startDate, endDate })}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
}
