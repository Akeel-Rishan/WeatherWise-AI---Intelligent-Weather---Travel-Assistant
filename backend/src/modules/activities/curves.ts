import type { Curve, ActivityProfile } from './profile.schema.js';

export function interpolate(value: number, points: Curve) {
  if (value <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [previousX, previousY] = points[i - 1];
    if (value <= x) return previousY + ((y - previousY) * (value - previousX)) / (x - previousX);
  }
  return points[points.length - 1][1];
}

export function trapezoid(
  value: number,
  [hardMin, idealMin, idealMax, hardMax]: ActivityProfile['temperature'],
) {
  return interpolate(value, [
    [hardMin, 0],
    [idealMin, 100],
    [idealMax, 100],
    [hardMax, 0],
  ]);
}
