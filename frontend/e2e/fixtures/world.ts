import type { APIRequestContext } from '@playwright/test';
const address = 'http://127.0.0.1:4111';

export async function worldRequests(request: APIRequestContext) {
  const response = await request.get(address + '/control/requests');
  if (!response.ok()) throw new Error('Could not read the local fixture request log.');
  return response.json() as Promise<{ path: string; query: Record<string, string>; at: number }[]>;
}

export async function setScenario(
  request: APIRequestContext,
  scope: { place: string } | { lat: number; lon: number },
  behavior: unknown,
) {
  const response = await request.post(address + '/control/scenario', {
    data: { ...scope, behavior },
  });
  if (!response.ok()) throw new Error('Could not set the local weather scenario.');
}

export async function setLlmMode(request: APIRequestContext, mode: string, user?: string) {
  const response = await request.post(address + '/control/llm', { data: { mode, user } });
  if (!response.ok()) throw new Error('Could not set the local LLM mode.');
}
