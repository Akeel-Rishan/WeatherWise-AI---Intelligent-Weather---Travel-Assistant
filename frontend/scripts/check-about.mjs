import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function inspectAbout(source) {
  const placeholders = [
    ...new Set(
      Array.from(source.matchAll(/\[\[FILL:\s*([^\[\]\r\n]+?)\s*\]\]/g), ([, field]) => field),
    ),
  ];
  const urls = Array.from(
    source.matchAll(/\b(?:url|licenseUrl|linkedinUrl|repo)\s*:\s*(['"])([^'"\r\n]*)\1/g),
    ([, , url]) => url,
  ).filter((url) => !url.startsWith('[['));
  const invalidUrls = [...new Set(urls)].filter((url) => {
    if (!url.startsWith('https://') || /\s/.test(url)) return true;
    try {
      return !new URL(url).hostname;
    } catch {
      return true;
    }
  });
  return { placeholders, invalidUrls };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const source = readFileSync(new URL('../src/content/about.ts', import.meta.url), 'utf8');
  const { placeholders, invalidUrls } = inspectAbout(source);
  const prebuild = process.argv.includes('--prebuild');
  const strict = !prebuild || Boolean(process.env.CI || process.env.VERCEL);
  if (placeholders.length || invalidUrls.length) {
    const label = strict ? 'About content check failed' : 'About content warning';
    console.warn(label);
    for (const field of placeholders) console.warn('  [[FILL: ' + field + ']]');
    for (const url of invalidUrls) console.warn('  Invalid HTTPS URL: ' + url);
    if (strict) process.exitCode = 1;
  } else if (!prebuild) {
    console.log('About content check passed.');
  }
}
