import {
  savedRecordDetailSchema,
  savedRecordsPageSchema,
  type SavedRecordDetail,
} from '@/types/history';

import captured from './saved-records.json';

export const savedPages = captured.pages.map((page) => savedRecordsPageSchema.parse(page));
export const savedColombo = savedRecordDetailSchema.parse(captured.detail);
export const degradedRecord: SavedRecordDetail = {
  ...savedColombo,
  integrity: 'degraded',
  stats: null,
  daily: [],
};
export const provisionalRecord =
  savedPages.flatMap(({ items }) => items).find((item) => item.containsProvisionalData) ??
  savedColombo;
