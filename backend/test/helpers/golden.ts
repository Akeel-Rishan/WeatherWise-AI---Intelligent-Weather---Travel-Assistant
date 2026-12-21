import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect } from 'vitest';

const directory = new URL('../golden/', import.meta.url);
export async function expectGolden(name: string, value: unknown) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Invalid golden fixture name.');
  const file = new URL(name + '.json', directory);
  const normalized = JSON.stringify(value, null, 2) + '\n';
  if (process.env.UPDATE_GOLDEN === '1') {
    await mkdir(directory, { recursive: true });
    await writeFile(file, normalized);
  } else {
    expect(JSON.parse(normalized)).toEqual(JSON.parse(await readFile(file, 'utf8')));
  }
}
