import { RANGE_PRESETS } from '@/lib/compare/presets';
import type { CompareState } from '@/lib/compare/search-params';
import type { Comparison } from '@/types/compare';

export function RangePicker({
  state,
  onChange,
  window,
  errors = [],
}: {
  state: CompareState;
  onChange: (patch: Partial<CompareState>) => void;
  window?: Comparison['availableWindow'];
  errors?: { path: string; message: string }[];
}) {
  const presets = [...RANGE_PRESETS, { id: 'custom', label: 'Custom', when: undefined }];
  const custom = !state.when;
  const rangeIssues = errors.filter(
    (issue) => !issue.path.startsWith('destinations') && issue.path !== 'activity',
  );
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-semibold">Date range</legend>
      <div role="radiogroup" aria-label="Date range" className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <label
            key={preset.id}
            className="relative inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-3 text-sm focus-within:ring-2 focus-within:ring-ring has-checked:border-primary has-checked:bg-accent"
          >
            <input
              type="radio"
              className="sr-only"
              name="compare-range"
              checked={state.when === preset.when}
              onChange={() =>
                onChange({ when: preset.when, startDate: undefined, endDate: undefined })
              }
            />
            {preset.label}
          </label>
        ))}
      </div>
      {custom && (
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          {(['startDate', 'endDate'] as const).map((field) => (
            <label key={field} className="min-w-0 space-y-1 text-sm">
              <span className="block font-medium">
                {field === 'startDate' ? 'Start date' : 'End date'}
              </span>
              <input
                type="date"
                value={state[field] ?? ''}
                min={field === 'endDate' ? (state.startDate ?? window?.from) : window?.from}
                max={window?.to}
                aria-invalid={rangeIssues.some((issue) => issue.path === field) || undefined}
                className="min-h-11 w-full min-w-0 rounded-lg border bg-background px-2"
                onChange={(event) => onChange({ [field]: event.target.value || undefined })}
              />
            </label>
          ))}
        </div>
      )}
      {custom && window && (
        <p className="text-xs text-content-muted">
          Shared forecast window {window.from} to {window.to}
        </p>
      )}
      {rangeIssues.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm text-danger-text">
          {rangeIssues.map((issue) => (
            <li key={issue.path + issue.message}>{issue.message}</li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
