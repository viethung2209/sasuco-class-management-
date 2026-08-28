"use client";

import * as React from "react";

import { matchesQuery } from "@/lib/search";

export type UseSearchResult<T> = {
  /** Raw input value — updates on every keystroke, keeps the box responsive. */
  query: string;
  setQuery: (value: string) => void;
  /** Query the visible list was filtered with; lags `query` under load. */
  deferredQuery: string;
  results: T[];
  /** True while React is still rendering the list for a newer query. */
  isPending: boolean;
};

/**
 * Diacritic-insensitive filtering over an in-memory list.
 *
 * Uses `useDeferredValue` rather than a timer-based debounce: the input stays
 * fully controlled and updates immediately, while the (potentially expensive)
 * list render is de-prioritised by React.
 *
 * `getFields` must be stable (wrap it in `useCallback`) or the filter recomputes
 * on every render.
 */
export function useSearch<T>(
  items: T[],
  getFields: (item: T) => string[],
  initialQuery = ""
): UseSearchResult<T> {
  const [query, setQuery] = React.useState(initialQuery);
  const deferredQuery = React.useDeferredValue(query);

  const results = React.useMemo(() => {
    if (deferredQuery.trim() === "") return items;
    return items.filter((item) => matchesQuery(getFields(item), deferredQuery));
  }, [items, getFields, deferredQuery]);

  return {
    query,
    setQuery,
    deferredQuery,
    results,
    isPending: query !== deferredQuery,
  };
}
