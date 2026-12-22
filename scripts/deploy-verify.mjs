import { setTimeout as pause } from 'node:timers/promises';

const sha = process.env.DEPLOY_SHA;
const origins = [process.env.PROD_API_URL, process.env.PROD_WEB_URL];
if (!sha || !/^[0-9a-f]{40}$/u.test(sha)) throw new Error('DEPLOY_SHA must be a full Git SHA.');
for (const base of origins) {
  const url = new URL(base);
  const loopback =
    process.argv.includes('--local') && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !loopback) || url.origin !== base)
    throw new Error('Configure PROD_API_URL and PROD_WEB_URL as exact HTTPS origins.');
}
const endpoints = [origins[0] + '/api/health', origins[1] + '/version.json'];
async function reportedCommit(endpoint, position) {
  try {
    const response = await fetch(endpoint, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    const value = await response.json();
    return position === 0 ? value.data?.commit : value.commit;
  } catch {
    return null;
  }
}
const started = Date.now();
while (Date.now() - started < 720_000) {
  const [api, web] = await Promise.all(endpoints.map(reportedCommit));
  if (api === sha && web === sha) {
    console.log(
      '| Commit | API | Web | Wait ms |\n| --- | --- | --- | ---: |\n| ' +
        [sha, ...origins, Date.now() - started].join(' | ') +
        ' |',
    );
    process.exit(0);
  }
  await pause(15_000);
}
throw new Error('The API and frontend did not both report the expected commit within 12 minutes.');
