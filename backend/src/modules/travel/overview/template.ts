import type { OverviewFacts } from './facts.js';
export function tripOverviewTemplate(facts: OverviewFacts) {
  const weather =
    facts.temps.maxTemp === null
      ? 'Weather readings are limited.'
      : 'The warmest hours feel like ' + facts.temps.maxTemp + facts.temperature + '.';
  const rain =
    facts.rain.peakChance === null
      ? ''
      : ' Peak rain chance is ' +
        facts.rain.peakChance +
        '%' +
        (facts.rain.peakWeekday ? ' on ' + facts.rain.peakWeekday : '') +
        '.';
  const outdoor = facts.best
    ? facts.best.weekday + ' looks best for outdoor time, especially ' + facts.best.window + '.'
    : 'Keep the timing flexible and have an indoor option ready.';
  const gear = facts.packingEssentials.slice(0, 3);
  return [
    weather + rain,
    outdoor,
    gear.length
      ? 'Pack ' + gear.map((item) => item.toLowerCase()).join(', ') + '.'
      : 'Review the checklist before heading out.',
    facts.hazards.length ? 'Check official local weather warnings.' : null,
  ]
    .filter(Boolean)
    .join(' ');
}
