import { Bookmark } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { ComingSoon } from '@/components/layout/coming-soon';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Saved records' };

export default function SavedRecordsPage() {
  return (
    <div className="grid gap-4">
      {/* Phase 3.3: replace this card with the saved-records list and management actions. */}
      <ComingSoon
        title="Saved records"
        description="Manage, edit and delete your saved searches. Coming in the next step."
        icon={Bookmark}
      />
      <Button asChild variant="outline" className="min-h-11 justify-self-start">
        <Link href="/history">Back to Explorer</Link>
      </Button>
    </div>
  );
}
