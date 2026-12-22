import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { sampleReview, scoreReview } from './review-sample.js';
import type { Evaluation } from '../../evals/scoring/metrics.js';

const { values } = parseArgs({
  options: {
    report: { type: 'string' },
    n: { type: 'string', default: '20' },
    seed: { type: 'string', default: '1' },
    'allow-mock': { type: 'boolean' },
    summarize: { type: 'boolean' },
    csv: { type: 'string' },
  },
});
const fields = ['Helpfulness', 'Accuracy', 'Clarity', 'Appropriate caution', 'Tone'] as const;
if (values.summarize) {
  if (!values.csv) throw new Error('Provide --csv <completed review CSV>.');
  console.table(scoreReview(await readFile(values.csv, 'utf8'), fields));
} else {
  if (!values.report) throw new Error('Provide --report <evaluation directory>.');
  const root = values.report;
  const { profile } = z
    .object({ profile: z.enum(['live', 'mock']) })
    .parse(JSON.parse(await readFile(resolve(root, 'summary.json'), 'utf8')));
  if (profile === 'mock' && !values['allow-mock'])
    throw new Error('Use a live report or opt into a deterministic example with --allow-mock.');
  const results = (await readFile(resolve(root, 'results.jsonl'), 'utf8'))
    .trim()
    .split(/\r?\n/u)
    .map((line) => JSON.parse(line) as Evaluation);
  const n = z.coerce.number().int().min(1).max(100).parse(values.n);
  const seed = z.coerce.number().int().parse(values.seed);
  const sample = sampleReview(results, n, seed);
  const lines = [
    '# AI answer review',
    '',
    profile === 'mock'
      ? 'Deterministic example. Use live answers to assess model quality.'
      : 'Live-model answers in the synthetic WeatherWise world.',
    '',
    'Use 1 for weak performance and 5 for strong performance. Record the evidence for low scores.',
    '',
  ];
  for (const item of sample) {
    lines.push(
      '## ' + item.id + ' · ' + item.category,
      '',
      item.question,
      '',
      ...item.turns.flatMap((turn) => [
        turn.text,
        '',
        'Cards ' +
          (turn.cards.join(', ') || 'none') +
          '. Tools ' +
          (turn.tools.join(', ') || 'none') +
          '.',
        '',
      ]),
      '| Dimension | Score (1–5) | Issues |',
      '| --- | --- | --- |',
      ...fields.map((field) => '| ' + field + ' | | |'),
      '',
    );
  }
  const csv = [
    'id,category,' + fields.join(',') + ',Issues',
    ...sample.map(({ id, category }) => [id, category, '', '', '', '', '', ''].join(',')),
  ];
  await Promise.all([
    writeFile(resolve(root, 'review.md'), lines.join('\n')),
    writeFile(resolve(root, 'review-results.template.csv'), csv.join('\r\n') + '\r\n'),
  ]);
  console.log('Review sheet contains ' + sample.length + ' answers.');
}
