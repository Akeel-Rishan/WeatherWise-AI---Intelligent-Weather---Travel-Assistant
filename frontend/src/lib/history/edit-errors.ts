import { z } from 'zod';

import { normalizeError } from '@/lib/errors';
import { ApiError } from '@/types/api';
import { duplicateRecordSchema } from '@/types/history';

export const editorFields = ['location', 'startDate', 'endDate', 'unit', 'notes'] as const;
export type EditorErrors = Partial<Record<(typeof editorFields)[number], string>>;

const issues = z.array(z.object({ path: z.string(), message: z.string() }));

export function getEditError(error: unknown) {
  const fields: EditorErrors = {};
  if (!error) return { fields };
  const view = normalizeError(error);
  if (!(error instanceof ApiError)) return { fields, view };
  if (error.status === 404) return { fields };
  if (error.status === 409) {
    const duplicate = duplicateRecordSchema.safeParse(error.details);
    return duplicate.success
      ? { fields, existingId: duplicate.data.existingId }
      : {
          fields,
          view: {
            ...view,
            title: 'Record could not be updated',
            message: error.message,
            retryable: false,
          },
        };
  }
  if (error.status === 400) {
    const result = issues.safeParse(error.details);
    if (result.success && result.data.length) {
      const unmapped = [];
      for (const { path, message } of result.data) {
        const field = path.startsWith('location.')
          ? 'location'
          : editorFields.find((name) => name === path);
        if (field) fields[field] ??= message;
        else unmapped.push(message);
      }
      return {
        fields,
        view: unmapped.length ? { ...view, message: unmapped.join(' ') } : undefined,
      };
    }
  }
  if (error.status === 502 || error.status === 504)
    return {
      fields,
      view: { ...view, message: "Weather data couldn't be fetched. Your record was not changed." },
    };
  return { fields, view };
}
