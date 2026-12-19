import { roundCoordinate } from '@/lib/format-location';
import type { TemperatureUnit } from '@/lib/default-unit';

export function getQuerySignature({
  lat4,
  lon4,
  startDate,
  endDate,
  unit,
}: {
  lat4: number;
  lon4: number;
  startDate: string;
  endDate: string;
  unit: TemperatureUnit;
}) {
  return [roundCoordinate(lat4), roundCoordinate(lon4), startDate, endDate, unit].join(':');
}
