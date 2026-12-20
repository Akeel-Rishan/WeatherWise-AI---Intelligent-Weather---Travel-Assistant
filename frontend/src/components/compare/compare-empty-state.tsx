import { MapPinned } from 'lucide-react';
export function CompareEmptyState() {
  return (
    <section className="grid justify-items-start gap-2 rounded-2xl border bg-card p-5">
      <MapPinned aria-hidden className="size-5 text-brand-text" />
      <h2 className="text-lg font-semibold">Choose at least two destinations</h2>
      <p className="max-w-prose text-sm text-content-muted">
        Add places individually or start from a preset. Every destination is scored for the same
        calendar dates.
      </p>
    </section>
  );
}
