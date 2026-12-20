import { MoveUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function SuggestionChips({
  suggestions,
  onSend,
}: {
  suggestions: string[];
  onSend: (text: string) => void;
}) {
  if (!suggestions.length) return null;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested follow-ups">
      {suggestions.map((text, index) => (
        <Button
          key={index}
          type="button"
          variant="outline"
          className="h-auto min-h-11 max-w-full rounded-full px-3 py-2 text-left whitespace-normal [overflow-wrap:anywhere]"
          onClick={() => onSend(text)}
        >
          {text}
          <MoveUpRight aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
