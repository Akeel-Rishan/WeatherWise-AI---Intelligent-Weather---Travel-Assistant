import { Input } from '@/components/ui/input';
import { type RangeFields } from '@/lib/historical/date-range';
import { MIN_DATE } from '@/lib/historical/limits';

export const explorerFields = {
  location: 'explorer-location',
  startDate: 'explorer-start',
  endDate: 'explorer-end',
  unit: 'explorer-unit',
} as const;
export type ExplorerField = keyof typeof explorerFields;
export type ExplorerErrors = Partial<Record<ExplorerField, string>>;

export function DateRangeFields({
  startDate,
  endDate,
  maxEndDate,
  errors,
  onChange,
  onBlur,
  idPrefix,
  disabled = false,
}: RangeFields & {
  maxEndDate: string;
  errors: ExplorerErrors;
  onChange: (field: keyof RangeFields, value: string) => void;
  onBlur: (field: keyof RangeFields) => void;
  idPrefix?: string;
  disabled?: boolean;
}) {
  return (['startDate', 'endDate'] as const).map((field) => {
    const id = idPrefix ? `${idPrefix}-${field}` : explorerFields[field];
    return (
      <div key={id} className="grid min-w-0 content-start gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {field === 'startDate' ? 'Start date' : 'End date'}
        </label>
        <Input
          id={id}
          type="date"
          min={MIN_DATE}
          max={field === 'startDate' && endDate && endDate < maxEndDate ? endDate : maxEndDate}
          value={field === 'startDate' ? startDate : endDate}
          required
          disabled={disabled}
          onChange={(event) => onChange(field, event.target.value)}
          onBlur={() => onBlur(field)}
          aria-invalid={Boolean(errors[field]) || undefined}
          aria-describedby={errors[field] ? `${id}-error` : undefined}
          className="h-11 w-full rounded-lg bg-background text-base sm:text-sm"
        />
        {errors[field] && (
          <p id={`${id}-error`} className="text-xs text-danger-text">
            {errors[field]}
          </p>
        )}
      </div>
    );
  });
}
