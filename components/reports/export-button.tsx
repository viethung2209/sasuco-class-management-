"use client";

import * as React from "react";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { DomainSnapshot } from "@/lib/domain/snapshot";
import {
  downloadWorkbook,
  hasRows,
  timestampedFileName,
  type SheetSpec,
} from "@/lib/export/workbook";
import { useAppStore } from "@/lib/store/app-store";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";

/**
 * One-click Excel export.
 *
 * The snapshot is read with `getState()` inside the click handler instead of a
 * subscription: `selectSnapshot` builds a new object on every call, so
 * subscribing would re-render on any store change.
 *
 * @param fileName Base name without the date stamp or extension, for example
 *   `danh-sach-hoc-vien_KH-01`.
 * @param build Pure builder; returning an empty result means "nothing to
 *   export" and produces a warning instead of an empty file.
 * @param variant Button styling, so a row-level export can stay secondary.
 */
export function ExportButton({
  label,
  fileName,
  build,
  variant = "default",
  size = "default",
}: {
  label: string;
  fileName: string;
  build: (s: DomainSnapshot) => SheetSpec[];
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}): React.ReactElement {
  const [exporting, setExporting] = React.useState(false);

  async function handleClick() {
    setExporting(true);
    try {
      const sheets = build(selectSnapshot(useAppStore.getState()));
      if (!hasRows(sheets)) {
        toast.warning("Không có dữ liệu để xuất file.");
        return;
      }

      const name = timestampedFileName(fileName);
      await downloadWorkbook(name, sheets);
      toast.success(`Đã xuất file ${name}`);
    } catch (error) {
      console.error(error);
      toast.error("Không tạo được file Excel. Vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={exporting}
    >
      {exporting ? (
        <Loader2Icon className="animate-spin" aria-hidden />
      ) : (
        <DownloadIcon aria-hidden />
      )}
      {exporting ? "Đang tạo file..." : label}
    </Button>
  );
}
