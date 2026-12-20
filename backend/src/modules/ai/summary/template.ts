import type { SummaryFacts } from './facts.js';

const framing = {
  morning: 'For the day ahead',
  afternoon: 'For the rest of today',
  evening: 'For this evening',
  night: 'For tonight and early morning',
} as const;

export function buildTemplateSummary(facts: SummaryFacts) {
  const { context, now, today, window, tomorrow, units, hazards } = facts;
  const temp = (value: number) => value + units.temperature;
  const start = now.condition?.toLowerCase() ?? 'conditions are changing';
  const low =
    context.period === 'night' || context.period === 'evening'
      ? (window.minTemp ?? today.low)
      : today.low;
  const high =
    context.period === 'night' || context.period === 'evening'
      ? window.maxTemp
      : (today.high ?? window.maxTemp);
  const range = [
    high === null ? null : 'a high of ' + temp(high),
    low === null ? null : 'a low of ' + temp(low),
  ]
    .filter(Boolean)
    .join(' and ');
  const first =
    start.charAt(0).toUpperCase() +
    start.slice(1) +
    (now.temperature === null ? '' : ' at ' + temp(now.temperature)) +
    '.';
  const second =
    framing[context.period] +
    (range ? ', expect ' + range : ', temperatures are unavailable') +
    '.';
  const hazard = [
    hazards.thunderstorm && 'thunderstorms',
    hazards.heavyRain && 'heavy rain',
    hazards.strongGusts && 'strong gusts',
  ]
    .filter(Boolean)
    .join(', ');
  const rain = window.peakRain;
  const note = hazard
    ? 'Watch for ' + hazard
    : rain?.chance != null && rain.chance >= 20
      ? 'Rain chance peaks at ' + rain.chance + '%' + (rain.at ? ' around ' + rain.at : '')
      : (context.period === 'evening' || context.period === 'night') && tomorrow?.high != null
        ? 'Tomorrow could reach ' + temp(tomorrow.high)
        : null;
  const final = note
    ? note +
      ', so check the latest conditions before heading out and allow time to adjust your outdoor plans.'
    : 'If your plans take you outdoors, check for updated conditions before leaving and leave yourself time to adjust your schedule.';
  return [first, second, final].join(' ');
}
