export function DurationSelect({
  value,
  defaultHours,
  onChange,
}: {
  value?: number;
  defaultHours: number;
  onChange: (duration?: number) => void;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-semibold">
      Duration
      <select
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : undefined)}
        className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm font-normal text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">Default ({defaultHours} h)</option>
        {Array.from({ length: 6 }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1} h
          </option>
        ))}
      </select>
    </label>
  );
}
