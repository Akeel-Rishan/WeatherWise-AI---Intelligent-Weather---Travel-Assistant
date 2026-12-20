import { Sparkles } from 'lucide-react';
import { StarterCards } from './starter-cards';

export function EmptyState({
  location,
  online,
  onSend,
}: {
  location?: string;
  online: boolean;
  onSend: (value: string) => void;
}) {
  return (
    <section className="mx-auto w-full py-4 sm:py-8">
      <span className="mb-3 grid size-11 place-items-center rounded-xl bg-primary/10 text-brand-text">
        <Sparkles className="size-5" aria-hidden="true" />
      </span>
      <h2 className="max-w-xl text-xl leading-tight font-semibold tracking-tight sm:text-3xl">
        Ask about the weather, your plans, or your trip
      </h2>
      <p className="mt-2 text-sm text-content-muted">
        Check forecasts, plan what to pack, or look back at past weather.
      </p>
      <p className="mt-1 mb-4 text-xs text-content-muted">
        {location
          ? `Questions without a place use ${location}.`
          : 'Include a place in your question to get local weather.'}
      </p>
      <StarterCards hasLocation={Boolean(location)} disabled={!online} onSend={onSend} />
    </section>
  );
}
