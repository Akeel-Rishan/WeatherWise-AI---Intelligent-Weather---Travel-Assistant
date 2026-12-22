export default async function setup() {
  const endpoints = [
    'http://127.0.0.1:4110/health',
    'http://127.0.0.1:4100/api/health/ready',
    'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100') + '/',
  ];
  for (const endpoint of endpoints) {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error('E2E stack health check failed at ' + endpoint);
  }
  const reset = await fetch('http://127.0.0.1:4111/control/reset', {
    method: 'POST',
    signal: AbortSignal.timeout(4000),
  });
  if (!reset.ok) throw new Error('Could not reset the E2E world.');
}
