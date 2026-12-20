import type { Comparison, Destination } from '../compare.types.js';

export function rankDestinations(input: Destination[]) {
  const ranked = input
    .filter(
      (d): d is Destination & { tripScore: number } => d.status === 'ok' && d.tripScore !== null,
    )
    .sort(
      (a, b) =>
        b.tripScore - a.tripScore ||
        (a.metrics.rainChance.peak ?? Infinity) - (b.metrics.rainChance.peak ?? Infinity) ||
        (b.worstDay?.score ?? -1) - (a.worstDay?.score ?? -1) ||
        b.coverage.daysScored / b.coverage.daysRequested -
          a.coverage.daysScored / a.coverage.daysRequested ||
        a.index - b.index,
    );
  const ranks = new Map(ranked.map(({ index }, i) => [index, i + 1]));
  return input
    .map((d) => ({ ...d, rank: ranks.get(d.index) ?? null }))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.index - b.index);
}

export function comparisonStrength(
  margin: number,
  tieMargin: number,
  clearMargin: number,
): NonNullable<Comparison['winner']>['strength'] {
  return margin < tieMargin ? 'tie' : margin < clearMargin ? 'slight' : 'clear';
}
