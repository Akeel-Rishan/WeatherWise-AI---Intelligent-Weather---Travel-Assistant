import { Bookmark, SearchX } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function ListEmptyState({
  filtered = false,
  onClear,
}: {
  filtered?: boolean;
  onClear?: () => void;
}) {
  const Icon = filtered ? SearchX : Bookmark;
  return (
    <Card className="grid justify-items-start gap-3 rounded-2xl p-5 sm:p-7">
      <span className="grid size-11 place-items-center rounded-xl border bg-accent text-brand-text">
        <Icon aria-hidden className="size-5" />
      </span>
      <h3 className="text-lg font-semibold">
        {filtered ? 'No records match your filters' : 'No saved records yet'}
      </h3>
      <p className="text-sm text-content-muted">
        {filtered
          ? 'Try a different search or clear the filters.'
          : 'Find past weather in the Explorer and save a record to revisit it here.'}
      </p>
      {filtered ? (
        <Button type="button" variant="outline" className="min-h-11" onClick={onClear}>
          Clear filters
        </Button>
      ) : (
        <Button asChild className="min-h-11">
          <Link href="/history">Open the Explorer</Link>
        </Button>
      )}
    </Card>
  );
}
