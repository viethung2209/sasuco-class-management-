"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

/**
 * Blocking dialog for constraint violations and schedule conflicts.
 *
 * Uses a dialog rather than a toast because the user has to read every line:
 * the whole list stays on screen, scrolling when it is long.
 */
export function ConstraintErrorDialog({
  open,
  onOpenChange,
  title,
  description,
  issues,
  closeLabel = "Đã hiểu",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  issues: string[];
  closeLabel?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="text-destructive size-5" aria-hidden />
            {title}
          </DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>

        <ScrollArea className="max-h-72 pr-3">
          <ul className="space-y-2">
            {issues.map((issue, index) => (
              <li
                key={`${index}-${issue}`}
                className="border-destructive/40 bg-destructive/5 rounded-md border px-3 py-2 text-sm"
              >
                {issue}
              </li>
            ))}
          </ul>
        </ScrollArea>

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            {closeLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
