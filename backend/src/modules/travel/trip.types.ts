import type { z } from 'zod';
import type {
  tripBody,
  tripResponse,
  tripDay,
  tripOverviewResponse,
  packingItem,
} from './trip.schemas.js';
import type { slotIds } from './config/slots.js';
export type TripInput = z.output<typeof tripBody>;
export type TripPlan = z.output<typeof tripResponse>;
export type TripDay = z.output<typeof tripDay>;
export type SlotId = (typeof slotIds)[number];
export type TripSlot = TripDay['slots'][SlotId];
export type TripOverview = z.output<typeof tripOverviewResponse>;
export type PackingItem = z.output<typeof packingItem>;
