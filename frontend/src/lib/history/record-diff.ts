import { roundCoordinate } from '@/lib/format-location';
import type { CreateSavedRecord, SavedRecordSummary, UpdateSavedRecord } from '@/types/history';

export type RecordDraft = Omit<CreateSavedRecord, 'location' | 'notes'> & {
  location: SavedRecordSummary['location'];
  notes: string | null;
};

function samePoint(a: CreateSavedRecord['location'], b: CreateSavedRecord['location']) {
  return (
    roundCoordinate(a.latitude) === roundCoordinate(b.latitude) &&
    roundCoordinate(a.longitude) === roundCoordinate(b.longitude)
  );
}

function cleanNotes(notes: string | null) {
  return notes?.replace(/\p{Cc}/gu, '').trim() || null;
}

export function getRecordPatch(
  original: SavedRecordSummary,
  draft: RecordDraft,
): UpdateSavedRecord {
  const patch: UpdateSavedRecord = {};
  const { name, admin1, country, latitude, longitude } = draft.location;
  const prior = original.location;
  if (
    name !== prior.name ||
    admin1 !== prior.admin1 ||
    country !== prior.country ||
    !samePoint(prior, draft.location)
  ) {
    patch.location = {
      name,
      admin1,
      country,
      latitude: roundCoordinate(latitude),
      longitude: roundCoordinate(longitude),
    };
  }
  if (draft.startDate !== original.startDate) patch.startDate = draft.startDate;
  if (draft.endDate !== original.endDate) patch.endDate = draft.endDate;
  if (draft.unit !== original.unit) patch.unit = draft.unit;
  const notes = cleanNotes(draft.notes);
  if (notes !== cleanNotes(original.notes)) patch.notes = notes;
  return patch;
}

export function isEmptyPatch(patch: UpdateSavedRecord) {
  return Object.keys(patch).length === 0;
}

export function requiresRefetch(patch: UpdateSavedRecord, original: SavedRecordSummary) {
  return Boolean(
    (patch.startDate && patch.startDate !== original.startDate) ||
    (patch.endDate && patch.endDate !== original.endDate) ||
    (patch.unit && patch.unit !== original.unit) ||
    (patch.location && !samePoint(patch.location, original.location)),
  );
}
