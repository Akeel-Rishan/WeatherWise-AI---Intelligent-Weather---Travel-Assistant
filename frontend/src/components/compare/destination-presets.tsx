import { Button } from '@/components/ui/button';
import { DESTINATION_PRESETS } from '@/lib/compare/presets';
import type { ComparePlace } from '@/types/compare';

export function DestinationPresets({ onSelect }: { onSelect: (places: ComparePlace[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2" aria-label="Destination presets">
      {DESTINATION_PRESETS.map((preset) => (
        <Button
          key={preset.label}
          type="button"
          variant="outline"
          className="min-h-11 max-w-full whitespace-normal"
          onClick={() => onSelect(preset.destinations)}
        >
          {preset.label}
          <span className="hidden font-normal text-content-muted sm:inline">
            {' '}
            · {preset.names.join(' · ')}
          </span>
        </Button>
      ))}
    </div>
  );
}
