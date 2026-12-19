import type { Metadata } from 'next';

import { RouteError } from '@/components/feedback/route-error';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return <RouteError missing />;
}
