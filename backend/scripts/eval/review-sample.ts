import type { Evaluation } from '../../evals/scoring/metrics.js';

export function sampleReview(results: Evaluation[], n: number, seed: number) {
  let state = seed >>> 0;
  const remaining = results.filter((item) => item.turns.length > 0);
  for (let i = remaining.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }
  const chosen = new Map<string, Evaluation>();
  const add = (item: Evaluation) => {
    if (chosen.size < n) chosen.set(item.id, item);
  };
  for (const item of remaining.filter((entry) => entry.mode !== 'normal').slice(0, 3)) add(item);
  for (const category of new Set(remaining.map((item) => item.category))) {
    if ([...chosen.values()].some((item) => item.category === category)) continue;
    const item = remaining.find((entry) => entry.category === category);
    if (item) add(item);
  }
  for (const item of remaining) add(item);
  return [...chosen.values()];
}

function rows(csv: string) {
  const lines: string[][] = [];
  let line: string[] = [];
  let field = '';
  let quoted = false;
  const input = csv.replace(/^\uFEFF/u, '').replace(/\r\n/gu, '\n');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if ((char === ',' || char === '\n') && !quoted) {
      line.push(field);
      field = '';
      if (char === '\n') {
        lines.push(line);
        line = [];
      }
    } else field += char;
  }
  if (quoted) throw new Error('Unclosed quoted CSV field.');
  if (field || line.length) lines.push([...line, field]);
  return lines;
}

export function scoreReview(csv: string, fields: readonly string[]) {
  const [header, ...lines] = rows(csv);
  if (!header) throw new Error('The review CSV is empty.');
  return fields.map((dimension) => {
    const column = header.indexOf(dimension);
    if (column < 0) throw new Error('Missing rubric column ' + dimension);
    const answers = lines.flatMap((line) => {
      const value = line[column]?.trim();
      if (!value) return [];
      if (!/^[1-5]$/u.test(value)) throw new Error('Expected scores between 1 and 5.');
      return [{ id: line[0], score: Number(value) }];
    });
    const lowest = answers.length ? Math.min(...answers.map(({ score }) => score)) : null;
    return {
      dimension,
      count: answers.length,
      mean: answers.length ? answers.reduce((n, item) => n + item.score, 0) / answers.length : null,
      lowest: answers
        .filter(({ score }) => score === lowest)
        .map(({ id }) => id)
        .join(', '),
    };
  });
}
