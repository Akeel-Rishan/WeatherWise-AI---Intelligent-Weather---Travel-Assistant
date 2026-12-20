import { resetNotice } from '@/lib/chat/message-model';
export function SessionResetDivider() {
  return (
    <article
      aria-label="Conversation notice"
      className="flex items-center gap-3 text-center text-xs text-content-muted"
    >
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      <p className="max-w-[85%] sm:max-w-[65%]">{resetNotice}</p>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </article>
  );
}
