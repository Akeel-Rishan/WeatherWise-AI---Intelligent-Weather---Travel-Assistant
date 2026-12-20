import { z } from 'zod';
import { apiFetch } from '@/lib/api';
import { aiStatusSchema, chatResponseSchema, type ChatRequest } from '@/types/chat';

export const chatRequestInit = (body: ChatRequest) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
export function sendChatMessage(body: ChatRequest, { signal }: { signal?: AbortSignal } = {}) {
  return apiFetch('/api/ai/chat', chatResponseSchema, signal, chatRequestInit(body), 40_000);
}
export function getAiStatus({ signal }: { signal?: AbortSignal } = {}) {
  return apiFetch('/api/ai/status', aiStatusSchema, signal);
}
export function deleteChatSession(id: string) {
  return apiFetch(
    '/api/ai/sessions/' + encodeURIComponent(id),
    z.object({ id: z.uuid(), deleted: z.boolean() }),
    undefined,
    { method: 'DELETE' },
  );
}
