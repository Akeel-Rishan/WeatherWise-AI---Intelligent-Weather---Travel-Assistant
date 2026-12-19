// Neutralize formula-like text before RFC 4180 escaping. The apostrophe can be
// visible in spreadsheet cells and is part of the raw CSV text. Numbers retain
// their original type and sign.
export type CsvCell = string | number | boolean | null | undefined;

function decimal(value: number): string {
  if (!Number.isFinite(value)) return '';
  const text = String(value);
  if (!text.includes('e')) return text;
  const [coefficient, exponent] = text.split('e');
  const negative = coefficient.startsWith('-');
  const [integer, fraction = ''] = (negative ? coefficient.slice(1) : coefficient).split('.');
  const digits = integer + fraction;
  const point = integer.length + Number(exponent);
  const expanded =
    point <= 0
      ? `0.${'0'.repeat(-point)}${digits}`
      : point >= digits.length
        ? digits.padEnd(point, '0')
        : `${digits.slice(0, point)}.${digits.slice(point)}`;
  return negative ? '-' + expanded : expanded;
}

function encodeCell(value: CsvCell) {
  if (value == null) return '';
  if (typeof value === 'number') return decimal(value);
  if (typeof value === 'boolean') return String(value);
  const normalized = value.replace(/\r\n/gu, '\n');
  const cleaned = normalized.replace(/\p{Cc}/gu, (character) =>
    character === '\n' ? character : '',
  );
  const risky =
    /^[ \u00a0]*[\t\r\n]/u.test(normalized) ||
    /^[=+\-@\n]/u.test(cleaned.normalize('NFKC').replace(/^ +/u, ''));
  const text = risky ? `'${cleaned}` : cleaned;
  return /[",\r\n]|^ | $/u.test(text) ? `"${text.replace(/"/gu, '""')}"` : text;
}

export function encodeCsv(rows: readonly (readonly CsvCell[])[], { bom = true } = {}) {
  const text = rows.map((row) => row.map(encodeCell).join(',')).join('\r\n');
  return (bom ? '\uFEFF' : '') + (rows.length ? text + '\r\n' : '');
}
