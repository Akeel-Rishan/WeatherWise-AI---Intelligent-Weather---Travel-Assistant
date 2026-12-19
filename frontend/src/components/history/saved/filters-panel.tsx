'use client';

import { SlidersHorizontal } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useHistoryDesktop } from '@/hooks/use-history-desktop';
import type { ListParams } from '@/lib/history/list-params';

import { nativeSelect } from './saved-layout';

type DateFilters = Pick<ListParams, 'unit' | 'dateFrom' | 'dateTo'>;

function FilterFields({
  value,
  onApply,
  onClear,
}: {
  value: DateFilters;
  onApply: (filters: DateFilters) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const reversed = Boolean(draft.dateFrom && draft.dateTo && draft.dateFrom > draft.dateTo);
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reversed) onApply(draft);
      }}
    >
      <label className="grid gap-1 text-sm font-medium">
        Temperature unit
        <select
          className={nativeSelect}
          value={draft.unit}
          onChange={(e) => {
            const unit = e.currentTarget.value;
            setDraft({ ...draft, unit: unit === 'celsius' || unit === 'fahrenheit' ? unit : '' });
          }}
        >
          <option value="">All units</option>
          <option value="celsius">°C</option>
          <option value="fahrenheit">°F</option>
        </select>
      </label>
      <fieldset className="grid min-w-0 gap-2">
        <legend className="mb-1 text-sm font-medium">Overlapping dates</legend>
        <p className="text-xs text-content-muted">
          Includes records that cover any day in this range.
        </p>
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          {(['dateFrom', 'dateTo'] as const).map((field) => (
            <label key={field} className="grid min-w-0 gap-1 text-xs font-medium">
              {field === 'dateFrom' ? 'From' : 'To'}
              <Input
                type="date"
                value={draft[field]}
                onChange={(e) => setDraft({ ...draft, [field]: e.currentTarget.value })}
                className="h-11 min-w-0 bg-background text-base sm:text-sm"
                aria-invalid={reversed || undefined}
                aria-describedby={reversed ? 'saved-filter-date-error' : undefined}
              />
            </label>
          ))}
        </div>
        {reversed && (
          <p id="saved-filter-date-error" role="alert" className="text-xs text-danger-text">
            Date from must be on or before date to.
          </p>
        )}
      </fieldset>
      <div className="flex flex-wrap justify-between gap-2 pt-1">
        <Button type="button" variant="ghost" className="min-h-11" onClick={onClear}>
          Clear filters
        </Button>
        <Button type="submit" className="min-h-11" disabled={reversed}>
          Apply filters
        </Button>
      </div>
    </form>
  );
}

export function FiltersPanel({
  value,
  count,
  onApply,
  onClear,
}: {
  value: DateFilters;
  count: number;
  onApply: (filters: DateFilters) => void;
  onClear: () => void;
}) {
  const desktop = useHistoryDesktop();
  const [open, setOpen] = useState(false);
  const trigger = (
    <Button type="button" variant="outline" className="min-h-11">
      <SlidersHorizontal aria-hidden /> Filters
      {count > 0 && (
        <Badge variant="secondary" aria-label={`${count} active filters`}>
          {count}
        </Badge>
      )}
    </Button>
  );
  const fields = (
    <FilterFields
      value={value}
      onApply={(filters) => {
        onApply(filters);
        setOpen(false);
      }}
      onClear={() => {
        onClear();
        setOpen(false);
      }}
    />
  );
  if (desktop)
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={8}
            aria-label="Filter saved records"
            className="z-50 w-[min(24rem,calc(100vw-2rem))] rounded-xl border bg-popover p-4 text-popover-foreground shadow-md"
          >
            {fields}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl p-5">
        <SheetTitle>Filter saved records</SheetTitle>
        <SheetDescription className="sr-only">
          Filter by temperature unit or date overlap.
        </SheetDescription>
        {fields}
      </SheetContent>
    </Sheet>
  );
}
