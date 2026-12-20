'use client';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { optionLocation } from '@/lib/chat/request';
import { buildExplorerParams } from '@/lib/historical/search-params';
import { useLocationStore, useSelectedLocation } from '@/stores/location-store';
import type { Card } from '@/types/chat';

export function CardActions({ card }: { card: Card }) {
  const selected = useSelectedLocation();
  if (!card.location || card.type === 'saved') return null;
  const location = optionLocation(card.location);
  if (card.type === 'historical') {
    const { startDate, endDate } = card.data.range;
    return (
      <Button asChild variant="outline" className="min-h-11">
        <Link href={'/history?' + buildExplorerParams({ location, startDate, endDate })}>
          Open in Explorer <ArrowUpRight aria-hidden />
        </Link>
      </Button>
    );
  }
  if (selected?.latitude === location.latitude && selected.longitude === location.longitude)
    return null;
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      onClick={() => {
        useLocationStore.getState().selectLocation(location);
        toast.success('Location set to ' + location.name);
      }}
    >
      <MapPin aria-hidden />
      Set as my location
    </Button>
  );
}
