import { chatResponseSchema, type CardOf, type ChatResponse } from '@/types/chat';
import raw from './real-responses.json' with { type: 'json' };

export const real = Object.fromEntries(
  Object.entries(raw).map(([name, value]) => [name, chatResponseSchema.parse(value)]),
);
export const fallback = real.fallback;
export const clarification = real.clarification;
export const current = fallback.cards.find(
  (card): card is CardOf<'current'> => card.type === 'current',
)!;
export const forecast = fallback.cards.find(
  (card): card is CardOf<'forecast'> => card.type === 'forecast',
)!;
export const historical = real.historical.cards.find(
  (card): card is CardOf<'historical'> => card.type === 'historical',
)!;
export const hourly = real.hourly.cards.find(
  (card): card is CardOf<'hourly'> => card.type === 'hourly',
)!;
export const notes = '<img src=x onerror=alert(1)> **bold**';
export const saved: CardOf<'saved'> = {
  ...current,
  type: 'saved',
  title: 'Saved weather',
  data: {
    record: {
      id: '67824a70-60fb-41da-b068-7ed0e74213fa',
      location: current.location,
      startDate: '2026-12-01',
      endDate: '2026-12-02',
      unit: 'celsius',
      notes: { text: notes, untrusted: true },
      summary: 'Saved readings for Colombo.',
    },
  },
};
export const stale = { ...current, meta: { ...current.meta, stale: true } };
export const nulls: CardOf<'current'> = {
  ...current,
  data: { temperature: null, feelsLike: null, wind: null, today: null, condition: null },
};
export const answer: ChatResponse = {
  ...fallback,
  mode: 'ai',
  degradedReason: null,
  cards: [current],
  reply: { text: 'Colombo is **27.8°C** with overcast skies.' },
  suggestions: ['What about tomorrow?'],
  grounding: { status: 'verified', claimsChecked: 1, ungroundedCount: 0 },
};
export const blocked: ChatResponse = {
  ...answer,
  mode: 'blocked',
  cards: [],
  suggestions: [],
  reply: { text: 'I can help with weather and trip planning.' },
  grounding: { status: 'not_applicable', claimsChecked: 0, ungroundedCount: 0 },
};
export function withMessageId(response: ChatResponse): ChatResponse {
  return { ...response, messageId: crypto.randomUUID() };
}
