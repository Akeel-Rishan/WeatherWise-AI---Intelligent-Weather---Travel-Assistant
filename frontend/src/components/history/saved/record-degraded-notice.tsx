import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';

export function RecordDegradedNotice({ action }: { action: ReactNode }) {
  return (
    <Card className="items-start gap-3 rounded-2xl border-weather-sunny/35 bg-weather-sunny/5 p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <CircleAlert aria-hidden className="size-4 text-weather-sunny" /> Needs refresh
      </h3>
      <p className="text-sm text-content-muted">
        This record’s stored weather data couldn’t be read. Refresh it to restore the data.
      </p>
      {action}
    </Card>
  );
}
