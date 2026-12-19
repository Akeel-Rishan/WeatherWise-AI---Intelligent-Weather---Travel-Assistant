'use client';

import { LoaderCircle } from 'lucide-react';
import { usePathname } from 'next/navigation';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { useSelectedLocation } from '@/stores/location-store';
import { useSettingsStore, useTemperatureUnit } from '@/stores/settings-store';

export function UnitSelector() {
  const unit = useTemperatureUnit();
  const requested = useSettingsStore((state) => state.requestedUnit);
  const hydrated = useHydrated(useSettingsStore.persist);
  const location = useSelectedLocation();
  const pathname = usePathname();

  return (
    <ToggleGroup
      type="single"
      spacing={1}
      value={requested ?? unit}
      onValueChange={(value) => {
        if (value !== 'celsius' && value !== 'fahrenheit') return;
        const settings = useSettingsStore.getState();
        if (pathname === '/' && location) settings.requestUnit(value);
        else settings.setTemperatureUnit(value);
      }}
      aria-label="Temperature unit"
      aria-busy={Boolean(requested)}
      className={cn(
        'relative h-11 shrink-0 gap-0.5 rounded-xl border bg-muted/70 p-px',
        !hydrated && 'invisible',
      )}
    >
      <ToggleGroupItem
        value="celsius"
        aria-label="Celsius"
        className="h-full min-w-10 rounded-lg px-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
      >
        °C
      </ToggleGroupItem>
      <ToggleGroupItem
        value="fahrenheit"
        aria-label="Fahrenheit"
        className="h-full min-w-10 rounded-lg px-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
      >
        °F
      </ToggleGroupItem>
      {requested && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 right-0.5 grid size-3.5 place-items-center rounded-full bg-card text-brand-text"
        >
          <LoaderCircle className="size-3 motion-safe:animate-spin" />
        </span>
      )}
    </ToggleGroup>
  );
}
