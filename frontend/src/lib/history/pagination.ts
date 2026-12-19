export function clampPage(page: number, totalPages: number) {
  return Math.min(Math.max(1, totalPages), Math.max(1, page));
}

export function getPageItems(page: number, totalPages: number): (number | '…')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const current = clampPage(page, totalPages);
  if (current < 5) return [1, 2, 3, 4, 5, '…', totalPages];
  if (current > totalPages - 4)
    return [1, '…', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  return [1, '…', current - 1, current, current + 1, '…', totalPages];
}

export function getRangeLabel(page: number, pageSize: number, totalItems: number) {
  const start = Math.min(totalItems, (page - 1) * pageSize + 1);
  const end = Math.min(page * pageSize, totalItems);
  return totalItems ? `Showing ${start}–${end} of ${totalItems}` : 'Showing 0 records';
}
