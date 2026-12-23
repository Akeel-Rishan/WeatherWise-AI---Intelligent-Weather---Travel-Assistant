import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { briefLines, compareFiles, generated, headings, refreshVerification } from './generate.js';
import { examplePaths, templateData } from './check-env.js';
import {
  exists,
  git,
  json,
  npm,
  packagePaths,
  read,
  root,
  table,
  tracked,
  write,
  type Package,
} from './files.js';
import { externalLinks, localLinks, markdown, verifyIndex } from './links.js';
import { licenseInventory } from './licenses.js';
import { shotBudget } from './shots.js';

const args = process.argv.slice(2);

export function erIssues(schema: string, architecture: string) {
  const models = [...schema.matchAll(/^model (\w+)\s*\{([^]*?)^\}/gmu)];
  const diagram = /```mermaid\nerDiagram\n([^]*?)```/u.exec(architecture)?.[1] ?? '';
  return models.flatMap(([, name, body]) => {
    const attributes = new RegExp('\\b' + name + '\\s*\\{([^]*?)\\}', 'u').exec(diagram)?.[1];
    if (!attributes) return ['Missing diagram model ' + name];
    const wanted = body.split('\n').flatMap((line) => {
      const field = /^\s*(\w+)[ \t]+(\w+)(?:\?|\[|\s|$)/u.exec(line);
      return field ? [field[2] + ' ' + field[1]] : [];
    });
    // Match line by line so a field’s optionality cannot be mistaken for its type.
    const actual = attributes
      .trim()
      .split('\n')
      .map((line) => line.trim().split(/\s+/u).slice(0, 2).join(' '));
    return [
      ...wanted
        .filter((field) => !actual.includes(field))
        .map((field) => name + ' missing ' + field),
      ...actual
        .filter((field) => !wanted.includes(field))
        .map((field) => name + ' has stale ' + field),
    ];
  });
}
function checkNames() {
  const readme = read('README.md');
  const actual = [...readme.matchAll(/^## (.+)$/gmu)].map((match) => match[1]);
  if (JSON.stringify(actual) !== JSON.stringify(headings))
    throw new Error('README H2 headings do not match the required outline.');
  const lineCount = readme.split('\n').length - 1;
  if (lineCount < 250 || lineCount > 400)
    throw new Error('README must be 250–400 lines. Found ' + lineCount + '.');
  const orphan = verifyIndex(read('docs/README.md'));
  if (orphan.length) throw new Error('Documentation index misses: ' + orphan.join(', '));
  const er = erIssues(read('backend/prisma/schema.prisma'), read('docs/architecture.md'));
  if (er.length) throw new Error(er.join('\n'));
  const packages = packagePaths.map((path) => json<Package>(path));
  const scriptNames = new Set(packages.flatMap((pkg) => Object.keys(pkg.scripts)));
  const commandIssues: string[] = [];
  for (const file of markdown())
    for (const fence of read(file).matchAll(
      /^```(?:bash|powershell|sh)(?: verify)?\s*\n([^]*?)^```/gmu,
    )) {
      for (const command of fence[1].matchAll(/\bnpm run ([a-z0-9:-]+)\b/gu))
        if (!scriptNames.has(command[1]))
          commandIssues.push(file + ' uses missing command ' + command[1]);
    }
  const verify = readme.match(/^```bash verify\n([^]*?)^```/mu)?.[1].trim();
  if (verify !== 'npm run setup\nnpm run dev')
    throw new Error('The rehearsal expects the README setup and dev path.');
  if (commandIssues.length) throw new Error([...new Set(commandIssues)].join('\n'));
}
async function allDocs() {
  compareFiles(await generated(), false);
  const defects = localLinks();
  if (defects.length) throw new Error(defects.join('\n'));
  checkNames();
}
function hygiene() {
  const paths = tracked();
  const defects = paths.filter((path) =>
    /(^|\/)(node_modules|coverage|\.next|dist|playwright-report|test-results|reports)(\/|$)|(?:\.tsbuildinfo|\.log|\.(?:mp4|mov|webm)|\/\.DS_Store|\/Thumbs\.db)$/iu.test(
      path,
    ),
  );
  const sizes = paths
    .filter(exists)
    .map((path) => [path, statSync(resolve(root, path)).size] as const)
    .sort((a, b) => b[1] - a[1]);
  for (const [file, size] of sizes.slice(0, 10))
    console.log(Math.ceil(size / 1024) + ' KiB · ' + file);
  for (const [file, size] of sizes) if (size > 2_000_000) defects.push(file + ' exceeds 2 MB');
  if (examplePaths.some((path) => !paths.includes(path)))
    defects.push('Track all environment example files.');
  if (defects.length) throw new Error(defects.join('\n'));
}
const aboutDocMarker = '[[FILL: Field name]]';
const aboutFixtureMarker = '[[FILL: PM Accelerator description fixture]]';
const exampleMarkers: Record<string, Record<string, string>> = {
  'docs/about-page.md': {
    [aboutDocMarker]: 'Explains how unresolved About content is displayed.',
  },
  'frontend/src/components/about/about-playground.tsx': {
    [aboutFixtureMarker]: 'Synthetic missing-content example for the development playground.',
  },
  'scripts/docs/main.ts': {
    [aboutDocMarker]: 'Exact documentation example listed by the gate.',
    [aboutFixtureMarker]: 'Exact playground example listed by the gate.',
  },
};
export function placeholders(path: string, text: string) {
  const issues = [
    ...text.matchAll(
      /<!--\s*PLACEHOLDER:([A-Z_]+)\s*-->|\[\[FILL:[^\]]+\]\]|^\s*(?:\/\/|#|<!--)\s*(?:TODO|FIXME|XXX)\b[^\n]*|\blorem ipsum\b/gimu,
    ),
  ]
    .map((match) => match[1] ?? match[0].trim())
    .filter((marker) => !exampleMarkers[path]?.[marker])
    .map((marker) => path + ' · ' + marker);
  if (
    path.endsWith('.md') &&
    path !== 'docs/testing/verification.md' &&
    /(?:<your-[\w-]+>|\bexample\.com\b)/iu.test(text)
  )
    issues.push(path + ' · Replace the example host or add a narrowly justified exemption.');
  return issues;
}
async function checkURLs() {
  function origin(name: string, value: string | undefined) {
    if (!value) throw new Error('Set ' + name + ' to the hosted HTTPS origin.');
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(name + ' is invalid.');
    }
    if (url.protocol !== 'https:' || url.origin !== value || url.hostname.endsWith('.invalid'))
      throw new Error(name + ' must be an exact hosted HTTPS origin.');
    return url.origin;
  }
  const web = origin('LIVE_WEB_URL', process.env.LIVE_WEB_URL ?? process.env.PROD_WEB_URL);
  const api = origin('LIVE_API_URL', process.env.LIVE_API_URL ?? process.env.PROD_API_URL);
  const signal = AbortSignal.timeout(120_000);
  const response = await fetch(api + '/api/health', { headers: { Origin: web }, signal });
  const apiBody = (await response.json()) as { data?: { commit?: string } };
  const version = await fetch(web + '/version.json', { signal });
  const webBody = (await version.json()) as { commit?: string };
  if (
    !response.ok ||
    !version.ok ||
    response.headers.get('access-control-allow-origin') !== web ||
    !/^[0-9a-f]{40}$/u.test(apiBody.data?.commit ?? '') ||
    apiBody.data?.commit !== webBody.commit
  )
    throw new Error('Hosted health, CORS or exact commit agreement failed.');
  const about = await fetch(web + '/about', { signal });
  if (!about.ok || /\[\[FILL:/u.test(await about.text()))
    throw new Error('Hosted About content is incomplete.');
  const raw = process.env.VIDEO_URL;
  if (!raw || !raw.startsWith('https://'))
    throw new Error('Set VIDEO_URL to the shareable recording.');
  let video = await fetch(raw, { method: 'HEAD', signal });
  if (!video.ok) {
    video = await fetch(raw, { signal });
    await video.body?.cancel();
  }
  if (!video.ok)
    throw new Error('Recording link is not reachable. Verify the public sharing setting.');
}
async function submission() {
  const rows: string[][] = [];
  async function run(label: string, check: () => unknown | Promise<unknown>) {
    try {
      await check();
      rows.push([label, 'PASS', '']);
    } catch (error) {
      rows.push([
        label,
        'FAIL',
        error instanceof Error ? error.message.replace(/\n/gu, ' · ') : String(error),
      ]);
    }
  }
  await run('Documentation, links, contracts and env', allDocs);
  await run('Repository hygiene', hygiene);
  await run('Tracked secret scan', () => npm(['run', 'check:secrets']));
  await run('Package metadata, license and changelog', () => {
    const packages = packagePaths.map((path) => json<Package>(path));
    if (
      packages.some(
        (p) =>
          p.version !== packages[0].version ||
          p.license !== 'MIT' ||
          !p.repository?.url ||
          !p.homepage ||
          !p.bugs?.url,
      )
    )
      throw new Error('Complete release metadata consistently in all packages.');
    if (!exists('LICENSE') || !read('CHANGELOG.md').includes('## v' + packages[0].version))
      throw new Error('Add the matching changelog version and LICENSE.');
  });
  await run('Dependency license policy', () => {
    const issues = licenseInventory().flags;
    if (issues.length)
      throw new Error(
        issues.length + ' lockfile entries need policy review. See docs/third-party-notices.md.',
      );
  });
  await run('Submission placeholders', () => {
    const issues = [
      'README.md',
      'SECURITY.md',
      ...markdown().filter((path) => path.startsWith('docs/')),
      // Fixture tests include intentional marker examples.
      ...tracked().filter(
        (path) =>
          /^(?:backend\/src|frontend\/src|scripts)\//u.test(path) &&
          /\.(?:tsx?|mjs)$/u.test(path) &&
          !/\.test\./u.test(path),
      ),
    ].flatMap((path) => placeholders(path, read(path)));
    if (issues.length) throw new Error(issues.join('\n'));
  });
  await run('Official assessment brief', () => {
    if (!briefLines(read('docs/submission/assessment-brief.md')).length)
      throw new Error(
        'Paste the official brief into docs/submission/assessment-brief.md, then generate the evidence mapping.',
      );
  });
  await run('Demo script and media', () => {
    shotBudget();
    const captions = json<Record<string, { alt: string; caption: string }>>(
      'docs/media/captions.json',
    );
    for (const [image, meta] of Object.entries(captions))
      if (
        !exists('docs/media/' + image) ||
        statSync(resolve(root, 'docs/media', image)).size >= 300_000 ||
        !meta.alt ||
        !meta.caption
      )
        throw new Error(
          'Capture or repair docs/media/' + image + ' (under 300 KB with alt text and caption).',
        );
  });
  if (args.includes('--strict'))
    await run('Clean main branch', () => {
      if (git('branch', '--show-current').trim() !== 'main' || git('status', '--porcelain').trim())
        throw new Error('Run strict checks on a clean main branch.');
    });
  if (args.includes('--run-tests'))
    await run('Root verification', () =>
      npm(['run', 'verify'], root, {
        ...process.env,
        NODE_ENV: 'development',
        NEXT_PUBLIC_API_URL: process.env.LIVE_API_URL ?? 'https://api.example.invalid',
      }),
    );
  if (args.includes('--urls') && !args.includes('--offline'))
    await run('Hosted URLs and video', checkURLs);
  const fails = rows.filter((row) => row[1] === 'FAIL').length;
  const body =
    table(['Check', 'Status', 'Action'], rows) +
    '\n\n' +
    (rows.length - fails) +
    ' passed · ' +
    fails +
    ' failed.\n';
  console.log(body);
  write('docs/submission/gate-report.md', '# Submission gate report\n\n' + body);
  if (fails) process.exitCode = 1;
}
async function main() {
  switch (args[0]) {
    case 'generate':
      if (args.includes('--refresh-verification')) refreshVerification();
      compareFiles(await generated(), true);
      break;
    case 'api':
      compareFiles(await generated('api'), true);
      break;
    case 'licenses': {
      const inventory = licenseInventory();
      if (!args.includes('--check')) compareFiles(await generated('licenses'), true);
      console.log(
        inventory.flags
          .map((row) => row.workspace + ' ' + row.path + ' · ' + row.license + ' · ' + row.optional)
          .join('\n'),
      );
      console.log(inventory.flags.length + ' license entries require review.');
      if (inventory.flags.length && !args.includes('--report')) process.exitCode = 1;
      break;
    }
    case 'env':
      console.log('Verified ' + templateData().length + ' environment settings.');
      break;
    case 'links': {
      const issues = localLinks();
      if (args.includes('--external')) issues.push(...(await externalLinks()));
      if (issues.length) throw new Error(issues.join('\n'));
      console.log('Documentation links passed.');
      break;
    }
    case 'check':
      await allDocs();
      console.log('Generated sections, env, commands, ER diagram, and links passed.');
      break;
    case 'srt':
      compareFiles(await generated('srt'), true);
      break;
    case 'demo-check':
      console.log(shotBudget());
      break;
    case 'submission':
      await submission();
      break;
    case 'release-notes':
      console.log(
        read('CHANGELOG.md').split('\n## v1.0.0\n')[1]?.split('\n## ')[0]?.trim() ??
          'Version section missing.',
      );
      break;
    case 'release-zip': {
      const archive = 'weatherwise-ai-v' + json<Package>('package.json').version + '.zip';
      git('archive', '--format=zip', '--output=' + archive, 'HEAD');
      console.log(archive + ' · ' + statSync(resolve(root, archive)).size + ' bytes');
      break;
    }
    default:
      throw new Error('Unknown docs command.');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
