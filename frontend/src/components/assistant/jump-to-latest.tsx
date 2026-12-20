import { ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function JumpToLatest({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      className="absolute right-4 bottom-2 z-10 min-h-11 rounded-full shadow"
      onClick={onClick}
    >
      <ArrowDown aria-hidden="true" />
      Jump to latest
    </Button>
  );
}
