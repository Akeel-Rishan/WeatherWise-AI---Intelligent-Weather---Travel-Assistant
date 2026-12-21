import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { FullConfig } from '@playwright/test';
import { popularLocations } from '@/config/popular-locations';

export const auditApi = process.env.AUDIT_API_URL ?? 'http://localhost:4000';
export const runPath = '../reports/a11y/' + (process.env.AUDIT_RUN ?? 'latest');

export default async function setup(config: FullConfig) {
  const base = config.projects[0].use.baseURL ?? 'http://localhost:3000';
  await mkdir(runPath + '/results', { recursive: true });
  process.env.AUDIT_RUN_ID = randomUUID();
  const check = async (url: string) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(4500) }).catch(() => null);
    if (!response?.ok)
      throw new Error(
        'Audit requires ' +
          url +
          '. Start the existing frontend and API, or configure AUDIT_BASE_URL and AUDIT_API_URL.',
      );
    return response;
  };
  await check(new URL('/about', base).href);
  const dev = await fetch(new URL('/dev/states', base), {
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  process.env.AUDIT_DEVELOPMENT = dev?.ok ? '1' : '';
  delete process.env.AUDIT_HISTORY_ID;
  if (process.env.AUDIT_FIXTURES_ONLY === '1') {
    if (!dev?.ok) throw new Error('AUDIT_FIXTURES_ONLY requires the development playground.');
    await writeFile(
      runPath + '/setup.json',
      JSON.stringify(
        {
          runId: process.env.AUDIT_RUN_ID,
          base,
          development: true,
          savedRecord: false,
          fixturesOnly: true,
        },
        null,
        2,
      ),
    );
    return;
  }
  await check(auditApi + '/api/health');
  const { name, latitude, longitude, country, admin1 } = popularLocations[0];
  let id: string | undefined;
  try {
    for (const year of [2024, 2023, 2022]) {
      const response = await fetch(auditApi + '/api/history', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          location: { name, latitude, longitude, country, admin1 },
          startDate: year + '-09-17',
          endDate: year + '-09-18',
          unit: 'celsius',
          notes: 'Temporary accessibility audit fixture',
        }),
        signal: AbortSignal.timeout(14_000),
      });
      if (response.status === 409) continue;
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = (await response.json()) as { data?: { id?: string } };
      if (response.status === 201 && body.data?.id) id = body.data.id;
      if (id) process.env.AUDIT_HISTORY_ID = id;
      break;
    }
  } catch (error) {
    console.warn('Saved-detail fixture unavailable. ' + String(error));
  }
  if (!id)
    console.warn('Saved-detail audit skipped because no disposable record could be created.');
  await writeFile(
    runPath + '/setup.json',
    JSON.stringify(
      { runId: process.env.AUDIT_RUN_ID, base, development: dev?.ok ?? false, savedRecord: !!id },
      null,
      2,
    ),
  );
  return async () => {
    if (!id) return;
    const response = await fetch(auditApi + '/api/history/' + encodeURIComponent(id), {
      method: 'DELETE',
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);
    if (!response?.ok) console.warn('Could not clean up temporary audit record ' + id);
  };
}
