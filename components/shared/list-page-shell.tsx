import type * as React from "react";

import { PageHeader } from "@/components/shared/page-header";

/**
 * Common frame for every list screen: header with the primary action, a filter
 * row, the table area, then pagination. Keeping the layout here means the
 * profile, course and report screens stay visually identical.
 */
export function ListPageShell({
  title,
  description,
  action,
  filters,
  pagination,
  children,
}: {
  title: string;
  description?: string;
  /** Primary button, e.g. "Thêm học viên". */
  action?: React.ReactNode;
  /** Search box and dropdown filters. Stacks vertically below `sm`. */
  filters?: React.ReactNode;
  /** Usually `<DataTablePagination />`. */
  pagination?: React.ReactNode;
  /** Table, skeleton or empty state, depending on the load/filter state. */
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} action={action} />

      {filters ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          {filters}
        </div>
      ) : null}

      {/* Table scrolls inside its own box so the page never scrolls sideways. */}
      <div className="w-full overflow-x-auto">{children}</div>

      {pagination}
    </div>
  );
}
