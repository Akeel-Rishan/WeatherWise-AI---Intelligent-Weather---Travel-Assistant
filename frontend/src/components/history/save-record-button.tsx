'use client';

import { Bookmark, Check, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useSaveRecord } from '@/hooks/use-save-record';
import { getQuerySignature } from '@/lib/historical/save-signature';
import { useHistoryUiStore } from '@/stores/history-ui-store';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { Location } from '@/types/location';

import { SaveRecordDialog } from './save-record-dialog';

export function SaveRecordButton({
  result,
  location,
  disabled,
}: {
  result: HistoricalWeatherResult;
  location: Location;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const viewLink = useRef<HTMLAnchorElement>(null);
  const handoff = useRef(false);
  const { startDate, endDate } = result.range;
  const { name, admin1, country, latitude, longitude } = location;
  const signature = getQuerySignature({
    startDate,
    endDate,
    unit: result.unit,
    lat4: latitude,
    lon4: longitude,
  });
  const saved = useHistoryUiStore((store) => store.savedSignatures[signature]);
  const mutation = useSaveRecord();

  const label = saved ? 'Saved' : mutation.pending ? 'Saving…' : 'Save to history';
  const trigger = (
    <Button
      type="button"
      className="min-h-11"
      disabled={Boolean(saved) || disabled || mutation.pending}
      aria-busy={mutation.pending}
    >
      {saved ? (
        <Check aria-hidden />
      ) : mutation.pending ? (
        <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
      ) : (
        <Bookmark aria-hidden />
      )}
      {label}
    </Button>
  );

  function onOpenChange(next: boolean) {
    if (mutation.pending) return;
    if (next) {
      handoff.current = false;
      mutation.reset();
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {saved ? (
        <>
          {trigger}
          <Button asChild variant="ghost" className="min-h-11">
            <Link ref={viewLink} href="/history/saved">
              View saved records
            </Link>
          </Button>
        </>
      ) : disabled && !open ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>{trigger}</span>
          </TooltipTrigger>
          <TooltipContent>Waiting for updated data</TooltipContent>
        </Tooltip>
      ) : (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      )}
      {open && (
        <SaveRecordDialog
          location={location}
          result={result}
          pending={mutation.pending}
          error={mutation.error}
          onCancel={() => onOpenChange(false)}
          onCloseAutoFocus={(event) => {
            if (!handoff.current) return;
            event.preventDefault();
            requestAnimationFrame(() => viewLink.current?.focus({ preventScroll: true }));
          }}
          onSave={(notes) =>
            void mutation.save(
              {
                location: { name, admin1, country, latitude, longitude },
                startDate,
                endDate,
                unit: result.unit,
                notes,
              },
              () => {
                handoff.current = true;
                setOpen(false);
              },
            )
          }
        />
      )}
    </Dialog>
  );
}
