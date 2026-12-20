'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAnnounce } from '@/components/feedback/live-region';
import { deleteChatSession } from '@/lib/api/chat';
import { streamChatMessage } from '@/lib/api/chat-stream';
import {
  appendAssistant,
  appendUser,
  insertSessionResetNotice,
  markCancelled,
  markFailed,
  resetNotice,
  type ChatError,
  type ChatMessage,
} from '@/lib/chat/message-model';
import { maxMessageChars, sanitizeChatInput, toChatPlace } from '@/lib/chat/request';
import { mapStatusEvent } from '@/lib/chat/status-labels';
import { isAborted, normalizeError } from '@/lib/errors';
import { aiKeys } from '@/lib/query-keys';
import { useChatStore } from '@/stores/chat-store';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import { ApiError } from '@/types/api';
import type { ChatPlace, ChatProgress } from '@/types/chat';

type Options = { locationChoice?: ChatPlace; label?: string };
type Phase = 'idle' | 'sending' | 'streaming';
type Active = { id: string; controller: AbortController; timer?: ReturnType<typeof setTimeout> };
export function classifyChatError(error: unknown, online = true): ChatError {
  const normalized = normalizeError(error, online);
  if (!online) return { ...normalized, retryable: true };
  if (
    error instanceof ApiError &&
    error.status === 429 &&
    /daily message limit/i.test(error.message)
  )
    return {
      ...normalized,
      action: 'daily-cap',
      retryable: false,
      title: "You've reached today's message limit",
      message: normalized.retryAt
        ? 'You can send more messages after ' +
          new Intl.DateTimeFormat(undefined, {
            hour: 'numeric',
            minute: '2-digit',
            weekday: 'short',
          }).format(normalized.retryAt) +
          '.'
        : 'Try again after the next UTC midnight.',
    };
  if (
    error instanceof ApiError &&
    error.status === 400 &&
    /conversation is getting long/i.test(error.message)
  )
    return {
      ...normalized,
      action: 'new-chat',
      title: 'This conversation is getting long.',
      message: 'Start a new chat to keep going.',
      retryable: false,
    };
  return normalized;
}
export function useChat() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<ChatProgress | null>(null);
  const active = useRef<Active | null>(null);
  const announce = useAnnounce();
  const client = useQueryClient();
  const cancel = useCallback(() => {
    const current = active.current;
    if (!current) return;
    active.current = null;
    clearTimeout(current.timer);
    current.controller.abort();
    useChatStore.getState().updateMessages((messages) => markCancelled(messages, current.id));
    setPhase('idle');
    setProgress(null);
  }, []);
  useEffect(
    () => () => {
      const request = active.current;
      if (request) {
        active.current = null;
        clearTimeout(request.timer);
        request.controller.abort();
        useChatStore.getState().updateMessages((messages) => markCancelled(messages, request.id));
      }
    },
    [],
  );

  const send = useCallback(
    async (text: string, options: Options = {}, replaceId?: string) => {
      const message = sanitizeChatInput(text);
      if (active.current || !message || message.length > maxMessageChars || !navigator.onLine)
        return;
      const existing = useChatStore.getState();
      const id = replaceId ?? crypto.randomUUID();
      const request: Active = { id, controller: new AbortController() };
      active.current = request;
      const { locationChoice, label } = options;
      const pending = {
        id,
        role: 'user',
        text: label ?? message,
        createdAt: Date.now(),
        status: 'pending',
        ...(locationChoice
          ? { locationChoice, requestText: message, label, kind: 'clarification-choice' }
          : {}),
      } satisfies ChatMessage;
      existing.updateMessages((messages) =>
        replaceId
          ? messages.map((m) => (m.id === id ? pending : m))
          : appendUser(messages, pending),
      );
      existing.setDraft('');
      setPhase('sending');
      setProgress({ phase: 'thinking', label: 'Thinking…' });
      announce('Thinking…');
      let lastLabel = 'Thinking…',
        lastTime = performance.now(),
        reset = false;
      const emit = (item: ChatProgress) => {
        const label = mapStatusEvent(item);
        if (label === lastLabel) return;
        lastLabel = label;
        lastTime = performance.now();
        setProgress({ ...item, label });
        announce(label);
      };
      function applySession(sessionId: string, sessionReset: boolean) {
        const state = useChatStore.getState();
        state.setSession(sessionId);
        if (sessionReset && !reset) {
          reset = true;
          const notices = insertSessionResetNotice(state.messages, id, crypto.randomUUID());
          if (notices !== state.messages) {
            state.updateMessages(() => notices);
            announce(resetNotice);
          }
        }
      }
      const selected = useLocationStore.getState().selectedLocation;
      try {
        const response = await streamChatMessage(
          {
            ...(existing.sessionId ? { sessionId: existing.sessionId } : {}),
            message,
            context: {
              unit: useSettingsStore.getState().temperatureUnit,
              ...(selected ? { selectedLocation: toChatPlace(selected) } : {}),
            },
            ...(locationChoice ? { locationChoice } : {}),
          },
          {
            signal: request.controller.signal,
            onEvent: (event) => {
              if (active.current !== request) return;
              if (event.event === 'session') {
                applySession(event.data.sessionId, event.data.sessionReset);
                setPhase('streaming');
              }
              if (event.event === 'status') {
                setPhase('streaming');
                const wait = 250 - (performance.now() - lastTime);
                clearTimeout(request.timer);
                if (wait <= 0) emit(event.data);
                else
                  request.timer = setTimeout(() => {
                    if (active.current === request) emit(event.data);
                  }, wait);
              }
            },
          },
        );
        if (active.current !== request) return;
        applySession(response.sessionId, response.sessionReset);
        useChatStore
          .getState()
          .updateMessages((messages) => appendAssistant(messages, id, response));
        if (response.mode === 'fallback')
          void client.invalidateQueries({ queryKey: aiKeys.status() });
      } catch (error) {
        if (active.current !== request) return;
        if (isAborted(error))
          useChatStore.getState().updateMessages((messages) => markCancelled(messages, id));
        else {
          const view = classifyChatError(error, navigator.onLine);
          useChatStore.getState().updateMessages((messages) => markFailed(messages, id, view));
          announce(view.title);
        }
      } finally {
        clearTimeout(request.timer);
        if (active.current === request) {
          active.current = null;
          setPhase('idle');
          setProgress(null);
        }
      }
    },
    [announce, client],
  );

  const retry = useCallback(
    (id: string) => {
      const message = useChatStore.getState().messages.find((item) => item.id === id);
      if (
        message?.role === 'user' &&
        (message.status === 'failed' || message.status === 'cancelled')
      ) {
        const lastUser = useChatStore
          .getState()
          .messages.findLastIndex((item) => item.role === 'user');
        const latest = useChatStore.getState().messages[lastUser]?.id === id;
        void send(
          message.requestText ?? message.text,
          { locationChoice: message.locationChoice, label: message.label },
          latest ? id : undefined,
        );
      }
    },
    [send],
  );
  const newChat = useCallback(() => {
    cancel();
    const { sessionId, reset } = useChatStore.getState();
    reset();
    useChatStore.persist.clearStorage();
    if (sessionId) void deleteChatSession(sessionId).catch(() => undefined);
  }, [cancel]);
  return { phase, busy: phase !== 'idle', progress, send, cancel, retry, newChat };
}
