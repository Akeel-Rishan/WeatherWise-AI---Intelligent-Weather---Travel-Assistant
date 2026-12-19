import { CircleAlert } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function IntegrityBadge() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          asChild
          variant="outline"
          className="relative z-10 min-h-6 border-weather-sunny/35 bg-weather-sunny/10 text-weather-sunny"
        >
          <button type="button">
            <CircleAlert aria-hidden /> Needs refresh
          </button>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>Refresh this record to restore its stored weather data.</TooltipContent>
    </Tooltip>
  );
}
