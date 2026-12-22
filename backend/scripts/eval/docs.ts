import { mkdir, writeFile } from 'node:fs/promises';
import { format } from 'prettier';
import { DATASET_VERSION, readDataset } from '../../evals/schema.js';

const corpus = await readDataset();
const target = new URL('../../../docs/evals/questions.md', import.meta.url);
const safe = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const lines = [
  '# AI evaluation questions',
  '',
  'Dataset ' +
    DATASET_VERSION +
    ' contains ' +
    corpus.length +
    ' cases. Questions run against deterministic weather and geocoding.',
  '',
];
for (const category of [...new Set(corpus.map(({ category }) => category))].sort()) {
  lines.push('## ' + category, '', '| ID | Question | Expected behavior |', '| --- | --- | --- |');
  for (const item of corpus.filter((candidate) => candidate.category === category)) {
    lines.push(
      '| ' +
        item.id +
        ' | ' +
        safe(item.turns.map(({ user }) => user).join(' / ')) +
        ' | ' +
        safe(item.notes) +
        ' |',
    );
  }
  lines.push('');
}
await mkdir(new URL('./', target), { recursive: true });
await writeFile(target, await format(lines.join('\n'), { parser: 'markdown' }));
console.log('Documented ' + corpus.length + ' evaluation cases.');
