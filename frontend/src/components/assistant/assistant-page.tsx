'use client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAiStatus } from '@/hooks/use-ai-status';
import { useChat } from '@/hooks/use-chat';
import { useHydrated } from '@/hooks/use-hydrated';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { maxMessageChars, optionPlace, sanitizeChatInput } from '@/lib/chat/request';
import { useChatStore } from '@/stores/chat-store';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import type { ClarificationOption } from '@/types/chat';
import { AiUnavailableBanner } from './ai-unavailable-banner';
import { AssistantHeader } from './assistant-header';
import { Composer } from './composer';
import { ContextBar } from './context-bar';
import { MessageList } from './message-list';

export function AssistantSkeleton() {
  return (
    <div
      aria-label="Loading assistant"
      aria-busy="true"
      className="mx-auto flex h-full w-full max-w-[860px] flex-col gap-3"
    >
      <Skeleton className="h-20" />
      <Skeleton className="h-24 w-4/5" />
      <Skeleton className="mt-auto h-20" />
    </div>
  );
}

export function AssistantPage() {
  const params = useSearchParams();
  const input = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const lastPrefill = useRef<string | null>(null);
  const focusClarification = useRef<string | null>(null);
  const hydrated = useHydrated(useChatStore.persist);
  const location = useLocationStore((state) => state.selectedLocation);
  const unit = useSettingsStore((state) => state.temperatureUnit);
  const messages = useChatStore((state) => state.messages);
  const online = useOnlineStatus();
  const { data: status } = useAiStatus();
  const { busy, progress, send, cancel, retry, newChat } = useChat();
  useEffect(() => {
    if (!useChatStore.persist.hasHydrated()) void useChatStore.persist.rehydrate();
  }, []);
  const prefill = params.get('q');
  useEffect(() => {
    // Dashboard and Travel Planner can link to /assistant?q=… when their chat entry points are added.
    if (!hydrated || !prefill || lastPrefill.current === prefill) return;
    lastPrefill.current = prefill;
    const clean = sanitizeChatInput(prefill);
    if (clean) useChatStore.getState().setDraft(clean.slice(0, maxMessageChars).toWellFormed());
  }, [hydrated, prefill]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const shell = document.documentElement;
    function resize() {
      if (viewport && Math.abs(viewport.scale - 1) < 0.03)
        shell.style.setProperty('--assistant-viewport', `${viewport.height}px`);
    }
    resize();
    viewport.addEventListener('resize', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      shell.style.removeProperty('--assistant-viewport');
    };
  }, []);
  const latest = messages.at(-1);
  useEffect(() => {
    if (
      busy ||
      latest?.role !== 'assistant' ||
      !latest.response.clarification ||
      focusClarification.current === latest.id
    )
      return;
    focusClarification.current = latest.id;
    if (document.activeElement === input.current)
      root.current
        ?.querySelector<HTMLButtonElement>(
          '[data-message-id="' + latest.id + '"] [data-clarification] button:not(:disabled)',
        )
        ?.focus({ preventScroll: true });
  }, [busy, latest]);
  const sendText = useCallback(
    (text: string) => {
      void send(text);
      input.current?.focus();
    },
    [send],
  );
  const choose = useCallback(
    (option: ClarificationOption) => {
      const name = option.displayName.text;
      void send(`I mean ${name}.`, { locationChoice: optionPlace(option), label: name });
      input.current?.focus();
    },
    [send],
  );
  const start = useCallback(() => {
    newChat();
    input.current?.focus();
  }, [newChat]);
  const stop = useCallback(() => {
    cancel();
    input.current?.focus();
  }, [cancel]);
  const edit = useCallback((id: string) => {
    const state = useChatStore.getState();
    const message = state.messages.find((item) => item.id === id);
    if (message?.role !== 'user') return;
    state.setDraft(message.requestText ?? message.text);
    state.updateMessages((previous) => previous.filter((item) => item.id !== id));
    input.current?.focus();
  }, []);
  if (!hydrated) return <AssistantSkeleton />;
  return (
    <div ref={root} className="mx-auto flex h-full min-h-0 w-full max-w-[860px] flex-col gap-2">
      <AssistantHeader count={messages.length} onNewChat={start}>
        <ContextBar location={location} unit={unit} />
      </AssistantHeader>
      {status?.available === false && <AiUnavailableBanner />}
      <MessageList
        messages={messages}
        unit={unit}
        location={location?.name}
        online={online}
        busy={busy}
        progress={progress}
        onSend={sendText}
        onSelect={choose}
        onRetry={retry}
        onEdit={edit}
        onNewChat={start}
      />
      <Composer input={input} busy={busy} online={online} onSend={sendText} onCancel={stop} />
    </div>
  );
}
