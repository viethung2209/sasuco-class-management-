/**
 * Shared UI constants.
 *
 * `Weekday` is redeclared locally instead of imported from `lib/types` so this
 * module stays free of domain dependencies. It must stay structurally
 * identical to the domain `Weekday` union.
 */

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

/** Rows per page for every long list in the app. */
export const PAGE_SIZE = 20;

/** Week order used by every picker and schedule table: Monday first. */
export const WEEKDAYS: readonly Weekday[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: "Thứ 2",
  tue: "Thứ 3",
  wed: "Thứ 4",
  thu: "Thứ 5",
  fri: "Thứ 6",
  sat: "Thứ 7",
  sun: "Chủ nhật",
};
