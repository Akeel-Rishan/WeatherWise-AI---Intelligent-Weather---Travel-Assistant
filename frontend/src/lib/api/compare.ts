import { apiFetch } from '@/lib/api';
import { compareBody, compareResponse, type CompareRequest } from '@/types/compare';

export function compareDestinations(
  input: CompareRequest,
  { signal }: { signal?: AbortSignal } = {},
) {
  return apiFetch('/api/destinations/compare', compareResponse, signal, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(compareBody.parse(input)),
  });
}
