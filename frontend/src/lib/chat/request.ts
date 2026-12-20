import { roundCoordinate } from '@/lib/format-location';
import type { Location } from '@/types/location';
import type { ChatPlace, ClarificationOption } from '@/types/chat';
export const maxMessageChars = 1000;
export function sanitizeChatInput(value: string) {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c === '\n' ? c : ''))
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}
export function toChatPlace(
  location: Pick<
    Location,
    'name' | 'latitude' | 'longitude' | 'admin1' | 'country' | 'countryCode' | 'timezone'
  >,
): ChatPlace {
  return {
    name: location.name.slice(0, 120),
    latitude: roundCoordinate(location.latitude),
    longitude: roundCoordinate(location.longitude),
    ...(location.admin1 ? { admin1: location.admin1.slice(0, 120) } : {}),
    ...(location.country ? { country: location.country.slice(0, 120) } : {}),
    ...(location.countryCode ? { countryCode: location.countryCode } : {}),
    ...(location.timezone ? { timezone: location.timezone } : {}),
  };
}
export function optionPlace(option: ClarificationOption) {
  return toChatPlace({
    ...option,
    name: option.name.text,
    admin1: option.admin1?.text ?? null,
    country: option.country?.text ?? null,
  });
}
export function optionLocation(option: ClarificationOption): Location {
  const place = optionPlace(option);
  return {
    id: 'coord:' + place.latitude + ',' + place.longitude,
    name: place.name,
    admin1: place.admin1 ?? null,
    admin2: null,
    country: place.country ?? null,
    countryCode: place.countryCode ?? null,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone ?? null,
    elevation: null,
    population: null,
    displayName: option.displayName.text,
    source: 'coordinates',
  };
}
