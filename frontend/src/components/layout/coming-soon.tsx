import type { LucideIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export function ComingSoon({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="relative isolate min-h-56 justify-center overflow-hidden rounded-2xl border border-dashed bg-card p-5 shadow-none sm:min-h-[17rem] sm:p-8">
      <div className="relative z-10 flex max-w-md flex-col items-start sm:max-w-[56%]">
        <span className="mb-4 grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </span>
        <Badge variant="secondary" className="mb-2 border border-border">
          Coming soon
        </Badge>
        <h2 className="text-xl font-semibold sm:text-2xl">{title}</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <div
        aria-hidden="true"
        className="placeholder-art pointer-events-none absolute inset-y-0 right-0 hidden w-[43%] place-items-center sm:grid"
      >
        <div className="grid size-44 place-items-center rounded-full border border-brand-text/10">
          <div className="grid size-32 rotate-[-9deg] place-items-center rounded-[2rem] border border-brand-text/15 bg-card/65 shadow-sm">
            <Icon className="size-16 text-brand-text/55" strokeWidth={1.2} />
          </div>
        </div>
      </div>
    </Card>
  );
}
