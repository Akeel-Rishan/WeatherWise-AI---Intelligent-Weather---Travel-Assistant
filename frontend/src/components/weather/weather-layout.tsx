import type { ComponentProps, ReactNode } from 'react';

import { cn } from '@/lib/utils';

export const heroChipClass =
  'flex min-h-14 min-w-0 items-center gap-2 rounded-lg border bg-card/75 px-2.5 py-1.5 max-[359px]:min-h-16 sm:px-3';
export const heroReadingSize = 'min-h-40 sm:min-h-44';
export const statCardSize = 'min-h-44';
export const statWideClass = 'md:col-span-2';
export const statFullRowClass = 'col-span-2';
export const statsHeadingClass = 'mb-3 text-base font-semibold sm:mb-4 sm:text-lg';

export function WeatherGridLayout({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">{children}</div>;
}

export function WeatherStatSurface({ className, ...props }: ComponentProps<'article'>) {
  return (
    <article
      className={cn(
        'motion-reveal relative flex min-w-0 flex-col rounded-2xl border bg-card px-3 pb-3 shadow-xs sm:px-4 sm:pb-4',
        statCardSize,
        className,
      )}
      {...props}
    />
  );
}

export function WeatherHeroLayout({
  header,
  reading,
  condition,
  chips,
  footer,
  className,
  ...props
}: Omit<ComponentProps<'article'>, 'children'> & {
  header: ReactNode;
  reading: ReactNode;
  condition: ReactNode;
  chips: ReactNode;
  footer: ReactNode;
}) {
  return (
    <article
      className={cn(
        'weather-hero motion-reveal relative isolate min-w-0 overflow-hidden rounded-2xl border bg-card px-4 pb-3 shadow-xs sm:px-6 sm:pb-4 lg:px-7',
        className,
      )}
      {...props}
    >
      <header className="flex min-h-16 min-w-0 items-center gap-1 border-b py-2 sm:gap-2">
        {header}
      </header>
      <div className="grid gap-3 py-3 sm:grid-cols-2 sm:items-center sm:gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div
          data-hero-reading
          className={cn('flex min-w-0 flex-col justify-center', heroReadingSize)}
        >
          {reading}
        </div>
        <div className="weather-condition relative isolate flex min-h-24 min-w-0 items-center rounded-xl border bg-card/60 p-3 sm:min-h-32 sm:p-4 lg:p-5">
          {condition}
        </div>
      </div>
      <ul className="grid min-w-0 grid-cols-2 gap-2 max-sm:grid-rows-[minmax(4rem,auto)_minmax(3.5rem,auto)] sm:grid-cols-3 sm:gap-3">
        {chips}
      </ul>
      <footer className="mt-3 flex min-h-12 flex-wrap items-center gap-x-2 border-t pt-1 text-xs text-content-muted sm:gap-x-3">
        {footer}
      </footer>
    </article>
  );
}
