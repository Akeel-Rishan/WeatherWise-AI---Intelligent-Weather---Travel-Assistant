'use client';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useSettingsStore, useTemperatureUnit } from '@/stores/settings-store';

export function UnitSelector() {
  const unit = useTemperatureUnit();
  const setUnit = useSettingsStore((state) => state.setTemperatureUnit);

  return (
    <ToggleGroup
      type="single"
      spacing={1}
      value={unit}
      onValueChange={(value) => {
        if (value === 'celsius' || value === 'fahrenheit') setUnit(value);
      }}
      aria-label="Temperature unit"
      className="h-11 shrink-0 gap-0.5 rounded-xl border bg-muted/70 p-px"
    >
      <ToggleGroupItem
        value="celsius"
        aria-label="Celsius (°C)"
        className="h-full min-w-10 rounded-lg px-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
      >
        °C
      </ToggleGroupItem>
      <ToggleGroupItem
        value="fahrenheit"
        aria-label="Fahrenheit (°F)"
        className="h-full min-w-10 rounded-lg px-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
      >
        °F
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
