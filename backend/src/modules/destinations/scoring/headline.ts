import type { Comparison, ComparisonRange, Destination } from '../compare.types.js';

export const warningReminder = 'Check official local weather warnings before leaving.';
export function comparisonHeadline(
  leader: Destination,
  runner: Destination,
  strength: NonNullable<Comparison['winner']>['strength'],
  activity: string,
  range: ComparisonRange,
  destinations: Destination[],
) {
  const context = ' for ' + activity.toLowerCase() + ' ' + range.label;
  const scores = ' (' + leader.tripScore + ' vs ' + runner.tripScore + '/100).';
  const headline =
    strength === 'tie'
      ? leader.name + ' and ' + runner.name + ' are too close to call' + context + scores
      : strength === 'slight'
        ? leader.name + ' has a slight edge' + context + scores
        : leader.name +
          ' is the best choice' +
          context +
          ' (' +
          leader.tripScore +
          '/100). ' +
          runner.name +
          ' scores ' +
          runner.tripScore +
          '/100.';
  return [
    headline,
    ...destinations
      .filter((d) => d.status === 'unavailable')
      .map((d) => d.name + ' is unavailable.'),
    ...(destinations.some((d) => d.officialWarningsReminder) ? [warningReminder] : []),
  ].join(' ');
}
