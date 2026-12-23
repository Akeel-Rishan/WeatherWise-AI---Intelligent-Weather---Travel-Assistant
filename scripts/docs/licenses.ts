import { json, table } from './files.js';

type Lock = {
  packages: Record<
    string,
    { version?: string; license?: string; dev?: boolean; optional?: boolean }
  >;
};
const permitted = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'CC0-1.0',
  'BlueOak-1.0.0',
  'Python-2.0',
  'Unlicense',
  'MPL-2.0',
]);
export function allowedLicense(expression: string) {
  const tokens = expression.match(/[^\s()]+|[()]/gu) ?? [];
  let index = 0;
  function entry(): boolean {
    const token = tokens[index++];
    if (token !== '(') return permitted.has(token);
    const nested = alternatives();
    return tokens[index++] === ')' && nested;
  }
  function conjunction() {
    let result = entry();
    while (tokens[index]?.toUpperCase() === 'AND') {
      index++;
      result = entry() && result;
    }
    return result;
  }
  function alternatives() {
    let result = conjunction();
    while (tokens[index]?.toUpperCase() === 'OR') {
      index++;
      result = conjunction() || result;
    }
    return result;
  }
  const accepted = alternatives();
  return accepted && index === tokens.length;
}
export function licenseInventory() {
  const rows = ['backend', 'frontend'].flatMap((workspace) =>
    Object.entries(json<Lock>(workspace + '/package-lock.json').packages)
      .filter(([path, pkg]) => path.startsWith('node_modules/') && !pkg.dev)
      .map(([path, pkg]) => {
        const license = pkg.license ?? 'Unknown';
        const optional = pkg.optional ? 'optional' : 'regular';
        return {
          workspace,
          path,
          version: pkg.version ?? '—',
          license,
          optional,
          allowed: allowedLicense(license),
        };
      }),
  );
  return {
    flags: rows.filter((row) => !row.allowed),
    markdown: table(
      ['Workspace', 'Package path', 'Version', 'License', 'Install', 'Policy'],
      rows.map((row) => [
        row.workspace,
        '`' + row.path + '`',
        row.version,
        row.license,
        row.optional,
        row.allowed ? 'Allowed' : 'Review',
      ]),
    ),
  };
}
