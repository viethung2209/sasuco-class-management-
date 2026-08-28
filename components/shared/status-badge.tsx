import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Visual tone of a status badge. Deliberately generic: each feature maps its
 * own domain status to a tone, so this component imports no domain types.
 */
export type StatusTone =
  | "success" // hoạt động, đang diễn ra
  | "info" // đang tuyển sinh
  | "neutral" // đã hoàn thành
  | "muted" // tạm ngừng
  | "outline" // nháp
  | "danger"; // đã hủy

const TONE_CLASS: Record<StatusTone, string> = {
  success:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  info: "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  neutral: "",
  muted: "text-muted-foreground",
  outline: "",
  danger: "",
};

const TONE_VARIANT: Record<StatusTone, "secondary" | "outline" | "destructive"> =
  {
    success: "secondary",
    info: "secondary",
    neutral: "secondary",
    muted: "secondary",
    outline: "outline",
    danger: "destructive",
  };

/**
 * Status pill. Colour is never the only signal — the label always shows.
 */
export function StatusBadge({
  label,
  tone,
  className,
}: {
  label: string;
  tone: StatusTone;
  className?: string;
}) {
  return (
    <Badge
      variant={TONE_VARIANT[tone]}
      className={cn(TONE_CLASS[tone], className)}
    >
      {label}
    </Badge>
  );
}
