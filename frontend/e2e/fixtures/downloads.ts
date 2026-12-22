import { readFile } from 'node:fs/promises';
import type { Download } from '@playwright/test';
import { parse } from 'csv-parse/sync';

export async function readDownload(download: Download) {
  const path = await download.path();
  if (!path) throw new Error('The browser did not store this download.');
  return readFile(path);
}

export function parseDailyCsv(file: Buffer) {
  const bom = file.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]));
  const raw = file.toString('utf8');
  let quoted = false;
  let bareRecordEnding = false;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '"') quoted = !quoted;
    if (!quoted && raw[i] === '\n' && raw[i - 1] !== '\r') bareRecordEnding = true;
  }
  if (!bom || !raw.endsWith('\r\n') || bareRecordEnding) {
    throw new Error('Expected a UTF-8 BOM and CRLF CSV download.');
  }
  return parse(file, { bom: true, columns: true, record_delimiter: '\r\n' }) as Record<
    string,
    string
  >[];
}
