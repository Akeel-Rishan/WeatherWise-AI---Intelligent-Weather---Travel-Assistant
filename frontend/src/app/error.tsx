'use client';

import { CircleAlert, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="app-canvas grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-md items-start gap-0 rounded-2xl p-6 shadow-xs sm:p-8">
        <CircleAlert aria-hidden="true" className="size-7 text-danger-text" strokeWidth={1.75} />
        <h1 className="mt-3 text-2xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          WeatherWise couldn’t load this page. Try loading it again.
        </p>
        <Button type="button" className="mt-6 min-h-10" onClick={reset}>
          <RotateCcw aria-hidden="true" /> Retry
        </Button>
      </Card>
    </main>
  );
}
