'use client';

import {
  CircleAlert,
  Crosshair,
  LocateFixed,
  LoaderCircle,
  MapPinPlus,
  Minus,
  Plus,
  type LucideIcon,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { MAX_ZOOM, MIN_ZOOM } from '@/lib/map/constants';

import type { MapCommands } from './map-types';

function Control({
  label,
  icon: Icon,
  action,
  disabled,
  busy,
  error,
  hint,
}: {
  label: string;
  icon: LucideIcon;
  action: () => void;
  disabled?: boolean;
  busy?: boolean;
  error?: boolean;
  hint?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="map-control size-11 rounded-xl bg-card shadow-sm"
          aria-label={label}
          aria-disabled={disabled || undefined}
          aria-busy={busy || undefined}
          data-error={error || undefined}
          onClick={() => {
            if (!disabled) action();
          }}
        >
          <Icon aria-hidden className={busy ? 'motion-safe:animate-spin' : undefined} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right" className="z-[70]">
        {hint ?? label}
      </TooltipContent>
    </Tooltip>
  );
}

export function MapControls({
  commands,
  zoom,
  locateStatus,
  hasSelection,
  onLocate,
  onSelected,
  onDrop,
}: {
  commands: MapCommands | null;
  zoom: number;
  locateStatus: string;
  hasSelection: boolean;
  onLocate: () => void;
  onSelected: () => void;
  onDrop: (point: ReturnType<MapCommands['center']>, zoom: number) => void;
}) {
  const locating = locateStatus === 'requesting';
  const failed = locateStatus === 'error';
  return (
    <nav
      aria-label="Map controls"
      className="pointer-events-none absolute top-2 left-2 z-10 flex flex-col gap-1.5 [&_button]:pointer-events-auto"
    >
      <Control
        label="Zoom in"
        icon={Plus}
        action={() => commands?.zoomIn()}
        disabled={!commands || zoom >= MAX_ZOOM}
      />
      <Control
        label="Zoom out"
        icon={Minus}
        action={() => commands?.zoomOut()}
        disabled={!commands || zoom <= MIN_ZOOM}
      />
      <Control
        label="Find my location"
        icon={locating ? LoaderCircle : failed ? CircleAlert : LocateFixed}
        action={onLocate}
        disabled={!commands || locating}
        busy={locating}
        error={failed}
      />
      <Control
        label="Go to selected location"
        icon={Crosshair}
        disabled={!commands || !hasSelection}
        action={onSelected}
      />
      <Control
        label="Drop pin at map center"
        hint={commands ? undefined : 'Drop pin at map center is available once the map loads.'}
        icon={MapPinPlus}
        disabled={!commands}
        action={() => {
          if (commands) onDrop(commands.center(), zoom);
        }}
      />
    </nav>
  );
}
