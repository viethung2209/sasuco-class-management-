"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TableHead } from "@/components/ui/table";
import type { SortState } from "@/lib/hooks/use-table-sort";

export function SortableHeader<T extends object>({
  columnKey,
  label,
  sort,
  onToggle,
  className,
}: {
  columnKey: keyof T & string;
  label: string;
  sort: SortState<T>;
  onToggle: (key: keyof T & string) => void;
  className?: string;
}) {
  const isActive = sort.key === columnKey;
  const Icon = !isActive
    ? ChevronsUpDown
    : sort.direction === "asc"
      ? ArrowUp
      : ArrowDown;

  return (
    <TableHead className={className}>
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2"
        onClick={() => onToggle(columnKey)}
        aria-label={`Sắp xếp theo ${label}`}
      >
        {label}
        <Icon aria-hidden />
      </Button>
    </TableHead>
  );
}
