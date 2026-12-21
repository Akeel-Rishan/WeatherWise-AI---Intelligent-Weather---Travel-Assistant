import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/layout/logo';
import { PageHeader } from '@/components/layout/page-header';
import { buttonVariants } from '@/components/ui/button';
import { PRODUCT } from '@/content/about';
import { cn } from '@/lib/utils';

export function AboutHero() {
  return (
    <header className="about-hero min-w-0 overflow-hidden rounded-3xl border bg-card px-5 py-7 sm:px-8 sm:py-9">
      <PageHeader
        mark={<Logo collapsed />}
        title={PRODUCT.name}
        description={PRODUCT.tagline}
        titleClassName="text-3xl tracking-tight sm:text-[2.75rem]"
      />
      <p className="max-w-[58ch] text-base leading-7 text-foreground">{PRODUCT.summary}</p>
      <p className="mt-3 max-w-[64ch] text-sm leading-6 text-content-muted">{PRODUCT.pitch}</p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Link href="/" prefetch={false} className={cn(buttonVariants(), 'min-h-11')}>
          Open the dashboard <ArrowRight aria-hidden="true" />
        </Link>
        <Link
          href="/assistant"
          prefetch={false}
          className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
        >
          Ask the assistant
        </Link>
        <Link
          href="/travel-planner/trip"
          prefetch={false}
          className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
        >
          Plan a trip
        </Link>
      </div>
    </header>
  );
}
