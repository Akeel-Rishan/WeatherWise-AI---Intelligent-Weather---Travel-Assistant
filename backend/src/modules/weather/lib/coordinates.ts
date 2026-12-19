export function roundCoordinate(value: number, digits: number): number {
  return Number(value.toFixed(digits)) || 0;
}
