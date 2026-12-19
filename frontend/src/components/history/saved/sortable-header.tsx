import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

import type { ListParams } from '@/lib/history/list-params';

export function SortableHeader({
  label,
  field,
  sort,
  onSort,
}: {
  label: string;
  field: ListParams['sortBy'];
  sort: Pick<ListParams, 'sortBy' | 'order'>;
  onSort: (field: ListParams['sortBy']) => void;
}) {
  const active = sort.sortBy === field;
  const Icon = active ? (sort.order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}
      className="px-3 text-left"
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-left font-semibold focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        <Icon aria-hidden className="size-3.5 text-content-muted" />
      </button>
    </th>
  );
}
