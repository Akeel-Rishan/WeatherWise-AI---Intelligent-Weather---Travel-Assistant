export function formatRelativeTime(isoUtc: string, now: number | Date): string {
  const sentAt = Date.parse(isoUtc);
  if (!Number.isFinite(sentAt) || !Number.isFinite(Number(now))) return '—';
  const minutes = Math.floor(Math.max(0, Number(now) - sentAt) / 60_000);
  if (minutes === 0) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.floor(hours / 24)} d ago`;
}
