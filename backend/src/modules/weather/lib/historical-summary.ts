import type { HistoricalWeatherResult } from '../historical.types.js';
import { formatDateLong } from './time.js';

type SummaryData = Pick<HistoricalWeatherResult, 'range' | 'units' | 'stats'>;

export function buildHistoricalSummary({ range, units, stats }: SummaryData): string {
  const period =
    range.days === 1
      ? `On ${formatDateLong(range.startDate)}`
      : `Between ${formatDateLong(range.startDate)} and ${formatDateLong(range.endDate)}`;
  const { min, max, mean } = stats.temperature;
  const degrees = (value: number) => `${value.toFixed(1)}${units.temperature}`;
  const average = mean === null ? '' : ` with an average of ${degrees(mean)}`;
  const temperatures =
    min && max
      ? `temperatures ranged from ${degrees(min.value)} to ${degrees(max.value)}${average}.`
      : mean === null
        ? 'temperature data was unavailable.'
        : `the average temperature was ${degrees(mean)}.`;

  const { total, rainyDays, dryDays, wettestDay } = stats.precipitation;
  let precipitation = 'Precipitation data was unavailable.';
  if (total === 0) {
    precipitation = 'No precipitation was recorded.';
  } else if (total !== null && range.days === 1) {
    precipitation = `Precipitation totalled ${total} mm that day.`;
  } else if (total !== null && rainyDays !== null && dryDays !== null && wettestDay) {
    const covered = rainyDays + dryDays;
    const dayWord = covered === 1 ? 'day' : 'days';
    precipitation = `Precipitation reached the rainy-day threshold on ${rainyDays} of ${covered} ${dayWord}, totalling ${total} mm`;
    precipitation += `, with the wettest day on ${formatDateLong(wettestDay.date)} (${wettestDay.value} mm).`;
  }

  const sentences =
    stats.coverage.daysWithData === 0
      ? [
          `${period}, no historical weather data was available.`,
          'Each requested date is included with missing weather values.',
        ]
      : [`${period}, ${temperatures}`, precipitation];
  const n = stats.provisionalDays;
  if (n === 1) sentences.push('The most recent day is provisional model data and may be revised.');
  if (n > 1)
    sentences.push(`The most recent ${n} days are provisional model data and may be revised.`);
  return sentences.join(' ');
}
