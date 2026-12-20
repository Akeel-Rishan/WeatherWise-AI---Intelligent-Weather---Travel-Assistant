import { Clock, ShieldAlert, Shirt, Sun, Thermometer, Umbrella, Wind } from 'lucide-react';
import type { SummaryTipKind } from '@/types/summary';

export const summaryTipIcons = {
  safety: ShieldAlert,
  umbrella: Umbrella,
  sun: Sun,
  heat: Thermometer,
  layers: Shirt,
  wind: Wind,
  timing: Clock,
} satisfies Record<SummaryTipKind, typeof Sun>;
