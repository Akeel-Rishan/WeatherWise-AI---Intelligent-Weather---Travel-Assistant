import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getPageItems, getRangeLabel } from '@/lib/history/pagination';
import type { SavedRecordsPage } from '@/types/history';

import { nativeSelect } from './saved-layout';

export function PaginationControls({
  pagination,
  onPage,
  onPageSize,
  busy,
}: {
  pagination: SavedRecordsPage['pagination'];
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  busy: boolean;
}) {
  const { page, pageSize, totalItems, totalPages, hasNext, hasPrev } = pagination;
  const options = [...new Set([10, 20, 50, pageSize])].sort((a, b) => a - b);
  return (
    <nav
      aria-label="Saved record pages"
      className="flex flex-wrap items-center justify-between gap-2 text-sm"
    >
      <span className="text-content-muted">{getRangeLabel(page, pageSize, totalItems)}</span>
      <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-11"
          disabled={!hasPrev || busy}
          aria-label="Previous page"
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        {getPageItems(page, totalPages).map((item, index) =>
          item === '…' ? (
            <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-content-muted">
              …
            </span>
          ) : (
            <Button
              type="button"
              key={item}
              variant={page === item ? 'secondary' : 'ghost'}
              className="size-11 p-0"
              aria-current={page === item ? 'page' : undefined}
              aria-label={`Page ${item}`}
              disabled={busy}
              onClick={() => onPage(item)}
            >
              {item}
            </Button>
          ),
        )}
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-11"
          disabled={!hasNext || busy}
          aria-label="Next page"
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <label className="flex items-center gap-1.5 text-content-muted">
        Per page
        <select
          aria-label="Records per page"
          className={nativeSelect}
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.currentTarget.value))}
        >
          {options.map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
    </nav>
  );
}
