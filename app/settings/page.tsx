import type { Metadata } from "next";

import { DataManagementPanel } from "@/components/settings/data-management-panel";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Cài đặt",
};

/**
 * Data maintenance lives on its own route rather than at the bottom of the
 * overview: wiping the database is not something the daily dashboard should
 * put one click away, and the overview layout is fixed by design-guidelines §7.
 */
export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Cài đặt"
        description="Quản lý dữ liệu đang lưu trên trình duyệt này."
      />
      <DataManagementPanel />
    </div>
  );
}
