export const markerPinPath =
  'M16 1C8.3 1 2 7.3 2 15c0 10 14 23 14 23s14-13 14-23C30 7.3 23.7 1 16 1Z';

export function MarkerPin({ variant }: { variant: 'selected' | 'pin' }) {
  return (
    <span className={`wx-marker wx-marker-${variant}`} aria-hidden="true">
      <svg viewBox="0 0 32 40" width="32" height="40">
        <path d={markerPinPath} />
        <circle cx="16" cy="15" r="4" />
      </svg>
    </span>
  );
}

export function UserDot() {
  return (
    <span className="wx-marker wx-marker-user" aria-hidden="true">
      <svg viewBox="0 0 20 20" width="20" height="20">
        <circle cx="10" cy="10" r="8" />
      </svg>
    </span>
  );
}
