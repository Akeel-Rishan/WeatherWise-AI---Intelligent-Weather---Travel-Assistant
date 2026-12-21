import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { popularLocations } from '@/config/popular-locations';
import {
  current,
  forecast,
  hourly,
  historical,
  saved,
  fallback,
  clarification,
} from '@/test/fixtures/chat/fixtures';
import { serializeForStorage, type ChatMessage } from '@/lib/chat/message-model';
import { errorView } from '@/lib/errors';
import type { Theme } from './matrix';

export async function seedBrowser(page: Page, theme: Theme) {
  const place = popularLocations[0];
  const now = Date.now();
  const messages: ChatMessage[] = [
    {
      id: randomUUID(),
      role: 'user',
      createdAt: now,
      text: 'What is the weather in Colombo?',
      status: 'sent',
    },
    {
      id: randomUUID(),
      role: 'assistant',
      createdAt: now,
      text: fallback.reply.text,
      status: 'sent',
      response: { ...fallback, cards: [current, forecast, hourly] },
    },
    {
      id: randomUUID(),
      role: 'assistant',
      createdAt: now,
      text: 'Here is your weather history.',
      status: 'sent',
      response: { ...fallback, cards: [historical, saved] },
    },
    {
      id: randomUUID(),
      role: 'user',
      createdAt: now,
      text: 'How about Springfield?',
      status: 'sent',
    },
    {
      id: randomUUID(),
      role: 'assistant',
      createdAt: now,
      text: clarification.reply.text,
      status: 'sent',
      response: clarification,
    },
    {
      id: randomUUID(),
      role: 'user',
      createdAt: now,
      text: 'Will it rain on Friday?',
      status: 'failed',
      error: errorView('network'),
    },
  ];
  await page.addInitScript(
    ({ place, theme, chat }) => {
      localStorage.setItem('theme', theme);
      localStorage.setItem(
        'weatherwise-location',
        JSON.stringify({
          state: { selectedLocation: place, recentLocations: [place] },
          version: 0,
        }),
      );
      localStorage.setItem(
        'weatherwise-settings',
        JSON.stringify({ state: { temperatureUnit: 'celsius' }, version: 0 }),
      );
      sessionStorage.setItem('ww-chat-v1', chat);
    },
    { place, theme, chat: serializeForStorage({ sessionId: null, messages }) },
  );
}

export async function settle(page: Page, selector = 'main') {
  const ready = await page
    .locator(selector)
    .first()
    .waitFor({ state: 'visible', timeout: 6500 })
    .then(
      () => true,
      () => false,
    );
  await page.waitForLoadState('networkidle', { timeout: 2400 }).catch(() => undefined);
  return ready;
}
