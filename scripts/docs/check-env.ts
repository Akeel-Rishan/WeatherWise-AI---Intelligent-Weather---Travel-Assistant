import { parseEnv } from 'node:util';
import { scanSecrets } from '../check-secrets.mjs';
import { createEnvSchema } from '../../backend/src/config/env-schema.js';
import { read, table, tracked, walk } from './files.js';

export const examplePaths = [
  '.env.example',
  'backend/.env.example',
  'backend/.env.production.example',
  'backend/.env.test.example',
  'frontend/.env.example',
  'frontend/.env.production.example',
] as const;
type Entry = {
  key: string;
  value: string;
  comment: string;
  raw: string;
  commented: boolean;
  secret: boolean;
  declaredDefault?: string;
};

export function entries(source: string): Entry[] {
  return source.split('\n').flatMap((line, offset, lines) => {
    const match = /^(# )?([A-Z][A-Z0-9_]*)=(.*)$/u.exec(line);
    if (!match) return [];
    const [, prefix, key, raw] = match;
    const comment = lines[offset - 1] ?? '';
    if (
      !/^# .+\.(?: \[(?:required|optional)\])(?: \[secret\])?(?: \[(?:default|example): [^\]]*\])*$/u.test(
        comment,
      )
    )
      throw new Error(key + ' requires a structured comment immediately above its assignment.');
    return [
      {
        key,
        raw,
        value: parseEnv(key + '=' + raw)[key] ?? '',
        commented: !!prefix,
        comment,
        secret: comment.includes('[secret]'),
        declaredDefault: /\[default: ([^\]]*)\]/u.exec(comment)?.[1],
      },
    ];
  });
}

const auxiliary: Record<string, string> = {
  GIT_COMMIT: 'Self-hosted build ID',
  RENDER_GIT_COMMIT: 'Render-supplied revision',
  RENDER_EXTERNAL_URL: 'Render-supplied origin',
  RENDER_INSTANCE_ID: 'Render-supplied instance',
  NODE_VERSION: 'Render Blueprint runtime selection',
  LOG_LEVEL: 'Pino logging option',
  CLOCK_FIXED_ISO: 'Test clock',
  LLM_MOCK_SCRIPT: 'Test model script',
  E2E_CONTROL_URL: 'Test fixture control origin',
  E2E_FRONTEND_PORT: 'Browser test port',
  POSTGRES_USER: 'Compose initialization',
  POSTGRES_PASSWORD: 'Compose initialization',
  POSTGRES_PORT: 'Compose host port',
};
const credentials = new Set([
  'POSTGRES_PASSWORD',
  'DATABASE_URL',
  'DIRECT_URL',
  'DATABASE_URL_TEST',
  'GEMINI_API_KEY',
  'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY',
]);
const injected = new Set(['NEXT_PUBLIC_BUILT_AT', 'NEXT_PUBLIC_DEPLOY_ENV']);
export function backendDefaults(production = false) {
  return Object.fromEntries(
    Object.entries(createEnvSchema(production).shape).map(([name, rule]) => {
      const result = rule.safeParse(undefined);
      return [name, { required: !result.success, value: result.success ? result.data : undefined }];
    }),
  );
}
export function templateData() {
  const schema = createEnvSchema();
  const defects: string[] = [];
  const localRules = backendDefaults(),
    prodRules = backendDefaults(true);
  const publicReads = new Set(['NEXT_PUBLIC_MAP_TILE_URL']);
  for (const path of [
    ...walk('frontend/src'),
    ...walk('frontend/scripts'),
    'frontend/next.config.mjs',
  ]) {
    if (!/\.(?:tsx?|mjs)$/u.test(path)) continue;
    for (const match of read(path).matchAll(/(?:process\.env|source)\.(NEXT_PUBLIC_[A-Z0-9_]+)/gu))
      if (!injected.has(match[1])) publicReads.add(match[1]);
  }
  const rows = examplePaths.flatMap((path) => {
    const source = read(path);
    const items = entries(source);
    const keys = new Set(items.map((item) => item.key));
    if (keys.size !== items.length) defects.push(path + ' contains duplicate settings.');
    for (const kind of scanSecrets(source, path)) defects.push(path + ' contains ' + kind);
    const production = path.includes('.production.');
    const frontend = path.startsWith('frontend/');
    for (const item of items) {
      const rule = (production ? prodRules : localRules)[item.key];
      if (credentials.has(item.key) && !item.secret)
        defects.push(path + ' must mark ' + item.key + ' secret.');
      if (production && item.secret && item.value)
        defects.push(path + ' must leave ' + item.key + ' empty.');
      if (frontend && !publicReads.has(item.key))
        defects.push(path + ' has an unknown frontend key ' + item.key);
      if (!frontend && !rule && !Object.hasOwn(auxiliary, item.key))
        defects.push(path + ' has an unknown key ' + item.key);
      if (
        production &&
        ['CLOCK_FIXED_ISO', 'LLM_MOCK_SCRIPT', 'E2E_CONTROL_URL', 'DATABASE_URL_TEST'].includes(
          item.key,
        )
      )
        defects.push(path + ' contains a test-only setting.');
      if (
        rule &&
        item.declaredDefault !== (rule.value === undefined ? undefined : String(rule.value))
      )
        defects.push(path + ' documents a stale default for ' + item.key + '.');
      if (!production && item.raw && /^(?:postgres(?:ql)?:\/\/)/iu.test(item.value)) {
        const url = new URL(item.value);
        if (
          !['localhost', '127.0.0.1'].includes(url.hostname) &&
          !url.hostname.endsWith('.invalid')
        )
          defects.push(path + ' must use loopback or a placeholder database host.');
      }
    }
    if (path === 'backend/.env.example') {
      for (const key of Object.keys(schema.shape))
        if (!keys.has(key)) defects.push(path + ' lacks ' + key);
      const result = schema.safeParse(parseEnv(source));
      if (!result.success)
        defects.push(
          path + ' invalid values: ' + result.error.issues.map((x) => x.path.join('.')).join(', '),
        );
    }
    if (frontend)
      for (const key of publicReads) if (!keys.has(key)) defects.push(path + ' lacks ' + key);
    return items.map((item) => ({ path, item }));
  });
  for (const path of tracked())
    if (/(^|\/)\.env[^/]*$/u.test(path) && !path.endsWith('.example'))
      defects.push('Private environment file is tracked: ' + path);
  if (defects.length) throw new Error(defects.join('\n'));
  return rows;
}
export function envMatrix() {
  return table(
    ['Variable', 'Service / where to set it', 'Required', 'Secret', 'Default', 'Description'],
    templateData().map(({ path, item }) => {
      const service = path.includes('frontend/.env.production')
        ? 'Vercel'
        : path.includes('backend/.env.production')
          ? item.key === 'DIRECT_URL'
            ? 'GitHub production environment'
            : 'Render'
          : path === '.env.example'
            ? 'Local Compose'
            : path.includes('.test.')
              ? 'Disposable test environment'
              : path.split('/')[0] + ' local';
      return [
        '`' + item.key + '`',
        service,
        item.comment.includes('[required]') ? 'Yes' : 'No',
        item.secret ? 'Yes' : 'No',
        item.declaredDefault === undefined ? '—' : '`' + item.declaredDefault + '`',
        item.comment.slice(2).split(' [')[0],
      ];
    }),
  );
}
