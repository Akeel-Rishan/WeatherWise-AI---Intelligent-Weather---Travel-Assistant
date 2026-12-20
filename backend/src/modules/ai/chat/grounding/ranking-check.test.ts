import { expect, it } from 'vitest';
import { rankingViolations } from './ranking-check.js';
import type { ToolExecution } from '../data.js';

function compare(strength: 'clear' | 'slight' | 'tie'): ToolExecution {
  const tagged = (text: string) => ({ text, untrusted: true });
  return {
    name: 'compareDestinations',
    args: {},
    durationMs: 1,
    result: {
      ok: true,
      meta: { sources: [] },
      data: {
        activity: { id: 'sightseeing', label: 'Sightseeing' },
        winner: { name: tagged('Ella'), strength },
        destinations: [
          { name: tagged('Ella'), rank: 1 },
          { name: tagged('Kandy'), rank: 2 },
          { name: tagged('Nuwara Eliya'), rank: 3 },
        ],
      },
    },
  };
}
it.each([
  ['Ella is the best choice.', false],
  ['Kandy is the best choice.', true],
  ['Kandy is best for sightseeing.', true],
  ['Kandy is best for shopping.', false],
  ['I recommend Kandy.', true],
  ['I recommend Ella.', false],
  ['Go with Nuwara Eliya.', true],
  ['Nuwara Eliya wins.', true],
  ['Ella wins.', false],
  ['Kandy is ideal.', true],
  ['Kandy is ideal for shopping.', false],
  ['Kandy has a lower rain chance.', false],
  ['Kandy is the most suitable destination.', true],
  ['Kandy is the top choice.', true],
  ['Kandy is a better choice.', true],
  ['Ella and Kandy are the best places.', false],
  ['The winner is ELLA.', false],
  ['The winner is KANDY.', true],
  ['Heavy rain is possible.', false],
  ['Colombo is best.', false],
  ['Novella is my top choice.', false],
  ['Kandy is 70/100. Ella is best.', false],
  ['Ella scores 88/100. Kandy is best.', true],
])('classifies the ranking recommendation %s', (text, flag) =>
  expect(rankingViolations(text, [compare('clear')]).length > 0).toBe(flag),
);
it('accepts either of the two leaders for a tie, and skips unrelated tools', () => {
  expect(rankingViolations('Kandy is a top choice.', [compare('tie')])).toEqual([]);
  expect(rankingViolations('Nuwara Eliya wins.', [compare('tie')])).toEqual(['Nuwara Eliya wins.']);
  expect(rankingViolations('Kandy wins.', [])).toEqual([]);
  expect(
    rankingViolations('Ella and Kandy are too close to call. Kandy has a slight edge.', [
      compare('tie'),
    ]),
  ).toEqual(['Kandy has a slight edge.']);
  expect(rankingViolations('Ella is the clear winner.', [compare('slight')])).toEqual([
    'Ella is the clear winner.',
  ]);
});
