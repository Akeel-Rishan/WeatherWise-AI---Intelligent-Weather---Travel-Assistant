import type { HourlyForecastItem, DailyForecastItem } from '../../weather/weather.types.js';

export function minutesOfDay(time: string) {
  const value = time.slice(-5);
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function daylightAtHour(
  hour: Pick<HourlyForecastItem, 'time' | 'isDay'>,
  day: Pick<DailyForecastItem, 'sunrise' | 'sunset'> | undefined,
) {
  const midpoint = minutesOfDay(hour.time) + 30;
  const sunrise = day?.sunrise ? minutesOfDay(day.sunrise) : null;
  const sunset = day?.sunset ? minutesOfDay(day.sunset) : null;
  if (sunrise === null || sunset === null || sunrise >= sunset)
    return { daylight: hour.isDay === true, reason: 'After dark' };
  return {
    daylight: midpoint >= sunrise && midpoint <= sunset,
    reason: midpoint < sunrise ? 'Before sunrise' : 'After dark',
  };
}
