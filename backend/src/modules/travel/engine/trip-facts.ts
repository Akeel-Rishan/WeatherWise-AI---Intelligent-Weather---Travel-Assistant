import { slotMetrics, avg, readings } from './slot-metrics.js';
import type { buildTripDay } from './day.js';
import type { TripInput } from '../trip.types.js';
export function buildTripFacts(
  days: ReturnType<typeof buildTripDay>[],
  input: TripInput,
  elevation: number | null,
) {
  const hours = days.flatMap((day) => day.hours);
  const metric = slotMetrics(hours);
  const daypart = (a: number, b: number) =>
    slotMetrics(
      hours.filter((h) => {
        const hour = Number(h.time.slice(-5, -3));
        return hour >= a && hour < b;
      }),
    );
  const peak = hours.find(
    (hour) =>
      hour.precipitationProbability === metric.rainChanceMax && metric.rainChanceMax !== null,
  );
  return {
    ...metric,
    tripDays: days.length,
    daytimeMax: daypart(5, 17).feelsLikeMax,
    eveningMin: daypart(17, 21).feelsLikeMin,
    morningMin: daypart(5, 12).feelsLikeMin,
    rainPeakWeekday: days.find((d) => d.day.date === peak?.time.slice(0, 10))?.day.weekday ?? null,
    rainyDays: days.filter((d) => (d.metric.rainMm ?? 0) >= 1).length,
    thunderstormDays: days.filter((d) => d.metric.thunderstorm).map((d) => d.day.date),
    windAvg: avg(readings(hours, (h) => h.windSpeed)),
    elevation,
    activities: input.activities,
    preferences: input.preferences,
    tripType: input.tripType,
    outdoorHeavy: input.activities.some((id) =>
      ['hiking', 'cycling', 'running', 'football', 'cricket'].includes(id),
    ),
    isHiking: input.tripType === 'hiking_trip' || input.activities.includes('hiking'),
    isBeach: input.tripType === 'beach_holiday' || input.activities.includes('beach'),
    isRoad: input.tripType === 'road_trip',
    isBusiness: input.tripType === 'business_travel',
    hasChildren: input.preferences.includes('with_children'),
  };
}
export type TripFacts = ReturnType<typeof buildTripFacts>;
