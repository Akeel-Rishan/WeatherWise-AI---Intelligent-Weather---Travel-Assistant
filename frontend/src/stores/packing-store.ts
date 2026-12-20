import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import { z } from 'zod';
import { packingCategories, type PackingCategory } from '@/types/trip';

export const packingStorageKey = 'ww-packing-v1';
const labelSchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .refine((label) => !/\p{Cc}/u.test(label));
const entrySchema = z.object({
  checked: z.array(z.string().max(120)).max(120),
  custom: z
    .array(
      z.object({
        id: z.string().max(120),
        label: labelSchema,
        category: z.enum(packingCategories),
      }),
    )
    .max(20),
});
const persistedSchema = z.object({
  plans: z.array(z.object({ key: z.string().max(1200), entry: entrySchema })).max(20),
});
export type PackingEntry = z.output<typeof entrySchema>;
export const emptyPacking: PackingEntry = { checked: [], custom: [] };
type PackingState = z.output<typeof persistedSchema> & {
  touch: (key: string) => void;
  toggle: (key: string, id: string) => void;
  addCustom: (key: string, label: string, category: PackingCategory) => boolean;
  removeCustom: (key: string, id: string) => void;
  resetChecks: (key: string) => void;
};
const storage: PersistStorage<z.output<typeof persistedSchema>> = {
  getItem(name) {
    try {
      const value = localStorage.getItem(name);
      return value ? JSON.parse(value) : null;
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {
      /* Keep the checklist usable in memory. */
    }
  },
  removeItem(name) {
    try {
      localStorage.removeItem(name);
    } catch {
      /* Storage can be unavailable. */
    }
  },
};
export const usePackingStore = create<PackingState>()(
  persist(
    (set, get) => {
      const edit = (key: string, change: (entry: PackingEntry) => PackingEntry) => {
        set(({ plans }) => ({
          plans: [
            { key, entry: change(plans.find((plan) => plan.key === key)?.entry ?? emptyPacking) },
            ...plans.filter((plan) => plan.key !== key),
          ].slice(0, 20),
        }));
      };
      return {
        plans: [],
        touch: (key) => {
          const entry = get().plans.find((plan) => plan.key === key);
          if (entry && get().plans[0]?.key !== key) edit(key, () => entry.entry);
        },
        toggle: (key, id) =>
          edit(key, (entry) => ({
            ...entry,
            checked: entry.checked.includes(id)
              ? entry.checked.filter((item) => item !== id)
              : [...entry.checked, id],
          })),
        addCustom: (key, value, category) => {
          const label = labelSchema.safeParse(value).data;
          if (
            !label ||
            (get().plans.find((plan) => plan.key === key)?.entry.custom.length ?? 0) >= 20
          )
            return false;
          const id = 'custom-' + globalThis.crypto.randomUUID();
          edit(key, (entry) => ({ ...entry, custom: [...entry.custom, { id, label, category }] }));
          return true;
        },
        removeCustom: (key, id) =>
          edit(key, (entry) => ({
            checked: entry.checked.filter((item) => item !== id),
            custom: entry.custom.filter((item) => item.id !== id),
          })),
        resetChecks: (key) => edit(key, (entry) => ({ ...entry, checked: [] })),
      };
    },
    {
      name: packingStorageKey,
      version: 1,
      storage,
      skipHydration: true,
      partialize: ({ plans }) => ({ plans }),
      merge: (stored, current) => ({
        ...current,
        ...(persistedSchema.safeParse(stored).data ?? { plans: [] }),
      }),
    },
  ),
);
