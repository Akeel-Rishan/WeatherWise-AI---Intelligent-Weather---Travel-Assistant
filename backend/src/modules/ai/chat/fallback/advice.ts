import { guidelines as g, threshold } from '../grounding/guidelines.js';

type WeatherAdvice = {
  rainChanceMax?: number | null;
  rainTotalMm?: number | null;
  high?: number | null;
  feelsLikeHigh?: number | null;
  low?: number | null;
  uvMax?: number | null;
  gustMax?: number | null;
  unit: 'celsius' | 'fahrenheit';
};
export function buildAdvice(input: WeatherAdvice) {
  const advice: string[] = [];
  if ((input.rainChanceMax ?? 0) >= g.rainChance || (input.rainTotalMm ?? 0) >= g.rainMm)
    advice.push('Carry an umbrella or rain jacket.');
  if ((input.rainChanceMax ?? 0) >= g.indoorChance) advice.push('Consider an indoor alternative.');
  if (
    (input.high ?? -Infinity) >= threshold(g.highC, input.unit) ||
    (input.feelsLikeHigh ?? -Infinity) >= threshold(g.feelsC, input.unit)
  )
    advice.push('Plan outdoor activity early or late in the day and drink water.');
  if ((input.uvMax ?? 0) >= g.uv) advice.push('Use sun protection.');
  if ((input.low ?? Infinity) <= threshold(g.lowC, input.unit)) advice.push('Pack a light layer.');
  if ((input.gustMax ?? 0) >= g.gust)
    advice.unshift(
      'Be careful outdoors and check official local weather warnings for strong gusts.',
    );
  return advice.slice(0, 3);
}
