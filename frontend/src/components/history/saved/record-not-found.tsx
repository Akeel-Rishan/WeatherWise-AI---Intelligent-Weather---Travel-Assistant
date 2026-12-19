import { SearchX } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { savedRecordsPath } from '@/lib/history/list-params';

export function RecordNotFound({ href = savedRecordsPath }: { href?: string }) {
  return (
    <Card className="grid justify-items-start gap-3 rounded-2xl p-5 sm:p-7">
      <span className="grid size-11 place-items-center rounded-xl border bg-accent text-brand-text">
        <SearchX aria-hidden className="size-5" />
      </span>
      <h2 className="text-xl font-semibold">Saved record not found</h2>
      <p className="text-sm text-content-muted">
        This record may have been deleted, or the link may be incomplete.
      </p>
      <Button asChild className="min-h-11">
        <Link href={href}>Back to saved records</Link>
      </Button>
    </Card>
  );
}
