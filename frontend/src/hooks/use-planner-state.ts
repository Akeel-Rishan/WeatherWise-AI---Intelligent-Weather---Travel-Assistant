'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  buildPlannerParams,
  parsePlannerParams,
  type PlannerState,
} from '@/lib/planner/search-params';
import { useSelectedLocation } from '@/stores/location-store';

export function usePlannerState() {
  const selected = useSelectedLocation();
  const params = useSearchParams();
  const router = useRouter();
  const [pending, setPending] = useState<{ source: string; state: PlannerState } | null>(null);
  const search = params.toString();
  const parsed = useMemo(() => parsePlannerParams(new URLSearchParams(search)), [search]);
  const current = pending?.source === search ? pending.state : parsed;
  const state = { ...current, location: current.location ?? selected };
  function update(changes: Partial<PlannerState>) {
    // Read current committed URL state for navigation and optimistic state for rapid input.
    const next = { ...state, ...changes };
    setPending({ source: search, state: next });
    const query = buildPlannerParams(next).toString();
    router.replace('/travel-planner' + (query ? '?' + query : ''), { scroll: false });
  }
  function reset() {
    setPending({ source: search, state: { location: null } });
    router.replace('/travel-planner', { scroll: false });
  }
  return { state, update, reset };
}
