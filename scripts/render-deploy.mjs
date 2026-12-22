const hook = process.env.RENDER_DEPLOY_HOOK_URL;
const sha = process.env.DEPLOY_SHA;
if (!hook || !sha || !/^[0-9a-f]{40}$/u.test(sha))
  throw new Error('Set RENDER_DEPLOY_HOOK_URL and a full DEPLOY_SHA.');
let url;
try {
  url = new URL(hook);
} catch {
  throw new Error('Invalid RENDER_DEPLOY_HOOK_URL.');
}
if (url.origin !== 'https://api.render.com' || !url.pathname.startsWith('/deploy/'))
  throw new Error('Set the HTTPS Render dashboard deploy hook URL.');
url.searchParams.set('ref', sha);
let status;
try {
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  status = response.status;
  await response.body?.cancel();
} catch {
  throw new Error('Render deploy hook could not be reached.');
}
if (status < 200 || status >= 300) throw new Error('Render deploy hook returned HTTP ' + status);
console.log('Render accepted the requested commit.');
