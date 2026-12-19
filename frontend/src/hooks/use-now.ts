'use client';

import { useEffect, useState } from 'react';

export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function tick() {
      if (timer !== undefined) clearTimeout(timer);
      if (document.hidden) return;
      const date = new Date();
      setNow(date);
      timer = setTimeout(tick, intervalMs - (date.getTime() % intervalMs));
    }
    const start = setTimeout(tick, 0);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(start);
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [intervalMs]);
  return now;
}
