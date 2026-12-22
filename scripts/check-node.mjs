import { readFileSync } from 'node:fs';
const major = readFileSync('.nvmrc', 'utf8').trim();
for (const file of ['package.json', 'frontend/package.json', 'backend/package.json']) {
  const range = JSON.parse(readFileSync(file, 'utf8')).engines.node;
  if (range !== major + '.x') throw new Error(file + ' engines.node disagrees with .nvmrc');
}
const render = readFileSync('render.yaml', 'utf8').match(
  /key: NODE_VERSION\s+value: (\d+)\.\d+\.\d+/u,
);
if (render?.[1] !== major) throw new Error('Render NODE_VERSION disagrees with .nvmrc.');
console.log('Node ' + major + ' is consistent across local tooling and production configuration.');
