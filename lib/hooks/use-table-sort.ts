"use client";

import * as React from "react";

export type SortDirection = "asc" | "desc";

export type SortState<T> = {
  key: keyof T & string;
  direction: SortDirection;
};

function compareValues(a: unknown, b: unknown): number {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "vi", { sensitivity: "base" });
}

/**
 * Client-side sorting for the in-memory record lists. Clicking the active
 * column flips direction; clicking another column sorts it ascending.
 */
export function useTableSort<T extends object>(
  rows: T[],
  initial: SortState<T>
) {
  const [sort, setSort] = React.useState<SortState<T>>(initial);

  const sorted = React.useMemo(() => {
    const factor = sort.direction === "asc" ? 1 : -1;
    return rows.toSorted(
      (a, b) => compareValues(a[sort.key], b[sort.key]) * factor
    );
  }, [rows, sort]);

  const toggle = React.useCallback((key: keyof T & string) => {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  }, []);

  return { sorted, sort, toggle };
}
