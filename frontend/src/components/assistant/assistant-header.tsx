'use client';
import { MessageSquarePlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export function AssistantHeader({
  count,
  onNewChat,
  children,
}: {
  count: number;
  onNewChat: () => void;
  children: ReactNode;
}) {
  const [confirm, setConfirm] = useState(false);
  function start() {
    setConfirm(false);
    onNewChat();
  }
  return (
    <header className="relative shrink-0 space-y-1.5 border-b pb-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">AI Assistant</h1>
          <p className="hidden text-sm text-content-muted min-[450px]:block">
            Weather answers for your day and your plans.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 min-w-11 shrink-0"
          disabled={!count}
          aria-label="New chat"
          aria-expanded={confirm}
          onClick={() => (count > 6 ? setConfirm((value) => !value) : start())}
        >
          <MessageSquarePlus aria-hidden="true" />
          <span className="hidden sm:inline">New chat</span>
        </Button>
      </div>
      {children}
      {confirm && (
        <div
          role="group"
          aria-label="Confirm new chat"
          className="absolute top-12 right-0 z-20 w-72 max-w-full rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setConfirm(false);
          }}
        >
          <p className="text-sm font-semibold">Start a new chat?</p>
          <p className="text-xs text-content-muted">This clears the current conversation.</p>
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" autoFocus onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={start}>
              Start new
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
