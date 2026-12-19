import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { errorView } from '@/lib/errors';

import { ErrorState } from './error-state';

export function RouteError({
  reset,
  missing = false,
  inShell = false,
}: {
  reset?: () => void;
  missing?: boolean;
  inShell?: boolean;
}) {
  const Container = inShell ? 'div' : 'main';
  return (
    <Container
      className={
        inShell
          ? 'grid min-h-72 place-items-center'
          : 'app-canvas grid min-h-dvh place-items-center p-4'
      }
    >
      <ErrorState
        variant="card"
        titleLevel="h1"
        className="w-full max-w-md"
        error={
          missing
            ? errorView('not-found', {
                title: 'Page not found',
                message: 'This address doesn’t lead to a WeatherWise page.',
              })
            : errorView('unknown', {
                message: 'WeatherWise couldn’t load this page. Try loading it again.',
              })
        }
        onRetry={reset}
        retryLabel="Try again"
        footer={
          <Button asChild variant="ghost" className="min-h-10">
            <Link href="/">Back to dashboard</Link>
          </Button>
        }
      />
    </Container>
  );
}
