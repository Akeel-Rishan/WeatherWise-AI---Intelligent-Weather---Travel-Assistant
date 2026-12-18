import { z } from 'zod';

import { ApiError, type ApiErrorBody, type ApiSuccess } from '@/types/api';

const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

const apiErrorBody = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
}) satisfies z.ZodType<ApiErrorBody>;

export async function apiFetch<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  let response: Response;

  try {
    response = await fetch(`${apiUrl}${path}`, { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: 'Could not reach the backend. Check that it is running and try again.',
    });
  }

  const envelope = z.discriminatedUnion('success', [
    z.object({ success: z.literal(true), data: schema }) satisfies z.ZodType<ApiSuccess<T>>,
    z.object({ success: z.literal(false), error: apiErrorBody }),
  ]);

  const body: unknown = await response.json().catch((error: unknown) => {
    if (signal?.aborted) throw error;
    return undefined;
  });
  const result = envelope.safeParse(body);

  if (result.success && !result.data.success) {
    throw new ApiError(result.data.error, response.status);
  }

  if (result.success && result.data.success && response.ok) {
    return result.data.data;
  }

  throw new ApiError(
    { code: 'INVALID_RESPONSE', message: 'The backend returned an unexpected response.' },
    response.status,
  );
}
