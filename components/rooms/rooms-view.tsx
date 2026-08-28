"use client";

import * as React from "react";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { RoomFormDialog } from "@/components/rooms/room-form-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ConstraintErrorDialog } from "@/components/shared/constraint-error-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ListPageShell } from "@/components/shared/list-page-shell";
import { SearchInput } from "@/components/shared/search-input";
import { SortableHeader } from "@/components/shared/sortable-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { canDeleteRoom } from "@/lib/domain/constraints";
import { usePagination } from "@/lib/hooks/use-pagination";
import { useSearch } from "@/lib/hooks/use-search";
import { useTableSort } from "@/lib/hooks/use-table-sort";
import { ENTITY_STATUS_LABELS } from "@/lib/schemas/common";
import { useAppStore } from "@/lib/store/app-store";
import { selectRooms } from "@/lib/store/selectors/rooms";
import { selectSnapshot } from "@/lib/store/selectors/snapshot";
import type { Room } from "@/lib/types";

type StatusFilter = "all" | "active" | "suspended";

const ALL = "all";

function searchFields(item: Room): string[] {
  return [item.code, item.name, item.location, item.note];
}

export function RoomsView() {
  const hydrated = useAppStore((state) => state.hydrated);
  const rooms = useAppStore(selectRooms);
  const removeRoom = useAppStore((state) => state.removeRoom);

  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>(ALL);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Room | undefined>();
  const [pendingDelete, setPendingDelete] = React.useState<Room | undefined>();
  const [blockedIssues, setBlockedIssues] = React.useState<string[]>([]);

  const filtered = React.useMemo(
    () =>
      rooms.filter(
        (item) => statusFilter === ALL || item.status === statusFilter
      ),
    [rooms, statusFilter]
  );

  const { query, setQuery, deferredQuery, results } = useSearch(
    filtered,
    searchFields
  );
  const { sorted, sort, toggle } = useTableSort<Room>(results, {
    key: "code",
    direction: "asc",
  });
  const { page, setPage, pageItems, totalPages, total, from, to } =
    usePagination(sorted, `${deferredQuery}|${statusFilter}`);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };

  const openEdit = (item: Room) => {
    setEditing(item);
    setFormOpen(true);
  };

  /**
   * The constraint is checked before the confirmation box opens, so a blocked
   * record never reaches a dialog that implies it can be removed.
   */
  const requestDelete = (item: Room) => {
    const allowed = canDeleteRoom(selectSnapshot(useAppStore.getState()), item.id);
    if (!allowed.ok) {
      setBlockedIssues(allowed.issues.map((issue) => issue.message));
      return;
    }
    setPendingDelete(item);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const result = removeRoom(pendingDelete.id);
    if (!result.ok) {
      setBlockedIssues(result.issues.map((issue) => issue.message));
      setPendingDelete(undefined);
      return;
    }
    toast.success(`Đã xóa phòng học "${pendingDelete.code}".`);
    setPendingDelete(undefined);
  };

  const hasFilters = query.trim() !== "" || statusFilter !== ALL;

  const clearFilters = () => {
    setQuery("");
    setStatusFilter(ALL);
  };

  return (
    <ListPageShell
      title="Phòng học"
      description="Danh sách phòng và sức chứa dùng để xếp lịch."
      action={
        <Button onClick={openCreate}>
          <Plus aria-hidden />
          Thêm phòng học
        </Button>
      }
      filters={
        <>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Tìm theo mã, tên phòng hoặc vị trí..."
          />

          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          >
            <SelectTrigger
              className="w-full sm:w-44"
              aria-label="Lọc trạng thái"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="active">
                {ENTITY_STATUS_LABELS.active}
              </SelectItem>
              <SelectItem value="suspended">
                {ENTITY_STATUS_LABELS.suspended}
              </SelectItem>
            </SelectContent>
          </Select>
        </>
      }
      pagination={
        <DataTablePagination
          page={page}
          totalPages={totalPages}
          total={total}
          from={from}
          to={to}
          onPageChange={setPage}
        />
      }
    >
      {!hydrated ? (
        <TableSkeleton />
      ) : rooms.length === 0 ? (
        <EmptyState
          title="Chưa có phòng học nào"
          description="Thêm phòng đầu tiên để có thể xếp lịch cho khóa học."
          action={
            <Button onClick={openCreate}>
              <Plus aria-hidden />
              Thêm phòng học
            </Button>
          }
        />
      ) : total === 0 ? (
        <EmptyState
          title={`Không tìm thấy kết quả cho "${query}"`}
          description="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Xóa bộ lọc
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHeader<Room>
                columnKey="code"
                label="Mã"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Room>
                columnKey="name"
                label="Tên phòng"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Room>
                columnKey="capacity"
                label="Sức chứa"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Room>
                columnKey="location"
                label="Vị trí"
                sort={sort}
                onToggle={toggle}
              />
              <SortableHeader<Room>
                columnKey="status"
                label="Trạng thái"
                sort={sort}
                onToggle={toggle}
              />
              <TableHead scope="col" className="text-right">
                Thao tác
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {pageItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.code}</TableCell>
                <TableCell>{item.name}</TableCell>
                <TableCell>{item.capacity} chỗ</TableCell>
                <TableCell>{item.location || "—"}</TableCell>
                <TableCell>
                  <StatusBadge
                    label={ENTITY_STATUS_LABELS[item.status]}
                    tone={item.status === "active" ? "success" : "muted"}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Thao tác với phòng ${item.code}`}
                      >
                        <MoreHorizontal aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => openEdit(item)}>
                        <Pencil aria-hidden />
                        Sửa
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => requestDelete(item)}
                      >
                        <Trash2 aria-hidden />
                        Xóa
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <RoomFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        room={editing}
      />

      <ConfirmDialog
        open={pendingDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(undefined);
        }}
        title="Xóa phòng học?"
        description={
          pendingDelete
            ? `Phòng "${pendingDelete.code}" sẽ bị xóa khỏi hệ thống. Thao tác này không thể hoàn tác.`
            : undefined
        }
        confirmLabel="Xóa phòng học"
        onConfirm={confirmDelete}
      />

      <ConstraintErrorDialog
        open={blockedIssues.length > 0}
        onOpenChange={(open) => {
          if (!open) setBlockedIssues([]);
        }}
        title="Không thể xóa phòng học"
        description="Hồ sơ đang bị ràng buộc nên dữ liệu chưa thay đổi."
        issues={blockedIssues}
      />
    </ListPageShell>
  );
}
