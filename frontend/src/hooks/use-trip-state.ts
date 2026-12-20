'use client';
import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { parseTripParams, tripHref, type TripState } from '@/lib/trip/search-params';
import { toComparisonPlace } from '@/lib/compare/presets';
import { useSelectedLocation } from '@/stores/location-store';

export function useTripState() {
  const search = useSearchParams().toString();
  const router = useRouter();
  const selected = useSelectedLocation();
  const base = useMemo(() => parseTripParams(new URLSearchParams(search)), [search]);
  const [pending, setPending] = useState<{ search: string; state: TripState } | null>(null);
  const state =
    pending?.search === search
      ? pending.state
      : {
          ...base,
          destination: base.destination ?? (selected ? toComparisonPlace(selected) : null),
        };
  function update(patch: Partial<TripState>) {
    const next = { ...state, ...patch };
    setPending({ search, state: next });
    router.replace(tripHref(next), { scroll: false });
  }
  return { state, update };
}
