import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { titleCase } from '@/lib/trip/format';
import type { TripState } from '@/lib/trip/search-params';
import type { TravelWindow } from '@/types/trip';
export function tripDatesFor(window: TravelWindow | undefined, state: TripState) {
  const dates = window?.dates ?? [];
  const start =
    state.startDate ??
    dates.find((item) => item.relativeLabel === 'tomorrow')?.date ??
    dates[0]?.date;
  const index = dates.findIndex((item) => item.date === start);
  const max =
    index < 0 ? (window?.maxDays ?? 7) : Math.min(window?.maxDays ?? 7, dates.length - index);
  return { dates, start, max, days: state.startDate ? state.days : Math.min(state.days, max) };
}
export function TripDates({
  window,
  state,
  rangeLabel,
  error,
  update,
}: {
  window: TravelWindow | undefined;
  state: TripState;
  rangeLabel?: string;
  error?: string;
  update: (patch: Partial<TripState>) => void;
}) {
  const { dates, start, max, days } = tripDatesFor(window, state);
  const finish = dates[dates.findIndex((item) => item.date === start) + days - 1]?.date;
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-semibold">Trip dates</legend>
      {dates.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Start day">
          {dates.map(({ date, weekday, relativeLabel }, index) => (
            <label
              key={date}
              className="relative flex min-h-11 min-w-24 shrink-0 cursor-pointer flex-col justify-center rounded-lg border px-2 py-1 text-sm has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="trip-start"
                checked={!state.when && start === date}
                className="sr-only"
                onChange={() =>
                  update({
                    when: undefined,
                    startDate: date,
                    days: Math.min(days, dates.length - index, window?.maxDays ?? 7),
                  })
                }
              />
              <span className="font-medium">
                {relativeLabel ? titleCase(relativeLabel) : weekday}
              </span>
              <span className="text-xs text-content-muted">{date}</span>
            </label>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Days</span>
        <Button
          variant="outline"
          size="icon"
          className="size-11"
          aria-label="One fewer day"
          disabled={!start || days <= 1 || Boolean(state.when)}
          onClick={() => update({ startDate: start, days: days - 1 })}
        >
          <Minus aria-hidden />
        </Button>
        <output className="min-w-6 text-center tabular-nums" aria-label="Trip length">
          {state.when ? '—' : days}
        </output>
        <Button
          variant="outline"
          size="icon"
          className="size-11"
          aria-label="One more day"
          disabled={!start || days >= max || Boolean(state.when)}
          onClick={() => update({ startDate: start, days: days + 1 })}
        >
          <Plus aria-hidden />
        </Button>
        {(rangeLabel || state.when || start) && (
          <p className="text-sm text-content-muted">
            {rangeLabel ??
              (state.when
                ? titleCase(state.when)
                : start + (finish && finish !== start ? ' to ' + finish : ''))}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
      <label className="inline-flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          role="switch"
          checked={state.includeTravelDays}
          onChange={(event) => update({ includeTravelDays: event.target.checked })}
        />
        Include travel days
      </label>
    </fieldset>
  );
}
