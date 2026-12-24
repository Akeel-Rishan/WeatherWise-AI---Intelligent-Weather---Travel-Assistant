import {
  ArrowRight,
  Clock,
  CloudRain,
  Compass,
  Footprints,
  History,
  Luggage,
  Scale,
  Shirt,
} from 'lucide-react';
import { useId } from 'react';
import { getStarters } from '@/lib/chat/starters';

const icons = {
  rain: CloudRain,
  clothing: Shirt,
  sports: Footprints,
  timing: Clock,
  travel: Compass,
  compare: Scale,
  history: History,
  packing: Luggage,
};
export function StarterCards({
  hasLocation,
  disabled,
  onSend,
}: {
  hasLocation: boolean;
  disabled: boolean;
  onSend: (value: string) => void;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="mb-2 text-sm font-semibold">
        Suggested questions
      </h3>
      <ul className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
        {getStarters(hasLocation).map((item) => {
          const Icon = icons[item.id];
          return (
            <li key={item.id} className="min-w-0 bg-card">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSend(item.text)}
                className="group flex h-full min-h-16 w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left hover:bg-accent focus-visible:-outline-offset-2 disabled:opacity-60 sm:px-4"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-content-muted">
                  <Icon className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-content-muted">
                    {item.category}
                  </span>
                  <span className="block text-sm leading-snug font-semibold wrap-anywhere">
                    {item.label}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-content-muted group-hover:text-brand-text"
                  strokeWidth={1.75}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
