'use client';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Check, Copy, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useHydrated } from '@/hooks/use-hydrated';
import { copyCoordinates } from '@/lib/map/copy-coordinates';
import { formatPackingText, titleCase } from '@/lib/trip/format';
import { packingSignature } from '@/lib/trip/search-params';
import { emptyPacking, usePackingStore } from '@/stores/packing-store';
import { packingCategories, type PackingCategory, type TripPlan } from '@/types/trip';

export function PackingChecklist({ plan }: { plan: TripPlan }) {
  const key = packingSignature(plan),
    id = useId();
  const hydrated = useHydrated(usePackingStore.persist);
  useEffect(() => {
    if (!usePackingStore.persist.hasHydrated()) void usePackingStore.persist.rehydrate();
  }, []);
  useEffect(() => {
    if (hydrated) usePackingStore.getState().touch(key);
  }, [hydrated, key]);
  const store = usePackingStore();
  const state = hydrated
    ? (store.plans.find((item) => item.key === key)?.entry ?? emptyPacking)
    : emptyPacking;
  const [optional, setOptional] = useState(!plan.packing.carryLightApplied);
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<PackingCategory>('essentials');
  const [error, setError] = useState('');
  const groups = packingCategories.flatMap((category) => {
    const group = plan.packing.groups.find((item) => item.category === category);
    const custom = state.custom.filter((item) => item.category === category);
    const items = group?.items.filter((item) => optional || item.priority !== 'optional') ?? [];
    return items.length || custom.length
      ? [{ category, label: group?.label ?? titleCase(category), items, custom }]
      : [];
  });
  const ids = groups.flatMap((g) => [...g.items, ...g.custom].map((item) => item.id));
  const checked = ids.filter((id) => state.checked.includes(id)).length;
  function add(event: FormEvent) {
    event.preventDefault();
    if (store.addCustom(key, label, category)) {
      setLabel('');
      setError('');
    } else
      setError('Enter an item of 1–60 characters. A checklist can have up to 20 custom items.');
  }
  return (
    <section
      aria-label="Packing checklist"
      className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Packing checklist</h2>
        <p className="flex items-center gap-1.5 text-sm text-content-muted">
          <Check className="size-4" aria-hidden />
          {checked} of {ids.length} packed
        </p>
        <progress
          aria-label="Packing progress"
          value={checked}
          max={Math.max(1, ids.length)}
          className="w-full accent-primary"
        />
      </div>
      {plan.packing.counts.optional > 0 && (
        <label className="trip-print-hide flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={optional}
            onChange={(event) => setOptional(event.target.checked)}
          />
          Show optional items
        </label>
      )}
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        {groups.map((group) => (
          <section key={group.category} className="min-w-0 space-y-1 rounded-xl border p-3">
            <h3 className="font-semibold">{group.label}</h3>
            {group.items.map((item) => (
              <label key={item.id} className="flex min-h-11 cursor-pointer gap-3 py-2">
                <input
                  type="checkbox"
                  checked={state.checked.includes(item.id)}
                  disabled={!hydrated}
                  onChange={() => store.toggle(key, item.id)}
                  className="trip-print-hide mt-1 size-4 shrink-0"
                />
                <span className="trip-print-mark" aria-hidden>
                  {state.checked.includes(item.id) ? '☑' : '☐'}
                </span>
                <span className="min-w-0 wrap-anywhere text-sm">
                  <span className="font-medium">{item.label}</span> {item.quantityHint}
                  <span className="ml-2 rounded-full bg-muted px-1.5 py-0.5 text-xs">
                    {titleCase(item.priority)}
                  </span>
                  <span className="block text-xs text-content-muted">{item.reason}</span>
                </span>
              </label>
            ))}
            {group.custom.map((item) => (
              <div key={item.id} className="flex min-w-0 items-center gap-2">
                <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                  <input
                    className="trip-print-hide size-4 shrink-0"
                    type="checkbox"
                    checked={state.checked.includes(item.id)}
                    onChange={() => store.toggle(key, item.id)}
                  />
                  <span className="trip-print-mark" aria-hidden>
                    {state.checked.includes(item.id) ? '☑' : '☐'}
                  </span>
                  <span className="min-w-0 wrap-anywhere text-sm">
                    {item.label}
                    <span className="block text-xs text-content-muted">Added by you</span>
                  </span>
                </label>
                <Button
                  aria-label={'Remove ' + item.label}
                  size="icon"
                  variant="ghost"
                  className="trip-print-hide size-11"
                  onClick={() => store.removeCustom(key, item.id)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
          </section>
        ))}
      </div>
      <form onSubmit={add} className="trip-print-hide flex flex-wrap items-end gap-2">
        <div className="grid min-w-0 grow gap-1">
          <label htmlFor={id} className="text-sm font-medium">
            Custom item
          </label>
          <input
            id={id}
            maxLength={60}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="min-h-11 min-w-0 rounded-lg border bg-background px-3"
          />
        </div>
        <label className="grid gap-1 text-sm">
          Category
          <select
            value={category}
            onChange={(event) => {
              const found = packingCategories.find((value) => value === event.target.value);
              if (found) setCategory(found);
            }}
            className="min-h-11 rounded-lg border bg-background px-2"
          >
            {packingCategories.map((item) => (
              <option value={item} key={item}>
                {titleCase(item)}
              </option>
            ))}
          </select>
        </label>
        <Button
          className="min-h-11"
          type="submit"
          disabled={!hydrated || !label.trim() || state.custom.length >= 20}
        >
          Add item
        </Button>
        {(error || state.custom.length >= 20) && (
          <p className="w-full text-sm text-content-muted" role="status">
            {error || 'You can add up to 20 custom items.'}
          </p>
        )}
      </form>
      <div className="trip-print-hide flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => store.resetChecks(key)}
          disabled={!hydrated || !state.checked.length}
        >
          Reset ticks
        </Button>
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() =>
            void copyCoordinates(formatPackingText(plan, state, optional)).then(
              () => toast.success('Packing checklist copied'),
              () => toast.error('Could not copy the checklist'),
            )
          }
        >
          <Copy aria-hidden />
          Copy as text
        </Button>
        <Button variant="outline" className="min-h-11" onClick={() => window.print()}>
          <Printer aria-hidden />
          Print
        </Button>
      </div>
    </section>
  );
}
