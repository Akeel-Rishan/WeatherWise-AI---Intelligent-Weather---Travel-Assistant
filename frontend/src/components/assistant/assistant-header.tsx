'use client';
import { MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
  const trigger = useRef<HTMLButtonElement>(null);
  const startAfterClose = useRef(false);
  return (
    <header className="relative shrink-0 space-y-2 border-b pb-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground sm:size-10">
            <MessagesSquare aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
          <h1 className="min-w-0 text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
            AI Assistant
          </h1>
        </div>
        <Button
          ref={trigger}
          type="button"
          variant="outline"
          className="min-h-11 min-w-11 shrink-0"
          disabled={!count}
          aria-label="New chat"
          aria-haspopup={count > 6 ? 'dialog' : undefined}
          onClick={() => (count > 6 ? setConfirm(true) : onNewChat())}
        >
          <MessageSquarePlus aria-hidden="true" strokeWidth={1.75} />
          <span className="hidden sm:inline">New chat</span>
        </Button>
      </div>
      {children}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (startAfterClose.current) {
              startAfterClose.current = false;
              onNewChat();
            } else {
              trigger.current?.focus();
            }
          }}
        >
          <div className="space-y-1">
            <AlertDialogTitle className="text-lg font-semibold text-balance">
              Start a new chat?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-pretty text-content-muted">
              This clears the current conversation.
            </AlertDialogDescription>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogCancel asChild>
              <Button type="button" variant="outline" className="min-h-11">
                Cancel
              </Button>
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={() => {
                startAfterClose.current = true;
                setConfirm(false);
              }}
            >
              Start new
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  );
}
