import { guidelines } from '../chat/grounding/guidelines.js';
import { adviceCopy } from '../chat/fallback/advice.js';
import type { SummaryFacts } from './facts.js';

export type TipKind = 'safety' | 'umbrella' | 'sun' | 'heat' | 'layers' | 'wind' | 'timing';
export type SummaryTip = { id: string; kind: TipKind; text: string };

export function buildTips(facts: SummaryFacts): SummaryTip[] {
  const { hazards, window, today, now } = facts;
  const tips: SummaryTip[] = [];
  const add = (kind: TipKind, text: string) => tips.push({ id: kind, kind, text });
  const chance = window.peakRain?.chance ?? today.rainChanceMax;
  const wet =
    (chance ?? 0) >= guidelines.rainChance ||
    (window.totalRainMm ?? today.rainTotalMm ?? 0) >= guidelines.rainMm;
  if (hazards.thunderstorm || hazards.heavyRain || hazards.strongGusts)
    add('safety', 'Check official local weather warnings.');
  if (wet)
    add(
      'umbrella',
      'Carry an umbrella.' +
        ((chance ?? 0) >= guidelines.indoorChance ? ' Consider indoor alternatives.' : ''),
    );
  const dry = window.driestWindow;
  if (wet && dry?.from && dry.to) add('timing', 'Driest window: ' + dry.from + '–' + dry.to + '.');
  if (hazards.highUv) add('sun', adviceCopy.sun);
  if (hazards.heat) add('heat', adviceCopy.heat);
  if (hazards.cold) add('layers', adviceCopy.layers);
  if (hazards.strongGusts || (now.windSpeed ?? 0) >= guidelines.gust)
    add('wind', 'Secure loose items outdoors.');
  return tips.slice(0, 3);
}
