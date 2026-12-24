import {
  ArrowRight,
  ChartNoAxesCombined,
  CloudSun,
  Map,
  Scale,
  MessagesSquare,
  Timer,
  Waypoints,
} from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { CAPABILITIES } from '@/content/about';

const icons = {
  weather: CloudSun,
  assistant: MessagesSquare,
  trip: Waypoints,
  activities: Timer,
  compare: Scale,
  history: ChartNoAxesCombined,
  map: Map,
};

export function CapabilityGrid() {
  return (
    <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {CAPABILITIES.map((item) => {
        const Icon = icons[item.iconKey];
        return (
          <li key={item.id} className="min-w-0">
            <Card className="h-full gap-2 p-4 sm:p-5">
              <div className="mb-1 flex items-start gap-2.5">
                <Icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-brand-text"
                  strokeWidth={1.75}
                />
                <h3 className="text-sm leading-6 font-semibold">{item.title}</h3>
              </div>
              <p className="flex-1 text-sm leading-6 text-content-muted">{item.description}</p>
              <div className="flex flex-wrap gap-x-4">
                <Link
                  href={item.href}
                  prefetch={false}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-sm text-sm font-medium text-brand-text hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Open<span className="sr-only"> {item.title}</span>
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
                {'secondary' in item && (
                  <Link
                    href={item.secondary.href}
                    prefetch={false}
                    className="inline-flex min-h-10 items-center rounded-sm text-sm font-medium text-brand-text hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {item.secondary.label}
                  </Link>
                )}
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
