export const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
} as const;

export function shouldAnimate(
  reduced = typeof window === 'undefined' ||
    (window.matchMedia?.(reducedMotionQuery).matches ?? true),
) {
  return !reduced;
}

export function scrollBehavior(animate: boolean): ScrollBehavior {
  return animate && shouldAnimate() ? 'smooth' : 'instant';
}
