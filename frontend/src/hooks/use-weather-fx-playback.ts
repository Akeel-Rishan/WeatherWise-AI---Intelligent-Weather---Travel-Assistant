'use client';

import { useEffect, useState, type RefObject } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { getPlaybackState } from '@/lib/weather-fx';
import { useSettingsStore } from '@/stores/settings-store';

type Connection = EventTarget & { saveData?: boolean };

export function useWeatherFxPlayback(
  layer: RefObject<HTMLDivElement | null>,
  preview: 'static' | 'paused' | 'playing' | undefined,
  userPaused: boolean,
) {
  const reducedMotion = usePrefersReducedMotion();
  const savedPreference = useSettingsStore((state) => state.weatherEffects);
  const preference = preview === 'static' ? 'off' : preview ? 'on' : savedPreference;
  const [visible, setVisible] = useState(false);
  const [intersecting, setIntersecting] = useState(false);
  const [saveData, setSaveData] = useState(false);

  useEffect(() => {
    const node = layer.current;
    if (!node) return;
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    const syncVisibility = () => setVisible(document.visibilityState !== 'hidden');
    const syncConnection = () => setSaveData(connection?.saveData === true);
    syncVisibility();
    syncConnection();
    document.addEventListener('visibilitychange', syncVisibility);
    connection?.addEventListener('change', syncConnection);
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => setIntersecting(entry?.isIntersecting ?? false));
    const fallback = observer ? null : requestAnimationFrame(() => setIntersecting(true));
    if (observer) observer.observe(node.closest('.weather-hero') ?? node);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      connection?.removeEventListener('change', syncConnection);
      observer?.disconnect();
      if (fallback !== null) cancelAnimationFrame(fallback);
    };
  }, [layer]);

  return getPlaybackState({
    preference,
    reducedMotion,
    saveData,
    visible,
    intersecting,
    userPaused: userPaused || preview === 'paused',
  });
}
