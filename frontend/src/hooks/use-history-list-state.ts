'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import {
  listHref,
  normalizeQuery,
  parseListParams,
  savedRecordsPath,
  type ListParams,
} from '@/lib/history/list-params';

const storageKey = 'weatherwise-saved-records-list';

function storedListHref() {
  try {
    const saved = sessionStorage.getItem(storageKey);
    return saved ? listHref(parseListParams(new URLSearchParams(saved))) : savedRecordsPath;
  } catch {
    return savedRecordsPath;
  }
}

const subscribe = () => () => {};
export function useSavedRecordsBackLink() {
  return useSyncExternalStore(subscribe, storedListHref, () => savedRecordsPath);
}

export function useHistoryListState() {
  const url = useSearchParams().toString();
  const pathname = usePathname();
  const router = useRouter();
  const params = useMemo(() => parseListParams(new URLSearchParams(url)), [url]);
  const [search, setSearch] = useState({ url, value: params.q });
  if (search.url !== url) setSearch({ url, value: params.q });
  const searchValue = search.url === url ? search.value : params.q;

  useEffect(() => {
    if (pathname !== savedRecordsPath) return;
    try {
      sessionStorage.setItem(storageKey, url);
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }, [pathname, url]);

  useEffect(() => {
    const q = normalizeQuery(searchValue);
    if (q === params.q) return;
    const timer = setTimeout(
      () => router.replace(listHref({ ...params, q, page: 1 }), { scroll: false }),
      300,
    );
    return () => clearTimeout(timer);
  }, [params, router, searchValue]);

  function change(patch: Partial<ListParams>, mode: 'filter' | 'page' | 'correct' = 'filter') {
    const q = patch.q ?? (mode === 'correct' ? params.q : normalizeQuery(searchValue));
    const next = {
      ...params,
      ...patch,
      q,
      page: mode === 'filter' ? 1 : (patch.page ?? params.page),
    };
    if (patch.q !== undefined) setSearch({ url, value: patch.q });
    const href = listHref(next);
    if (href === listHref(params)) return;
    if (mode === 'page' && q === params.q) router.push(href, { scroll: false });
    else router.replace(href, { scroll: false });
  }

  return { params, searchValue, setSearch: (value: string) => setSearch({ url, value }), change };
}
