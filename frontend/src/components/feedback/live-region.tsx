'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

const AnnouncementContext = createContext<(message: string) => void>(() => {});

export function LiveRegion({ children }: { children: ReactNode }) {
  const [message, announce] = useState('');
  return (
    <AnnouncementContext.Provider value={announce}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true" data-weather-live>
        {message}
      </div>
    </AnnouncementContext.Provider>
  );
}

export function useAnnounce() {
  return useContext(AnnouncementContext);
}
