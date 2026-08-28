"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ELLIPSIS = "…";

/**
 * Page numbers around the current page, with an ellipsis where pages are
 * skipped. Always yields the first and last page so the range stays reachable.
 */
function buildPages(page: number, totalPages: number): (number | string)[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages: (number | string)[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  if (start > 2) pages.push(`${ELLIPSIS}-start`);
  for (let value = start; value <= end; value += 1) pages.push(value);
  if (end < totalPages - 1) pages.push(`${ELLIPSIS}-end`);

  pages.push(totalPages);
  return pages;
}

export function DataTablePagination({
  page,
  totalPages,
  total,
  from,
  to,
  onPageChange,
  className,
}: {
  page: number;
  totalPages: number;
  total: number;
  from: number;
  to: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (total === 0) return null;

  const pages = buildPages(page, totalPages);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        className
      )}
    >
      <p className="text-muted-foreground text-sm" aria-live="polite">
        Hiển thị {from}–{to} trong {total} kết quả
      </p>

      {totalPages > 1 ? (
        <nav aria-label="Phân trang" className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Trang trước"
          >
            <ChevronLeft aria-hidden />
          </Button>

          {pages.map((entry) =>
            typeof entry === "number" ? (
              <Button
                key={entry}
                type="button"
                variant={entry === page ? "default" : "ghost"}
                size="icon"
                className="size-8"
                onClick={() => onPageChange(entry)}
                aria-current={entry === page ? "page" : undefined}
                aria-label={`Trang ${entry}`}
              >
                {entry}
              </Button>
            ) : (
              <span
                key={entry}
                className="text-muted-foreground px-1 text-sm"
                aria-hidden
              >
                {ELLIPSIS}
              </span>
            )
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Trang sau"
          >
            <ChevronRight aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
