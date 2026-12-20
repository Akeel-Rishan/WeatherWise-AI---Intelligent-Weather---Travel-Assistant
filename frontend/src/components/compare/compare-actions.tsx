'use client';
import Link from 'next/link';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { buildPlannerParams } from '@/lib/planner/search-params';
import { roundCoordinate } from '@/lib/format-location';
import { useLocationStore } from '@/stores/location-store';
import type { Location } from '@/types/location';
import type { Comparison, Destination } from '@/types/compare';

export function toPlannerLocation(
  place: Pick<
    Destination,
    'latitude' | 'longitude' | 'name' | 'admin1' | 'country' | 'countryCode' | 'timezone'
  >,
): Location {
  const latitude = roundCoordinate(place.latitude),
    longitude = roundCoordinate(place.longitude);
  return {
    ...place,
    latitude,
    longitude,
    id: 'coord:' + latitude + ',' + longitude,
    admin2: null,
    elevation: null,
    population: null,
    displayName: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
    source: 'coordinates',
  };
}
export function askHref(question: string) {
  return '/assistant?q=' + encodeURIComponent(question);
}
export function ComparisonInquiry({ data }: { data: Comparison }) {
  const names = [...data.destinations]
    .sort((a, b) => a.index - b.index)
    .map((d) => d.name)
    .join(', ');
  return (
    <Button asChild variant="outline" className="min-h-11 whitespace-normal">
      <Link
        href={askHref(
          'Compare ' +
            names +
            ' for ' +
            data.activity.label.toLowerCase() +
            ' from ' +
            data.range.startDate +
            ' to ' +
            data.range.endDate +
            '.',
        )}
      >
        Ask the assistant about this comparison
      </Link>
    </Button>
  );
}
export function CompareActions({
  place,
  activity,
}: {
  place: Destination;
  activity: Comparison['activity'];
}) {
  const select = useLocationStore((s) => s.selectLocation);
  const location = toPlannerLocation(place);
  const query = buildPlannerParams({
    location,
    activity: activity.id,
    date: place.bestDay?.date,
    durationHours: activity.durationHours,
  });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-11 p-0" aria-label={'Actions for ' + place.name}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={'/travel-planner?' + query}>Plan {activity.label.toLowerCase()} here</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            select(location);
            toast.success('Location set to ' + place.name);
          }}
        >
          Set as my location
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link
            href={askHref(
              'What should I pack for ' +
                place.name +
                (place.bestDay ? ' on ' + place.bestDay.date : '') +
                '?',
            )}
          >
            Ask the assistant
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
