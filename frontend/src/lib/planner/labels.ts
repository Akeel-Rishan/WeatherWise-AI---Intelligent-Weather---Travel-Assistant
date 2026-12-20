import { CircleCheck, AlertCircle, MinusCircle, OctagonAlert, HelpCircle } from 'lucide-react';
import type { ActivityBand, ActivityPlan } from '@/types/activities';

export const suitability = {
  highly_suitable: { text: 'Highly suitable', tone: 'high', icon: CircleCheck },
  moderate: { text: 'Moderate', tone: 'moderate', icon: MinusCircle },
  less_suitable: { text: 'Less suitable', tone: 'low', icon: AlertCircle },
  unfavourable: { text: 'Unfavourable', tone: 'poor', icon: OctagonAlert },
  insufficient_data: { text: 'Not enough data', tone: 'neutral', icon: HelpCircle },
} as const satisfies Record<ActivityBand, { text: string; tone: string; icon: typeof CircleCheck }>;
export function scoreToBand(
  score: number | null,
  bands: ActivityPlan['rules']['bands'],
): ActivityBand {
  return score === null
    ? 'insufficient_data'
    : (bands.find((band) => score >= band.min)?.id ?? 'insufficient_data');
}
