import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  description,
  icon: Icon,
  mark,
  titleClassName,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  mark?: ReactNode;
  titleClassName?: string;
}) {
  return (
    <div className="motion-reveal mb-5 flex items-start gap-3 border-b pb-4 sm:mb-6 sm:gap-4 sm:pb-5">
      {mark ??
        (Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground sm:size-11">
            <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
        ))}
      <div className="min-w-0">
        <h1
          className={cn(
            'text-2xl leading-tight font-semibold text-balance sm:text-3xl',
            titleClassName,
          )}
        >
          {title}
        </h1>
        <p className="mt-1 min-h-6 max-w-2xl text-sm leading-6 text-content-muted">{description}</p>
      </div>
    </div>
  );
}
