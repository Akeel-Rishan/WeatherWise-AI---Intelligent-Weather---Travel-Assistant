import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../src/', import.meta.url));
export async function scanTiming() {
  const counts: Record<string, number> = {};
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (
      !entry.isFile() ||
      !entry.name.endsWith('.ts') ||
      entry.name.endsWith('.test.ts') ||
      entry.name.endsWith('.d.ts')
    )
      continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(root, path).replaceAll('\\', '/');
    if (name.startsWith('generated/') || /^lib\/clock\.ts$/.test(name)) continue;
    const source = await readFile(path, 'utf8');
    const hits = [...source.matchAll(/\b(?:Date\.now|Math\.random|new\s+Date)\(\s*\)/g)].length;
    if (hits) counts['src/' + name] = hits;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}
