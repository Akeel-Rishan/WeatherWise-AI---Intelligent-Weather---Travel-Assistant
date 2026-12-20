const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const quantityFor = {
  tops: (days: number) => clamp(days + 1, 2, 7),
  bottoms: (days: number) => clamp(Math.ceil(days / 2) + 1, 2, 4),
  socks: (days: number) => clamp(days + 1, 2, 8),
  swimwear: (days: number) => (days >= 3 ? 2 : 1),
};
