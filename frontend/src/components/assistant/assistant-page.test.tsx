import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useChatStore } from '@/stores/chat-store';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import { answer, clarification, fallback, withMessageId } from '@/test/fixtures/chat/fixtures';
import { ApiError } from '@/types/api';
import type { ChatEvent, ChatResponse } from '@/types/chat';
import { AssistantHeader } from './assistant-header';
import { AssistantPage } from './assistant-page';

const mocks = vi.hoisted(() => ({
  stream: vi.fn(),
  remove: vi.fn(),
  announce: vi.fn(),
  status: vi.fn(),
  prefill: '',
}));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(mocks.prefill) }));
vi.mock('@/lib/api/chat-stream', () => ({ streamChatMessage: mocks.stream }));
vi.mock('@/lib/api/chat', () => ({ deleteChatSession: mocks.remove, getAiStatus: mocks.status }));
vi.mock('@/components/feedback/live-region', () => ({ useAnnounce: () => mocks.announce }));
Element.prototype.scrollTo = vi.fn();
window.matchMedia = (query) => ({
  media: query,
  matches: false,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => true,
});

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  useChatStore.getState().reset();
  useLocationStore.setState({ selectedLocation: null });
  useSettingsStore.setState({ temperatureUnit: 'celsius' });
  mocks.prefill = '';
  mocks.status.mockResolvedValue({ available: true });
  mocks.remove.mockResolvedValue({ deleted: true });
});
function page() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TooltipProvider>
        <AssistantPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}
const input = () => screen.getByRole('textbox', { name: 'Message the assistant' });
async function send(value: string) {
  const composer = await screen.findByRole('textbox');
  fireEvent.change(composer, { target: { value } });
  fireEvent.keyDown(composer, { key: 'Enter' });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('renders the empty state, streams a result, follows up, and resolves an inert clarification', async () => {
  const waiting = deferred<ChatResponse>();
  let emit!: (item: ChatEvent) => void;
  mocks.stream
    .mockImplementationOnce((_body, options) => {
      emit = options.onEvent;
      return waiting.promise;
    })
    .mockResolvedValueOnce(withMessageId(fallback))
    .mockResolvedValueOnce(withMessageId(clarification))
    .mockResolvedValueOnce(withMessageId(answer));
  page();
  fireEvent.click(await screen.findByRole('button', { name: /Will it rain in Colombo/ }));
  expect(screen.getByRole('log')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('Thinking…')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  act(() =>
    emit({
      event: 'status',
      data: { phase: 'tool_start', label: 'Checking the Colombo forecast' },
    }),
  );
  await screen.findByText('Checking the Colombo forecast');
  expect(mocks.announce).toHaveBeenCalledWith('Checking the Colombo forecast');
  await act(async () => waiting.resolve(answer));
  const assistant = screen.getByRole('article', { name: 'Assistant replied' });
  expect(within(assistant).getByRole('region', { name: /Current weather/ })).toBeVisible();
  fireEvent.click(within(assistant).getByRole('button', { name: 'Details' }));
  expect(within(assistant).getByText('Figures checked against live data')).toBeVisible();
  fireEvent.click(within(assistant).getByRole('button', { name: 'What about tomorrow?' }));
  await screen.findByText('AI assistant temporarily unavailable');
  expect(
    within(assistant).queryByRole('button', { name: 'What about tomorrow?' }),
  ).not.toBeInTheDocument();
  await send("What's the weather in Springfield?");
  const choices = await screen.findByRole('group', { name: 'Choose a location' });
  const option = within(choices).getAllByRole('button')[0];
  expect(option).toHaveFocus();
  fireEvent.click(option);
  await screen.findByText(/^Selected:/);
  expect(option).toBeDisabled();
  expect(mocks.stream.mock.calls[3][0]).toMatchObject({
    locationChoice: { name: 'Springfield' },
    context: { unit: 'celsius' },
  });
});

it('prefills without sending, blocks empty or long drafts, and honors Shift+Enter and IME', async () => {
  mocks.prefill = 'q=%20%00Colombo%20forecast%20';
  page();
  await waitFor(() => expect(input()).toHaveValue('Colombo forecast'));
  expect(mocks.stream).not.toHaveBeenCalled();
  fireEvent.keyDown(input(), { key: 'Enter', shiftKey: true });
  fireEvent.compositionStart(input());
  fireEvent.keyDown(input(), { key: 'Enter' });
  fireEvent.compositionEnd(input());
  fireEvent.change(input(), { target: { value: 'a'.repeat(1001) } });
  expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  expect(screen.getByText('Use 1,000 characters or fewer.')).toBeVisible();
  fireEvent.keyDown(input(), { key: 'Enter' });
  expect(mocks.stream).not.toHaveBeenCalled();
});

it('shows failures with retry, cancels without an answer, and deletes the session on reset', async () => {
  mocks.stream
    .mockRejectedValueOnce(new ApiError({ code: 'NETWORK_ERROR', message: 'Offline' }))
    .mockResolvedValueOnce(answer);
  page();
  await send('Colombo');
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  await screen.findByRole('article', { name: 'Assistant replied' });
  let signal: AbortSignal | undefined;
  mocks.stream
    .mockImplementationOnce((_body, options) => {
      signal = options.signal;
      return new Promise(() => {});
    })
    .mockResolvedValueOnce(withMessageId(answer));
  await send('Another question');
  fireEvent.keyDown(input(), { key: 'Escape' });
  expect(signal?.aborted).toBe(true);
  expect(screen.getByText('Stopped')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Resend' }));
  await waitFor(() =>
    expect(screen.getAllByRole('article', { name: 'Assistant replied' })).toHaveLength(2),
  );
  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
  await screen.findByText('Ask about the weather, your plans, or your trip');
  expect(mocks.remove).toHaveBeenCalledWith(answer.sessionId);
  expect(sessionStorage.getItem('ww-chat-v1')).toBeNull();
});

it('shows the unavailable banner and keeps past replies in their original unit', async () => {
  mocks.status.mockResolvedValue({ available: false });
  mocks.stream.mockResolvedValueOnce(answer);
  page();
  await screen.findByText(/currently unavailable/);
  await send('Colombo');
  await screen.findByRole('article', { name: 'Assistant replied' });
  act(() => useSettingsStore.setState({ temperatureUnit: 'fahrenheit' }));
  expect(screen.getByText('Shown in °C')).toBeVisible();
  expect(screen.getAllByText('27.8°C').length).toBeGreaterThan(0);
});

it('confirms a long conversation reset and restores focus when cancelled', async () => {
  const onNewChat = vi.fn();
  render(
    <AssistantHeader count={8} onNewChat={onNewChat}>
      {null}
    </AssistantHeader>,
  );
  const trigger = screen.getByRole('button', { name: 'New chat' });

  fireEvent.click(trigger);
  const dialog = screen.getByRole('alertdialog', { name: 'Start a new chat?' });
  const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
  expect(cancel).toHaveFocus();
  fireEvent.keyDown(cancel, { key: 'Escape' });
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(onNewChat).not.toHaveBeenCalled();

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Start new' }));
  await waitFor(() => expect(onNewChat).toHaveBeenCalledOnce());
});

it('keeps an open conversation on session reset and offers the daily-limit state without retry', async () => {
  mocks.stream
    .mockResolvedValueOnce(answer)
    .mockResolvedValueOnce(withMessageId({ ...answer, sessionReset: true }))
    .mockRejectedValueOnce(
      new ApiError(
        {
          code: 'RATE_LIMITED',
          message: 'Daily message limit reached. Try again tomorrow.',
          retryAfterSeconds: 3600,
        },
        429,
      ),
    );
  page();
  await send('Colombo today');
  await screen.findByRole('article', { name: 'Assistant replied' });
  await send('Colombo tomorrow');
  expect(await screen.findByRole('article', { name: 'Conversation notice' })).toHaveTextContent(
    'The assistant restarted',
  );
  expect(screen.getAllByRole('article', { name: 'Assistant replied' })).toHaveLength(2);
  await send('Another question');
  expect(await screen.findByText("You've reached today's message limit")).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(sessionStorage.getItem('ww-chat-v1')).toContain('"kind":"daily-cap"');
});
