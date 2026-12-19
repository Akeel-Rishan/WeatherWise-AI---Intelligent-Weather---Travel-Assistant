import { formatCoordinates } from '@/lib/format-location';
import type { Location } from '@/types/location';

import { normalizePoint, type MapPoint } from './geo';

export function buildPointLocation({
  lat,
  lon,
  reverse,
  weather,
}: MapPoint & {
  reverse?: Location | null;
  weather?: Pick<Location, 'timezone' | 'elevation'> | null;
}): Location {
  const { lat: latitude, lon: longitude } = normalizePoint({ lat, lng: lon });
  const known =
    reverse?.name.trim() && !/^Unnamed location$/iu.test(reverse.name.trim()) ? reverse : null;
  return {
    id: `coord:${latitude.toFixed(4)},${longitude.toFixed(4)}`,
    name: known?.name ?? 'Dropped pin',
    displayName: known?.displayName ?? formatCoordinates(latitude, longitude),
    admin1: known?.admin1 ?? null,
    admin2: known?.admin2 ?? null,
    country: known?.country ?? null,
    countryCode: known?.countryCode ?? null,
    latitude,
    longitude,
    timezone: weather?.timezone ?? reverse?.timezone ?? null,
    elevation: weather?.elevation ?? reverse?.elevation ?? null,
    population: known?.population ?? null,
    source: 'coordinates',
  };
}
