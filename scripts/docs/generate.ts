import { basename } from 'node:path';
import { DEVELOPER, PM_ACCELERATOR, TECH_STACK } from '../../frontend/src/content/about.js';
import { ERROR_STATUS } from '../../backend/src/config/constants.js';
import { apiArtifacts } from './api.js';
import { backendDefaults, envMatrix } from './check-env.js';
import { buildCaptions } from './shots.js';
import { licenseInventory } from './licenses.js';
import {
  exists,
  git,
  json,
  packagePaths,
  pretty,
  read,
  replaceMarker,
  table,
  walk,
  write,
  type Package,
} from './files.js';

export const headings = [
  'Features',
  'How it works',
  'Tech stack',
  'Quick start',
  'Configuration',
  'Scripts',
  'Project structure',
  'API',
  'Testing',
  'Deployment',
  'Privacy, security and limitations',
  'Roadmap',
  'Developer',
  'Acknowledgements',
  'License',
];

const manifest = (path: string) => json<Package>(path);
const names: Record<string, string> = {
  README: 'Index',
  'ai-grounding': 'AI grounding',
  'api-ai': 'AI API',
  'about-page': 'About page',
};
const display = (path: string) => {
  const id = basename(path, '.md');
  return names[id] ?? id.replace(/^[a-z]/u, (char) => char.toUpperCase()).replace(/-/gu, ' ');
};

export function indexBlock() {
  const groups: Record<string, string[]> = {
    'Start here': [],
    Architecture: [],
    API: [],
    AI: [],
    Features: [],
    'Testing and quality': [],
    'Deployment and operations': [],
    Submission: [],
    Decisions: [],
  };
  for (const path of walk('docs').filter(
    (path) =>
      path.endsWith('.md') && !['docs/README.md', 'docs/submission/gate-report.md'].includes(path),
  )) {
    const key = path.startsWith('docs/adr/')
      ? 'Decisions'
      : /^docs\/(api[-/])/u.test(path)
        ? 'API'
        : /^docs\/(ai[-/]|evals\/)/u.test(path)
          ? 'AI'
          : /^docs\/(deployment\/|ci\.md)/u.test(path)
            ? 'Deployment and operations'
            : /^docs\/(submission\/|demo\/|media\/)/u.test(path)
              ? 'Submission'
              : /^docs\/(testing\/|a11y\/|accessibility|responsive)/u.test(path)
                ? 'Testing and quality'
                : /^docs\/(architecture|backend-conventions|motion|third-party-notices)/u.test(path)
                  ? 'Architecture'
                  : /^docs\/(.*(?:feature|planner|scoring|comparison|management|map))/u.test(path)
                    ? 'Features'
                    : 'Start here';
    groups[key].push('- [' + display(path) + '](' + path.slice(5) + ')');
  }
  for (const path of walk('docs').filter(
    (path) => !path.endsWith('.md') && !path.startsWith('docs/media/'),
  )) {
    const group = path.startsWith('docs/api/')
      ? 'API'
      : path.startsWith('docs/demo/') || path.startsWith('docs/submission/')
        ? 'Submission'
        : path.startsWith('docs/evals/')
          ? 'AI'
          : 'Testing and quality';
    groups[group].push('- [`' + basename(path) + '`](' + path.slice(5) + ')');
  }
  return Object.entries(groups)
    .map(([group, links]) => '## ' + group + '\n\n' + links.join('\n'))
    .join('\n\n');
}
function scripts() {
  const desc = json<Record<string, string>>('docs/scripts-descriptions.json');
  return table(
    ['Script', 'Workspace', 'Description'],
    packagePaths.flatMap((path) =>
      Object.keys(manifest(path).scripts)
        .sort()
        .map((name) => {
          if (!desc[name]) throw new Error('Add a script description for ' + path + ' · ' + name);
          return ['`' + name + '`', path.includes('/') ? path.split('/')[0] : 'root', desc[name]];
        }),
    ),
  );
}
function techStack() {
  const dependencies = {
    frontend: manifest('frontend/package.json'),
    backend: manifest('backend/package.json'),
  };
  return table(
    ['Area', 'Technology', 'Purpose'],
    TECH_STACK.flatMap((group) =>
      group.items.map((item) => {
        if (
          'pkg' in item &&
          !(
            item.pkg in
            {
              ...dependencies[item.scope].dependencies,
              ...dependencies[item.scope].devDependencies,
            }
          )
        )
          throw new Error('About references a missing package: ' + item.pkg);
        return [group.title, '[' + item.name + '](' + item.url + ')', item.purpose];
      }),
    ),
  );
}
type Captions = Record<string, { alt: string; caption: string }>;
function screenshots() {
  if (!exists('docs/media/captions.json'))
    return 'Screenshots will appear after a successful media capture.';
  const captures = json<Captions>('docs/media/captions.json');
  const presentation = [
    ['dashboard-light.jpg', 'dashboard-dark.jpg'],
    ['assistant.jpg', 'history-explorer.jpg'],
    ['map.jpg', 'dashboard-mobile.jpg'],
  ];
  return [
    (read('docs/media/README.md').match(/^Current captures.*$/mu)?.[0] ?? 'Review the capture source.') +
      ' [Capture provenance](docs/media/README.md).',
    '',
    ...presentation.flatMap((pair) => [
      '| ' +
        pair
          .map((image) =>
            exists('docs/media/' + image)
              ? '![' + captures[image].alt + '](docs/media/' + image + ')'
              : 'Capture pending',
          )
          .join(' | ') +
        ' |',
      '| --- | --- |',
      '| ' + pair.map((image) => captures[image].caption).join(' | ') + ' |',
      '',
    ]),
  ].join('\n');
}

function results(fromDocs = '') {
  const evidence = [
    [
      'Backend coverage',
      'testing/final-coverage.md',
      /^\| Global +\|([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|/mu,
    ],
    [
      'P0 browser traceability',
      'testing/e2e-traceability.md',
      /cover (\d+ of \d+ P0 requirements)/u,
    ],
    [
      'Deterministic AI consistency',
      'evals/summary.md',
      /^\| factualConsistency\s+\|\s*([\d.]+)\s*\|/mu,
    ],
    [
      'Live-model consistency on synthetic weather',
      'evals/summary-live.md',
      /^\| factualConsistency\s+\|\s*([\d.]+)\s*\|/mu,
    ],
  ] as const;
  return table(
    ['Evidence', 'Observed result', 'Report'],
    evidence.map(([label, file, pattern]) => {
      if (!exists('docs/' + file)) return [label, 'Not measured', '—'];
      const source = read('docs/' + file),
        match = source.match(pattern);
      const date = source.match(/^- date (\S+)/mu)?.[1].slice(0, 10);
      const final = match?.slice(1).map((value) => value.trim().split('→').at(-1)?.trim());
      const observation = match
        ? label === 'Backend coverage'
          ? final
              ?.map((v, i) => v + '% ' + ['statements', 'lines', 'functions', 'branches'][i])
              .join(', ')
          : label.includes('consistency')
            ? (Number(final?.[0]) * 100).toFixed(2) + '%' + (date ? ' on ' + date : '')
            : final?.[0]
        : 'See report';
      return [label, observation, '[Evidence](' + fromDocs + 'docs/' + file + ')'];
    }),
  );
}
function structure() {
  const levels: Record<string, string> = {
    '.github/workflows': 'CI, deployment, and synthetic checks',
    'backend/src/modules': 'Weather, planning, AI, and history services',
    'backend/src/docs': 'OpenAPI registry',
    'backend/prisma/migrations': 'Committed schema changes',
    'backend/test/fakes': 'Deterministic test providers',
    'frontend/src/app': 'Next.js routes',
    'frontend/src/components': 'User interface',
    'frontend/e2e/specs': 'Browser journeys',
    'frontend/e2e/live': 'Hosted browser smoke',
    'docs/api': 'Static contracts and examples',
    'docs/demo': 'Recording and captions',
    'docs/submission': 'Reviewer evidence',
    'scripts/docs': 'Documentation and release checks',
  };
  for (const key of Object.keys(levels))
    if (!exists(key)) throw new Error('Documented directory is missing: ' + key);
  return (
    '```text\n' +
    Object.entries(levels)
      .map(([path, note]) => path.padEnd(25) + ' ' + note)
      .join('\n') +
    '\n```'
  );
}
const escape = (text: string) => text.replace(/([.*+?^${}()|[\]\\])/gu, '\\$1');
function metrics() {
  const source = (file: string, pattern: RegExp) =>
    exists('docs/' + file)
      ? read('docs/' + file)
          .match(pattern)?.[1]
          ?.trim()
      : undefined;
  const liveLatency = source('evals/summary-live.md', /^\| p95Ms\s+\|\s*([\d.]+)/mu);
  const detLatency = source('evals/summary.md', /^\| p95Ms\s+\|\s*([\d.]+)/mu);
  return table(
    ['Success measure', 'Measured value', 'Method and limit'],
    [
      [
        'Weather retrieval success',
        'Not measured on hosted deployments',
        '[Local fixture smoke](../deployment/verification.md) does not estimate hosted success.',
      ],
      [
        'Dashboard load',
        'See cited local warm measurement',
        '[Production-build fixture timings](../deployment/verification.md) use one local connection.',
      ],
      [
        'Assistant response time',
        'Live p95 ' +
          (liveLatency ? liveLatency + ' ms' : 'not measured') +
          ', deterministic p95 ' +
          (detLatency ? detLatency + ' ms' : 'not measured'),
        '[Live](../evals/summary-live.md) and [deterministic](../evals/summary.md) runs use synthetic weather.',
      ],
      [
        'CRUD and export',
        'See generated test evidence',
        '[Browser traceability](../testing/e2e-traceability.md) and [local integration evidence](../deployment/verification.md).',
      ],
      [
        'Export accuracy',
        'See CSV parity assertions',
        '[Export API and verifier](../api-export.md). Fixture agreement does not measure provider accuracy.',
      ],
      [
        'Invalid input',
        'See contract evidence',
        '[Test strategy](../testing/strategy.md) and [error index](../api/errors.md).',
      ],
      [
        'Factual consistency',
        'See evaluation reports and intervals',
        '[Live-model result](../evals/summary-live.md) and [scripted result](../evals/summary.md).',
      ],
      [
        'Responsive coverage',
        'See audit and traces',
        '[Responsive design](../responsive.md) and [accessibility report](../a11y/final-report.md).',
      ],
      ['Assessment coverage', 'Pending official brief', '[Assessment brief](assessment-brief.md).'],
      [
        'Critical unresolved bugs',
        'Not measured',
        '[Known limitations](known-limitations.md). No verified issue tracker count.',
      ],
    ],
  );
}
export function briefLines(source: string) {
  return source
    .replace(/<!-- generated:verified:start -->[^]*?<!-- generated:verified:end -->/gu, '')
    .replace(/<!--[^]*?-->/gu, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}
function requirements() {
  const brief = briefLines(read('docs/submission/assessment-brief.md'));
  const evidence = json<Record<string, string>>('docs/submission/evidence-map.json');
  return brief.length
    ? table(
        ['Requirement', 'Evidence'],
        brief.map((line) => [line.replace(/^(?:[-*]|\d+\.)\s+/u, ''), evidence[line] ?? 'Pending']),
      )
    : 'Paste the official requirements into [the assessment brief](assessment-brief.md) to generate this mapping.';
}
export async function generated(mode: 'all' | 'api' | 'licenses' | 'srt' = 'all') {
  const outputs = new Map<string, string>();
  const section = (file: string, id: string, body: string) => {
    outputs.set(file, replaceMarker(outputs.get(file) ?? read(file), id, body));
  };
  if (mode === 'all' || mode === 'api') {
    const api = await apiArtifacts();
    outputs.set('docs/api/openapi.json', api.openapi);
    outputs.set('docs/api/requests.http', api.http);
    outputs.set('docs/api/postman_collection.json', api.postman);
    section('docs/api/index.md', 'operations', api.operations);
    section(
      'docs/api/errors.md',
      'errors',
      table(
        ['Status', 'Code'],
        Object.entries(ERROR_STATUS)
          .sort((a, b) => a[1] - b[1])
          .map(([code, status]) => [status, '`' + code + '`']),
      ),
    );
  }
  if (mode === 'all' || mode === 'licenses')
    section('docs/third-party-notices.md', 'licenses', licenseInventory().markdown);
  if (mode === 'all' || mode === 'srt')
    for (const [path, data] of buildCaptions()) outputs.set(path, data);
  if (mode !== 'all') return outputs;
  section('README.md', 'scripts', scripts());
  section('README.md', 'structure', structure());
  section('README.md', 'results', results());
  section('README.md', 'tech-stack', techStack());
  section('README.md', 'screenshots', screenshots());
  section(
    'README.md',
    'developer',
    DEVELOPER.fullName +
      ' · ' +
      DEVELOPER.university +
      ' · ' +
      DEVELOPER.programme +
      '\n\n[GitHub profile](' +
      DEVELOPER.github.url +
      ')',
  );
  section(
    'README.md',
    'attributions',
    PM_ACCELERATOR.description +
      '\n\n[' +
      PM_ACCELERATOR.attributionText +
      '](' +
      PM_ACCELERATOR.linkedinUrl +
      ')',
  );
  section('docs/deployment/environment.md', 'env-matrix', envMatrix());
  const local = backendDefaults(),
    prod = backendDefaults(true);
  section(
    'docs/architecture.md',
    'limits',
    table(
      ['Control', 'Local default', 'Production default'],
      Object.entries(local)
        .filter(([k]) => /CACHE|RATE_LIMIT|STALE|^AI_(?:GLOBAL_)?DAILY/u.test(k))
        .map(([k, v]) => ['`' + k + '`', v.value, prod[k].value]),
    ),
  );
  section('docs/README.md', 'index', indexBlock());
  section('docs/submission/checklist.md', 'metrics', metrics());
  section('docs/submission/checklist.md', 'requirements', requirements());
  section(
    'docs/submission/checklist.md',
    'stories',
    table(
      ['Story', 'Evidence'],
      Array.from({ length: 15 }, (_, i) => {
        const id = 'US-' + String(i + 1).padStart(2, '0');
        return [
          '`' + id + '`',
          new RegExp(escape(id), 'u').test(read('docs/testing/e2e-traceability.md'))
            ? '[Browser declarations](../testing/e2e-traceability.md)'
            : 'No declaration in traceability report',
        ];
      }),
    ),
  );
  const stamp = json<{ commit: string; date: string }>('docs/.verified.json');
  for (const file of walk('docs').filter(
    (path) =>
      path.endsWith('.md') &&
      !['docs/submission/gate-report.md', 'docs/media/README.md'].includes(path),
  )) {
    const old = outputs.get(file) ?? read(file);
    if (!old.includes('<!-- generated:verified:start -->')) {
      const [title, ...rest] = old.split('\n');
      if (!title.startsWith('# ')) throw new Error(file + ' must start with an H1.');
      outputs.set(
        file,
        title +
          '\n\n<!-- generated:verified:start -->\n<!-- generated:verified:end -->\n\n' +
          rest.join('\n').trimStart(),
      );
    }
    section(
      file,
      'verified',
      'Purpose — ' +
        (file === 'docs/README.md'
          ? 'Navigate project documentation.'
          : display(file) + ' reference and evidence.') +
        '\n\nLast verified against: `' +
        stamp.commit +
        '` on ' +
        stamp.date +
        '.',
    );
  }
  return outputs;
}
export function compareFiles(outputs: Map<string, string>, update: boolean) {
  const stale: string[] = [];
  for (const [file, text] of outputs) {
    if (exists(file) && read(file) === text) continue;
    if (update) write(file, text);
    else {
      stale.push(file);
      const before = exists(file) ? read(file).split('\n') : [];
      const after = text.split('\n');
      const line = Math.max(
        0,
        after.findIndex((value, i) => value !== before[i]),
      );
      console.error(
        '--- a/' +
          file +
          '\n+++ b/' +
          file +
          '\n@@ -' +
          (line + 1) +
          ',1 +' +
          (line + 1) +
          ',1 @@\n-' +
          (before[line] ?? '') +
          '\n+' +
          (after[line] ?? ''),
      );
    }
  }
  if (stale.length) throw new Error('Regenerate stale documentation with npm run docs:generate.');
}
export function refreshVerification() {
  write(
    'docs/.verified.json',
    pretty({
      commit: git('rev-parse', '--short', 'HEAD').trim(),
      date: new Date().toISOString().slice(0, 10),
    }),
  );
}
