import { Activity, Clock, CloudRain, Compass, History, Luggage, Scale, Shirt } from 'lucide-react';
import { getStarters } from '@/lib/chat/starters';

const icons = {
  rain: CloudRain,
  clothing: Shirt,
  sports: Activity,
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
  return (
    <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
      {getStarters(hasLocation).map((item) => {
        const Icon = icons[item.id];
        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSend(item.text)}
            className="group flex min-h-14 min-w-0 items-start gap-2 rounded-xl border bg-card p-2.5 text-left shadow-xs hover:border-primary/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-brand-text">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-content-muted">
                {item.category}
              </span>
              <span className="block text-sm leading-snug font-medium">{item.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
