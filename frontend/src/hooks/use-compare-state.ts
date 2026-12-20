'use client';
import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { comparisonHref, parseCompareParams, type CompareState } from '@/lib/compare/search-params';
import { toComparisonPlace } from '@/lib/compare/presets';
import { useSelectedLocation } from '@/stores/location-store';

export function useCompareState() {
  const search = useSearchParams().toString();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const parsed = useMemo(() => parseCompareParams(params), [params]);
  const router = useRouter();
  const selected = useSelectedLocation();
  const [pending, setPending] = useState<{ search: string; state: CompareState } | null>(null);
  const hasUrlDestinations = params.has('d');
  const state =
    pending?.search === search
      ? pending.state
      : {
          ...parsed,
          destinations:
            parsed.destinations.length || hasUrlDestinations || !selected
              ? parsed.destinations
              : [toComparisonPlace(selected)],
        };
  function update(changes: Partial<CompareState>) {
    const next = { ...state, ...changes };
    setPending({ search, state: next });
    const href = comparisonHref(next);
    router.replace(next.destinations.length ? href : href + '&d=', { scroll: false });
  }
  return { state, update };
}
