'use client';

import { RouteError } from '@/components/feedback/route-error';

import './globals.css';

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <RouteError reset={reset} />
      </body>
    </html>
  );
}
