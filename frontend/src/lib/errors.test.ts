import { expect, it } from 'vitest';

import { ApiError } from '@/types/api';

import { normalizeError } from './errors';

it.each([
  ['NETWORK_ERROR', undefined, 'network', "Can't reach WeatherWise", true],
  ['TIMEOUT', undefined, 'timeout', 'That took too long', true],
  ['RATE_LIMITED', 429, 'rate-limited', 'Too many requests', true],
  ['UPSTREAM_ERROR', 502, 'upstream', 'Weather provider unavailable', true],
  ['UNAVAILABLE', 503, 'upstream', 'Weather provider unavailable', true],
  ['UPSTREAM_TIMEOUT', 504, 'upstream', 'Weather provider unavailable', true],
  ['VALIDATION_ERROR', 400, 'validation', "That request couldn't be completed", false],
  ['NOT_FOUND', 404, 'not-found', 'Not found', false],
  ['INVALID_RESPONSE', 200, 'parse', 'Unexpected response', true],
  ['ABORTED', undefined, 'ignore', '', false],
] as const)('maps API code %s and status %s', (code, status, kind, title, retryable) => {
  expect(
    normalizeError(new ApiError({ code, message: 'Private stack details' }, status)),
  ).toMatchObject({ kind, title, retryable });
});

it('keeps safe validation messages and hides raw paths and server internals', () => {
  const date = 'Date must be between 2026-12-19 and 2026-12-25 for this location';
  expect(
    normalizeError(new ApiError({ code: 'VALIDATION_ERROR', message: date }, 400)).message,
  ).toBe(date);
  expect(
    normalizeError(
      new ApiError(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request',
          details: [
            { path: ['weather', 'latitude'], message: 'Latitude must be between -90 and 90' },
          ],
        },
        400,
      ),
    ).message,
  ).toBe('Latitude must be between -90 and 90');
  expect(
    normalizeError(
      new ApiError({ code: 'VALIDATION_ERROR', message: 'ZodError [weather.latitude]' }, 400),
    ).message,
  ).toBe('Check your selection and try again.');
  expect(
    normalizeError(new ApiError({ code: 'INTERNAL', message: 'secret connection string' }, 500))
      .message,
  ).not.toContain('secret');
});

it('supplies a cooldown and request ID and safely handles unknown inputs', () => {
  const error = new ApiError(
    { code: 'RATE_LIMITED', message: 'Limit', requestId: 'req-1', retryAfterSeconds: 7 },
    429,
  );
  expect(normalizeError(error)).toMatchObject({
    retryAfterSeconds: 7,
    retryAt: error.receivedAt + 7000,
    requestId: 'req-1',
    message: 'Please wait 7 seconds and try again.',
  });
  for (const input of [null, 'error', { status: 400 }, undefined]) {
    expect(normalizeError(input).kind).toBe('unknown');
    expect(normalizeError(input, false).kind).toBe('offline');
  }
  expect(normalizeError(new DOMException('Cancelled', 'AbortError'), false).kind).toBe('ignore');
});
