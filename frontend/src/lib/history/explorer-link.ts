import { buildExplorerParams } from '@/lib/historical/search-params';
import type { SavedRecordSummary } from '@/types/history';
import type { Location } from '@/types/location';

import { countryCodeFor, formatLocationLabel } from './format-record';

export function toExplorerLocation(location: SavedRecordSummary['location']): Location {
  return {
    ...location,
    id: `history:${location.latitude},${location.longitude}`,
    displayName: formatLocationLabel(location),
    countryCode: countryCodeFor(location.country),
    admin2: null,
    elevation: null,
    population: null,
    source: 'coordinates',
  };
}

export function buildExplorerHref({ location, startDate, endDate }: SavedRecordSummary) {
  return `/history?${buildExplorerParams({ location: toExplorerLocation(location), startDate, endDate })}`;
}
