import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const signatures = [
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}\b/u],
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/u],
  ['Render or Vercel token', /\b(?:rnd_[A-Za-z0-9_-]{20,}|vcp_[A-Za-z0-9_-]{20,})\b/u],
  ['bearer credential', /\bBearer [A-Za-z0-9_-]{24,}(?:\.[A-Za-z0-9_-]+){0,2}\b/u],
  ['Render deploy hook', /https:\/\/api\.render\.com\/deploy\/[^\s"'<>]+[?&]key=[a-z0-9_-]{12,}/iu],
];
const fixtureUsers = new Set([
  'test:test',
  'weatherwise_test:weatherwise_test_local',
  'local:local',
  'fixture:fixture',
]);

export function scanSecrets(text, file = '') {
  const matches = [];
  for (const [name, pattern] of signatures) if (pattern.test(text)) matches.push(name);
  for (const result of text.matchAll(
    /\bpostgres(?:ql)?:\/\/([^\s:/@<>]+):([^\s/@<>]+)@([^\s/"'<>]+)(?:\/([^\s?"'<>]+))?/giu,
  )) {
    const [, user, password, host, database] = result;
    if (
      file.endsWith('.example') &&
      host === '127.0.0.1:5432' &&
      user === 'weatherwise' &&
      password === 'weatherwise_dev' &&
      database === 'weatherwise'
    )
      continue;
    if (
      fixtureUsers.has(user + ':' + password) &&
      /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/u.test(host) &&
      database?.includes('test')
    )
      continue;
    matches.push('PostgreSQL URL with password');
    break;
  }
  return matches;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const git = (...args) => execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 });
  const staged = process.argv.includes('--staged');
  const paths = staged
    ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    : git('ls-files', '-z');
  const files = paths.toString().split('\0').filter(Boolean);
  for (const file of files) {
    if (/(^|\/)\.env[^/]*$/u.test(file) && !file.endsWith('.example')) {
      console.error(file + ' contains a tracked environment file.');
      process.exitCode = 1;
      continue;
    }
    const bytes = staged ? git('show', ':' + file) : readFileSync(file);
    if (bytes.includes(0)) continue;
    const found = scanSecrets(bytes.toString('utf8'), file);
    if (!found.length) continue;
    console.error(file + ' · ' + found.join(', '));
    process.exitCode = 1;
  }
  if (!process.exitCode)
    console.log((staged ? 'Staged' : 'Tracked') + ' files passed the credential scan.');
}
