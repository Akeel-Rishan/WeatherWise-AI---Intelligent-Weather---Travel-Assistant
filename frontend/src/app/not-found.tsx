import { ArrowLeft, CloudOff } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Logo } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="app-canvas grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-md items-start gap-0 rounded-2xl p-6 shadow-xs sm:p-8">
        <Logo />
        <CloudOff aria-hidden="true" className="mt-6 size-7 text-brand-text" strokeWidth={1.75} />
        <h1 className="mt-3 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          This address doesn’t lead to a WeatherWise page.
        </p>
        <Button asChild className="mt-6 min-h-10">
          <Link href="/">
            <ArrowLeft aria-hidden="true" /> Back to dashboard
          </Link>
        </Button>
      </Card>
    </main>
  );
}
