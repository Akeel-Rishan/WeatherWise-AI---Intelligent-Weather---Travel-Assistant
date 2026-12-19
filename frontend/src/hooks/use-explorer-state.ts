'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useHydrated } from '@/hooks/use-hydrated';
import { getMaxEndDate } from '@/lib/historical/limits';
import { getPresets } from '@/lib/historical/presets';
import {
  buildExplorerParams,
  parseExplorerLocation,
  parseExplorerParams,
  type ExplorerDraft,
  type ExplorerSearch,
} from '@/lib/historical/search-params';
import { roundCoordinate } from '@/lib/format-location';
import { useLocationStore, useRecentLocations, useSelectedLocation } from '@/stores/location-store';

export function useExplorerState() {
  const router = useRouter();
  const pathname = usePathname();
  const encoded = useSearchParams().toString();
  const dashboardLocation = useSelectedLocation();
  const recents = useRecentLocations();
  const locationReady = useHydrated(useLocationStore.persist);
  const submitted = useMemo(() => {
    const search = parseExplorerParams(new URLSearchParams(encoded));
    if (!search) return null;
    const known = recents.find(
      (place) =>
        place.name === search.location.name &&
        roundCoordinate(place.latitude) === search.location.latitude &&
        roundCoordinate(place.longitude) === search.location.longitude,
    );
    return known
      ? { ...search, location: { ...search.location, countryCode: known.countryCode } }
      : search;
  }, [encoded, recents]);
  const linkedLocation = useMemo(() => {
    const params = new URLSearchParams(encoded);
    return params.has('start') || params.has('end') ? null : parseExplorerLocation(params);
  }, [encoded]);
  const initialLocation = linkedLocation ?? (locationReady ? dashboardLocation : null);
  const defaultRange = initialLocation
    ? getPresets(getMaxEndDate(initialLocation).maxEndDate)[0]
    : undefined;
  const defaults: ExplorerDraft = {
    location: initialLocation,
    startDate: defaultRange?.startDate ?? '',
    endDate: defaultRange?.endDate ?? '',
  };
  const [edited, setEdited] = useState<{ url: string; draft: ExplorerDraft }>();
  if (edited && edited.url !== encoded) setEdited(undefined);
  const draft = edited?.url === encoded ? edited.draft : (submitted ?? defaults);

  return {
    submitted,
    draft,
    locationReady,
    setDraft: (replacement: ExplorerDraft) => setEdited({ url: encoded, draft: replacement }),
    submit: (search: ExplorerSearch) => {
      setEdited({ url: encoded, draft: search });
      const params = buildExplorerParams(search).toString();
      if (params !== encoded) router.replace(`${pathname}?${params}`, { scroll: false });
      return params !== encoded;
    },
    reset: () => {
      setEdited(undefined);
      if (encoded) router.replace(pathname, { scroll: false });
    },
    urlKey: encoded,
  };
}
