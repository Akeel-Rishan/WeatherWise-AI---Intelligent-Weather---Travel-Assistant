export function formatHour(time: string) {
  const hour = Number(time.slice(0, 2)) % 24;
  return (
    (hour % 12 || 12) +
    (time.slice(3) === '00' ? '' : ':' + time.slice(3)) +
    ' ' +
    (hour < 12 ? 'AM' : 'PM')
  );
}
export function formatTimeRange(start: string, end: string) {
  const a = formatHour(start),
    b = formatHour(end);
  return (a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a) + '–' + b;
}
export function formatDay(relative: 'today' | 'tomorrow' | null, weekday: string) {
  return relative === 'today' ? 'Today' : relative === 'tomorrow' ? 'Tomorrow' : weekday;
}
