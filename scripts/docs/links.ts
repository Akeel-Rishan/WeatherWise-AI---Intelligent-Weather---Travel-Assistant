import { dirname, posix, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { json, read, root, walk } from './files.js';

export const markdown = () => [
  'README.md',
  ...walk('docs').filter((path) => path.endsWith('.md') && !path.endsWith('/gate-report.md')),
];
const withoutCode = (source: string) =>
  source.replace(/^ {0,3}(`{3,}|~{3,}).*\n[\s\S]*?^ {0,3}\1[ \t]*$/gmu, '');
export function slug(heading: string) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]*>/gu, '')
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .replace(/\s/gu, '-');
}
export function anchors(source: string) {
  const result = new Set<string>();
  const counts = new Map<string, number>();
  for (const line of withoutCode(source).split('\n')) {
    const heading = /^#{1,6}\s+(.+?)\s*#*$/u.exec(line);
    if (heading) {
      const base = slug(heading[1]),
        count = counts.get(base) ?? 0;
      result.add(count ? base + '-' + count : base);
      counts.set(base, count + 1);
    }
    for (const attribute of line.matchAll(/\b(?:id|name)=["']([^"']+)["']/gu))
      result.add(attribute[1]);
  }
  return result;
}
export function destinations(source: string) {
  const text = withoutCode(source).replace(/<!--[^]*?-->/gu, '');
  return [
    ...text.matchAll(
      /\[[^\]\n]*\]\(<?([^\s)<]+)>?(?:\s+"[^"]*")?\)|^\[[^\]\n]+\]:\s*<?([^\s>]+)>?|(?:src|href)="([^"]+)"/gmu,
    ),
  ].map((match) => match[1] ?? match[2] ?? match[3]);
}
export function relativeIssue(file: string, href: string) {
  if (/^(?:[a-z]+:|\/\/)/iu.test(href)) return;
  if (href.startsWith('/')) return 'use a repository-relative path: ' + href;
  const [raw, fragment] = href.split('#', 2);
  try {
    const path = raw
      ? posix.normalize(posix.join(dirname(file).replace(/\\/gu, '/'), decodeURIComponent(raw)))
      : file;
    if (!existsSync(resolve(root, path)) || path.startsWith('../')) return 'missing ' + href;
    if (fragment && path.endsWith('.md') && !anchors(read(path)).has(decodeURIComponent(fragment)))
      return 'missing anchor ' + href;
  } catch {
    return 'invalid URL encoding in ' + href;
  }
}
export function localLinks() {
  return markdown().flatMap((file) =>
    destinations(read(file)).flatMap((href) => {
      const issue = relativeIssue(file, href);
      return issue ? [file + ' · ' + issue] : [];
    }),
  );
}
export async function externalLinks() {
  const reasons = json<Record<string, string>>('docs/external-links.json');
  const urls = [
    ...new Set(
      markdown()
        .flatMap((file) => destinations(read(file)))
        .filter((url) => /^https?:/u.test(url)),
    ),
  ].sort();
  const failed: string[] = [];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let next = urls.shift(); next; next = urls.shift()) {
        const url = new URL(next);
        if (
          url.hostname === 'localhost' ||
          url.hostname === '127.0.0.1' ||
          url.hostname.endsWith('.invalid')
        )
          continue;
        let result = 'unreachable';
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            let response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
            if (response.status === 405 || response.status === 403) {
              response = await fetch(url, { signal: AbortSignal.timeout(5000) });
              await response.body?.cancel();
            }
            if (response.ok) {
              result = '';
              break;
            }
            result = 'HTTP ' + response.status;
          } catch {
            result = 'unreachable';
          }
        }
        if (result) {
          const reason = reasons[url.hostname];
          console.log(
            (reason ? 'ALLOW ' : 'FAIL ') +
              url.origin +
              url.pathname +
              ' ' +
              result +
              (reason ? ' · ' + reason : ''),
          );
          if (!reason) failed.push(url.origin + url.pathname);
        }
      }
    }),
  );
  return failed;
}
export function verifyIndex(rendered: string) {
  const present = new Set(
    destinations(rendered).map((url) => posix.normalize('docs/' + url.split('#')[0])),
  );
  return walk('docs').filter(
    (path) =>
      !path.startsWith('docs/media/') &&
      !['docs/README.md', 'docs/submission/gate-report.md'].includes(path) &&
      !present.has(path),
  );
}
