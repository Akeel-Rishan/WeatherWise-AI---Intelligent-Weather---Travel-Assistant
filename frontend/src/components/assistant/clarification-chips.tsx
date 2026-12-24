import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ClarificationOption } from '@/types/chat';

export function ClarificationChips({
  question,
  options,
  disabled,
  selected,
  onSelect,
}: {
  question: string;
  options: ClarificationOption[];
  disabled: boolean;
  selected?: string;
  onSelect: (option: ClarificationOption) => void;
}) {
  return (
    <div className="space-y-2" data-clarification>
      <p className="text-sm font-semibold">{question}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a location">
        {options.map((option, index) => (
          <Button
            key={index}
            type="button"
            variant="outline"
            aria-pressed={selected === option.displayName.text}
            disabled={disabled}
            className="h-auto min-h-11 max-w-full justify-start rounded-xl px-3 py-2 text-left whitespace-normal"
            onClick={() => onSelect(option)}
          >
            <MapPin aria-hidden="true" strokeWidth={1.75} />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {option.name.text}{' '}
              <span className="block text-xs font-normal text-content-muted">
                {[option.admin1?.text, option.country?.text].filter(Boolean).join(', ')}
              </span>
            </span>
          </Button>
        ))}
      </div>
      {selected && <p className="text-xs text-content-muted">Selected: {selected}</p>}
    </div>
  );
}
