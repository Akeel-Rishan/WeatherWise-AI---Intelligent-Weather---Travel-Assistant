import { afterEach, expect, it, vi } from 'vitest';

import { saveBlob } from './download-blob';
import { parseFilename } from './parse-content-disposition';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([
  ['attachment; filename=weather.csv', 'weather.csv'],
  ['attachment; filename="weather report.csv"', 'weather report.csv'],
  ['attachment; filename="fallback.csv"; filename*=UTF-8\'en\'caf%C3%A9.csv', 'café.csv'],
  ['attachment; filename="fallback.csv"; filename*=UTF-8\'\'%broken', 'fallback.csv'],
  ['attachment; example="x; filename=untrusted.csv"; filename="real.csv"', 'real.csv'],
  ["attachment; filename*=UTF-8''..%2F..%5C%E0%B4%AE.csv", 'മ.csv'],
  ['attachment; filename="../../weather.csv"', 'weather.csv'],
  [null, 'fallback.csv'],
])('parses and sanitizes %s', (header, expected) => {
  expect(parseFilename(header, 'fallback.csv')).toBe(expected);
});

function mockObjectUrl() {
  const create = vi.fn(() => 'blob:export');
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  return { create, revoke };
}

it('clicks and removes a download anchor and delays revoking its URL', () => {
  vi.useFakeTimers();
  const url = mockObjectUrl();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    expect(this.isConnected).toBe(true);
    expect(this.download).toBe('weather.csv');
  });
  const file = new Blob(['data']);
  saveBlob(file, 'weather.csv');
  expect(url.create).toHaveBeenCalledWith(file);
  expect(click).toHaveBeenCalledOnce();
  expect(document.querySelector('a[download]')).toBeNull();
  vi.advanceTimersByTime(999);
  expect(url.revoke).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(url.revoke).toHaveBeenCalledExactlyOnceWith('blob:export');
});

it('falls back to a new tab when the download attribute is unsupported', () => {
  vi.useFakeTimers();
  const { revoke } = mockObjectUrl();
  vi.spyOn(document, 'createElement').mockReturnValue({} as HTMLElement);
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  saveBlob(new Blob(), 'weather.json');
  expect(open).toHaveBeenCalledExactlyOnceWith('blob:export', '_blank', 'noopener');
  vi.advanceTimersByTime(1000);
  expect(revoke).toHaveBeenCalledWith('blob:export');
});
