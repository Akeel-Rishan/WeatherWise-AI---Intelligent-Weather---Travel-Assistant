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
    <div className="motion-reveal mb-6 flex items-start gap-3.5 sm:mb-8 sm:gap-4">
      {mark ??
        (Icon && (
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border bg-card text-brand-text shadow-xs sm:size-12">
            <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
        ))}
      <div className="min-w-0">
        <h1
          className={cn(
            'text-[1.625rem] leading-tight font-semibold sm:text-[2rem]',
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
