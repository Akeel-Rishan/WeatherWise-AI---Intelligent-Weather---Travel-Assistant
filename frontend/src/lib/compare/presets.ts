import { popularLocations } from '@/config/popular-locations';
import { comparisonPlace, type ComparePlace } from '@/types/compare';
import type { Location } from '@/types/location';
import { roundCoordinate } from '@/lib/format-location';

export const RANGE_PRESETS = [
  { id: 'today', label: 'Today', when: 'today' },
  { id: 'tomorrow', label: 'Tomorrow', when: 'tomorrow' },
  { id: 'this_weekend', label: 'This weekend', when: 'this_weekend' },
  { id: 'next_3_days', label: 'Next 3 days', when: 'next_3_days' },
  { id: 'next_5_days', label: 'Next 5 days', when: 'next_5_days' },
  { id: 'next_7_days', label: 'Next 7 days', when: 'next_7_days' },
];
export const MAX_DESTINATIONS = 5;
export function toComparisonPlace(loc: Location): ComparePlace {
  return comparisonPlace.parse({
    name: loc.name,
    latitude: loc.latitude,
    longitude: loc.longitude,
    admin1: loc.admin1 ?? undefined,
    country: loc.country ?? undefined,
    countryCode: loc.countryCode ?? undefined,
  });
}
export function destinationCell(place: Pick<ComparePlace, 'latitude' | 'longitude'>) {
  return (
    roundCoordinate(roundCoordinate(place.latitude), 2) +
    ':' +
    roundCoordinate(roundCoordinate(place.longitude), 2)
  );
}
export function addDestination(destinations: ComparePlace[], place: ComparePlace) {
  const duplicate = destinations.find((d) => destinationCell(d) === destinationCell(place));
  if (duplicate)
    return {
      destinations,
      reason: place.name + ' shares the same forecast area as ' + duplicate.name + '.',
    };
  if (destinations.length >= MAX_DESTINATIONS)
    return { destinations, reason: 'You can compare up to five destinations.' };
  return { destinations: [...destinations, place], reason: null };
}
export function removeDestination(destinations: ComparePlace[], index: number) {
  return destinations.filter((_, i) => i !== index);
}
export function moveDestination(destinations: ComparePlace[], index: number, direction: -1 | 1) {
  const next = index + direction;
  if (!destinations[index] || !destinations[next]) return destinations;
  const moved = [...destinations];
  [moved[index], moved[next]] = [moved[next], moved[index]];
  return moved;
}
export const DESTINATION_PRESETS = [
  { label: 'Hill country', names: ['Ella', 'Kandy', 'Nuwara Eliya'] },
  { label: 'Coast', names: ['Colombo', 'Galle'] },
].map((preset) => ({
  ...preset,
  destinations: preset.names.flatMap((name) => {
    const place = popularLocations.find((place) => place.name === name);
    return place ? [toComparisonPlace(place)] : [];
  }),
}));
