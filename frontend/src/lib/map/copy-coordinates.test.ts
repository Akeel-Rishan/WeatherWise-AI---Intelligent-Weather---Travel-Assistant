import { afterEach, expect, it, vi } from 'vitest';

import { copyCoordinates } from './copy-coordinates';

afterEach(() => vi.restoreAllMocks());

it('falls back to copying a temporary input and restores focus', async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const execute = Object.getOwnPropertyDescriptor(document, 'execCommand');
  const prior = document.createElement('button');
  document.body.append(prior);
  prior.focus();
  const command = vi.fn(() => true);
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('Unavailable');
        },
      },
    });
    Object.defineProperty(document, 'execCommand', { configurable: true, value: command });
    await copyCoordinates('6.9271°N, 79.8612°E');
    expect(command).toHaveBeenCalledExactlyOnceWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
    expect(prior).toHaveFocus();
  } finally {
    prior.remove();
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
    if (execute) Object.defineProperty(document, 'execCommand', execute);
    else Reflect.deleteProperty(document, 'execCommand');
  }
});
