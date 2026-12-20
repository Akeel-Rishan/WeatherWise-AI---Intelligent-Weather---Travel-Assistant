import { Info } from 'lucide-react';
import { getDegradedNotice } from '@/lib/chat/degraded-copy';
import type { ChatResponse } from '@/types/chat';
export function DegradedNotice({ response }: { response: ChatResponse }) {
  const notice = getDegradedNotice(
    response.mode,
    response.degradedReason,
    response.grounding.status,
  );
  if (!notice) return null;
  return (
    <aside className="flex gap-2 rounded-xl border bg-muted/55 p-3 text-sm">
      <Info aria-hidden="true" className="size-4 shrink-0 text-brand-text" />
      <div>
        <p className="font-medium">{notice.title}</p>
        <p className="text-content-muted">{notice.text}</p>
      </div>
    </aside>
  );
}
