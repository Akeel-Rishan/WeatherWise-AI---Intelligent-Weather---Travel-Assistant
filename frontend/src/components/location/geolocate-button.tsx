'use client';

import { LoaderCircle, LocateFixed } from 'lucide-react';
import { toast } from 'sonner';

import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useGeolocate } from '@/hooks/use-geolocate';
import { errorView } from '@/lib/errors';
import { locationToastName } from '@/lib/format-location';
import { cn } from '@/lib/utils';
import type { Location } from '@/types/location';

export function GeolocateButton({
  variant = 'outline',
  onSelect,
  className,
  commitToGlobal = true,
}: {
  variant?: 'icon' | 'inline' | 'outline';
  onSelect?: (location: Location) => void;
  className?: string;
  commitToGlobal?: boolean;
}) {
  const { locate, state, isBusy } = useGeolocate(commitToGlobal);
  async function handleClick() {
    const result = await locate();
    if (result?.status === 'success') {
      if (commitToGlobal)
        toast.success(`Using your location: ${locationToastName(result.location)}`);
      onSelect?.(result.location);
    } else if (result?.status === 'error') {
      toast.custom(
        () => (
          <ErrorState
            variant="compact"
            titleLevel="h3"
            error={errorView('validation', {
              title: "Couldn't use your location",
              message: result.message,
            })}
          />
        ),
        { id: 'geolocation-error' },
      );
    }
  }

  const isIcon = variant === 'icon';
  const label =
    state.status === 'requesting'
      ? 'Getting your location…'
      : state.status === 'resolving'
        ? 'Finding your location…'
        : 'Use my location';
  const button = (
    <Button
      type="button"
      variant={variant === 'outline' ? 'outline' : 'ghost'}
      size={isIcon ? 'icon' : 'default'}
      aria-label={isIcon ? label : undefined}
      aria-busy={isBusy}
      disabled={isBusy}
      onClick={() => void handleClick()}
      className={cn(
        'min-h-11 rounded-lg',
        isIcon && 'size-11 text-content-muted',
        variant === 'inline' && 'w-full justify-start px-2.5',
        className,
      )}
    >
      {isBusy ? (
        <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
      ) : (
        <LocateFixed aria-hidden="true" />
      )}
      {!isIcon && label}
    </Button>
  );
  return isIcon ? (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  ) : (
    button
  );
}
