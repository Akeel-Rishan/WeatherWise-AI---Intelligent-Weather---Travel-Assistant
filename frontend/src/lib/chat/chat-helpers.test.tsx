import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  answer,
  current,
  forecast,
  historical,
  hourly,
  notes,
  nulls,
  saved,
} from '@/test/fixtures/chat/fixtures';
import { useChatStore } from '@/stores/chat-store';
import {
  toCurrentView,
  toForecastView,
  toHistoricalView,
  toHourlyView,
  toSavedView,
} from './card-adapters';
import { getDegradedNotice } from './degraded-copy';
import {
  appendAssistant,
  deserialize,
  insertSessionResetNotice,
  markCancelled,
  markFailed,
  serializeForStorage,
  trimToLimit,
  type ChatMessage,
} from './message-model';
import { renderChatMarkdown } from './render-markdown';
import { getStarters } from './starters';
import { errorView } from '@/lib/errors';

const user: Extract<ChatMessage, { role: 'user' }> = {
  id: '76f617fb-0c38-45be-bb41-5b4b456dfa0b',
  role: 'user',
  text: 'Colombo',
  createdAt: 1,
  status: 'pending',
};

it('renders restricted formatting and preserves HTML, links, and unclosed markers as text', () => {
  const { container } = render(
    <div>
      {renderChatMarkdown(
        'A **bold** item\r\nnext\n\n- Alpha\n* Beta\n1. __First__\n\n<script>alert(1)</script> [link](http://x) **open',
      )}
    </div>,
  );
  expect(container.querySelectorAll('p,br,ul,ol,strong')).toHaveLength(7);
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(container.querySelector('script,a')).toBeNull();
  expect(container).toHaveTextContent('<script>alert(1)</script> [link](http://x) **open');
  expect(renderChatMarkdown('  \n')).toEqual([]);
});
it('formats each card using its units and preserves server labels, missing values and untrusted notes', () => {
  expect(toCurrentView(current).temperature).toBe(`${current.data.temperature}°C`);
  expect(toCurrentView(nulls).temperature).toBe('—');
  expect(toForecastView(forecast)[0].label).toBe('Today');
  expect(toHourlyView(hourly).rows).toHaveLength(hourly.data.rows.length);
  expect(
    toHourlyView({
      ...hourly,
      data: { ...hourly.data, rows: [{ time: '13:00', temperature: null }] },
    }).rows[0].temperature,
  ).toBe('—');
  expect(toHistoricalView(historical).readings.some(([name]) => name === 'Rainy days')).toBe(true);
  expect(toSavedView(saved)[0].notes).toBe(notes);
});
it('offers contextual starters with safe explicit locations when no place is selected', () => {
  expect(getStarters(true)).toHaveLength(8);
  expect(getStarters(true).filter((item) => item.usesHere)).toHaveLength(5);
  expect(getStarters(false).every((item) => !item.usesHere)).toBe(true);
});
it.each([
  'ai_unavailable',
  'ai_timeout',
  'ai_rate_limited',
  'ai_bad_response',
  'deadline',
] as const)('explains fallback reason %s', (reason) => {
  expect(getDegradedNotice('fallback', reason, 'not_applicable')?.title).toMatch(/unavailable/);
});
it('does not claim verification for blocked or ungrounded replies', () => {
  expect(getDegradedNotice('ai', null, 'verified')).toBeNull();
  expect(getDegradedNotice('ai', null, 'unverified')?.title).toMatch(/Exact figures/);
  expect(getDegradedNotice('blocked', null, 'not_applicable')?.tone).toBe('neutral');
});
it('trims completed pairs, records failure and cancellation, and inserts reset notices before the new turn', () => {
  const pair = appendAssistant([user], user.id, answer);
  expect(pair[0].status).toBe('sent');
  expect(trimToLimit([...pair, user], 2)).toEqual([user]);
  expect(markCancelled([user], user.id)[0].status).toBe('cancelled');
  expect(markFailed([user], user.id, errorView('network'))[0].status).toBe('failed');
  const second = { ...user, id: '4f2b68c7-be0d-4bb0-ab6a-7eb887f2a4ed' };
  expect(
    insertSessionResetNotice([...pair, second], second.id, crypto.randomUUID()).map(
      (message) => message.role,
    ),
  ).toEqual(['user', 'assistant', 'system-notice', 'user']);
  expect(insertSessionResetNotice([user], user.id, crypto.randomUUID())).toEqual([user]);
});
it('persists only versioned tab state and restores interrupted sends as failed', () => {
  sessionStorage.clear();
  useChatStore.getState().reset();
  useChatStore.getState().setDraft('private draft');
  useChatStore.getState().setSession(answer.sessionId);
  useChatStore.getState().addMessages(user);
  const text = sessionStorage.getItem('ww-chat-v1')!;
  expect(text).not.toContain('private draft');
  expect(deserialize(text)).toMatchObject({
    sessionId: answer.sessionId,
    messages: [{ status: 'failed', error: { kind: 'network', retryable: true } }],
  });
  expect(deserialize(serializeForStorage({ sessionId: null, messages: [] }))).toEqual({
    sessionId: null,
    messages: [],
  });
  expect(deserialize('{"version":1,"state":{"messages":[23]}}').messages).toEqual([]);
});
