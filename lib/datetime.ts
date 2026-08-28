/**
 * Date and time formatting for the Vietnamese UI.
 *
 * Storage formats are `yyyy-MM-dd` for dates, `HH:mm` for times and ISO-8601
 * for timestamps; every display format lives here so no screen hand-builds a
 * date string.
 */

import { format, isValid, parseISO } from "date-fns";
import { vi } from "date-fns/locale";

import { WEEKDAY_LABELS, type Weekday } from "@/lib/constants";

const DASH = "–"; // en dash, per the "18:00–19:30" display convention

/** `Date.prototype.getDay()` returns 0 for Sunday, so Sunday leads this table. */
const WEEKDAY_BY_INDEX: readonly Weekday[] = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

/** Parse a stored date or timestamp, or `null` when the value is unusable. */
function toDate(iso: string): Date | null {
  if (!iso) return null;
  const parsed = parseISO(iso);
  return isValid(parsed) ? parsed : null;
}

/** `"2026-09-02"` → `"02/09/2026"`. Returns `""` for a missing/invalid value. */
export function formatDate(iso: string): string {
  const date = toDate(iso);
  return date ? format(date, "dd/MM/yyyy", { locale: vi }) : "";
}

/** `"2026-09-02"` → `"Thứ 4 ngày 02/09/2026"`. */
export function formatDateLong(iso: string): string {
  const date = toDate(iso);
  if (!date) return "";

  const label = WEEKDAY_LABELS[WEEKDAY_BY_INDEX[date.getDay()]];
  return `${label} ngày ${format(date, "dd/MM/yyyy", { locale: vi })}`;
}

/** `("18:00", "19:30")` → `"18:00–19:30"`. */
export function formatTimeRange(start: string, end: string): string {
  return `${start}${DASH}${end}`;
}

/** ISO timestamp → `"02/09/2026 18:00"`. Returns `""` for an invalid value. */
export function formatDateTime(iso: string): string {
  const date = toDate(iso);
  return date ? format(date, "dd/MM/yyyy HH:mm", { locale: vi }) : "";
}

/** Today in `yyyy-MM-dd`, read from the machine's local calendar. */
export function todayIso(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/**
 * Weekday of a stored `yyyy-MM-dd` date.
 * Throws instead of guessing: callers pass persisted data, so an unparsable
 * value is a bug rather than user input.
 */
export function weekdayOf(dateIso: string): Weekday {
  const date = toDate(dateIso);
  if (!date) {
    throw new RangeError(`Invalid date string: "${dateIso}"`);
  }
  return WEEKDAY_BY_INDEX[date.getDay()];
}
