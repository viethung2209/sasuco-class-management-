"use client";

import * as React from "react";

import { PAGE_SIZE } from "@/lib/constants";

export type UsePaginationResult<T> = {
  /** 1-based current page, already clamped to the valid range. */
  page: number;
  setPage: (page: number) => void;
  pageItems: T[];
  totalPages: number;
  total: number;
  /** 1-based index of the first row on this page; 0 when there are no rows. */
  from: number;
  /** 1-based index of the last row on this page; 0 when there are no rows. */
  to: number;
};

/**
 * Client-side pagination over an in-memory list.
 *
 * The page number is clamped during render instead of in an effect so a list
 * that shrinks (filtering, deletion) never shows an empty page for one frame.
 * Pass `resetKey` — typically the search query plus active filters — to jump
 * back to page 1 whenever the filter criteria change.
 */
export function usePagination<T>(
  items: T[],
  resetKey?: unknown
): UsePaginationResult<T> {
  const [page, setPage] = React.useState(1);
  const [lastResetKey, setLastResetKey] = React.useState(resetKey);

  if (!Object.is(resetKey, lastResetKey)) {
    setLastResetKey(resetKey);
    setPage(1);
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), totalPages);

  const pageItems = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, currentPage]);

  const goToPage = React.useCallback((next: number) => {
    setPage(Math.max(1, Math.trunc(next)));
  }, []);

  return {
    page: currentPage,
    setPage: goToPage,
    pageItems,
    totalPages,
    total,
    from: total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1,
    to: Math.min(currentPage * PAGE_SIZE, total),
  };
}
