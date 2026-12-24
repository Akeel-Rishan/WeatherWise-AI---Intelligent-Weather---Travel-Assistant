'use client';
import { SendHorizontal, Square } from 'lucide-react';
import { useRef, type KeyboardEvent, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAutosizeTextarea } from '@/hooks/use-autosize-textarea';
import { maxMessageChars, sanitizeChatInput } from '@/lib/chat/request';
import { useChatStore } from '@/stores/chat-store';

export function Composer({
  input,
  busy,
  online,
  onSend,
  onCancel,
}: {
  input: RefObject<HTMLTextAreaElement | null>;
  busy: boolean;
  online: boolean;
  onSend: (text: string) => void;
  onCancel: () => void;
}) {
  const draft = useChatStore((state) => state.draft);
  const setDraft = useChatStore((state) => state.setDraft);
  const composing = useRef(false);
  useAutosizeTextarea(input, draft);
  const length = draft.length;
  const over = length > maxMessageChars;
  const canSend = online && !over && Boolean(sanitizeChatInput(draft));
  function submit() {
    if (busy || !canSend) return;
    onSend(draft);
    input.current?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape' && busy) {
      event.preventDefault();
      onCancel();
    }
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !composing.current &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      submit();
    }
  }
  return (
    <footer data-assistant-composer className="shrink-0 pt-2 pb-[env(safe-area-inset-bottom)]">
      <form
        className="rounded-xl border border-input bg-card p-2 focus-within:border-primary"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label
          htmlFor="assistant-message-input"
          className="px-2 text-xs font-medium text-content-muted"
        >
          Message the assistant
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="assistant-message-input"
            ref={input}
            rows={1}
            enterKeyHint="send"
            aria-invalid={over || undefined}
            aria-describedby={over ? 'assistant-length-error' : 'assistant-composer-hint'}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            placeholder="Ask about weather, packing, or plans…"
            className="min-h-11 min-w-0 flex-1 resize-none rounded-md bg-transparent px-2 py-2.5 text-base leading-6 placeholder:text-content-muted"
          />
          {busy ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 shrink-0"
              onClick={onCancel}
            >
              <Square aria-hidden="true" /> Stop
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex" tabIndex={online ? undefined : 0}>
                  <Button
                    type="submit"
                    size="icon"
                    className="size-11 rounded-lg"
                    aria-label="Send message"
                    disabled={!canSend}
                  >
                    <SendHorizontal aria-hidden="true" strokeWidth={1.75} />
                  </Button>
                </span>
              </TooltipTrigger>
              {!online && <TooltipContent>You&apos;re offline</TooltipContent>}
            </Tooltip>
          )}
        </div>
        {(length >= 800 || over) && (
          <div className="flex flex-wrap justify-end gap-x-3 px-2 pt-1 text-xs text-content-muted">
            {over && (
              <span id="assistant-length-error" className="text-destructive">
                Use 1,000 characters or fewer.
              </span>
            )}
            <span>{length.toLocaleString()} / 1,000</span>
          </div>
        )}
        <span className="sr-only" aria-live="polite">
          {length >= 1000
            ? '1,000-character limit reached.'
            : length >= 900
              ? 'Fewer than 101 characters remaining.'
              : ''}
        </span>
      </form>
      <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs leading-4 text-content-muted">
        <span id="assistant-composer-hint" className="hidden lg:block">
          Enter to send · Shift+Enter for a new line
        </span>
        <p>
          WeatherWise AI uses live forecast data and can make mistakes. Check official warnings for
          severe weather.
        </p>
      </div>
    </footer>
  );
}
