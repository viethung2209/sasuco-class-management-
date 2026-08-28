import { DashboardView } from "@/components/dashboard/dashboard-view";

/**
 * Thin Server Component. Every figure comes from the client-side IndexedDB
 * store, so the whole screen renders inside `DashboardView`.
 */
export default function DashboardPage() {
  return <DashboardView />;
}
