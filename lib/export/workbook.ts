/**
 * Excel workbook generation.
 *
 * SheetJS is loaded with a dynamic `import()` inside `downloadWorkbook` so the
 * library never lands in the first-load bundle (QĐ-04). Do not add a top-level
 * `import ... from "xlsx"` to this file.
 */

import { format } from "date-fns";

/** One worksheet: an optional title line, a header row, then data rows. */
export type SheetSpec = {
  /** ASCII, ≤ 31 characters after sanitising; Excel rejects `[]:*?/\`. */
  name: string;
  columns: { header: string; key: string; width: number }[];
  /** Keyed by `columns[].key`; a missing key renders as an empty cell. */
  rows: Record<string, string | number>[];
  /** Bold line placed above the table, used for report metadata. */
  title?: string;
};

/** Characters Excel forbids in a sheet name. */
const FORBIDDEN_SHEET_CHARS = /[[\]:*?/\\]/g;
const MAX_SHEET_NAME_LENGTH = 31;
const FALLBACK_SHEET_NAME = "Bao cao";

/** Make a sheet name Excel accepts: no forbidden characters, ≤ 31 characters. */
export function sanitizeSheetName(name: string): string {
  const cleaned = name
    .replace(FORBIDDEN_SHEET_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SHEET_NAME_LENGTH)
    .trim();

  return cleaned === "" ? FALLBACK_SHEET_NAME : cleaned;
}

/**
 * `"danh-sach-hoc-vien_KH-01"` → `"danh-sach-hoc-vien_KH-01_20260828.xlsx"`.
 *
 * Callers build the name once so the toast shows exactly the file that was
 * written.
 */
export function timestampedFileName(base: string): string {
  return `${base}_${format(new Date(), "yyyyMMdd")}.xlsx`;
}

/** True when at least one sheet carries a data row. */
export function hasRows(sheets: SheetSpec[]): boolean {
  return sheets.some((sheet) => sheet.rows.length > 0);
}

/**
 * Build the workbook and hand it to the browser as a download.
 *
 * Throws when there is nothing to write: an empty file is worse than an error
 * message, so callers must check `hasRows` and report to the user first.
 */
export async function downloadWorkbook(
  fileName: string,
  sheets: SheetSpec[]
): Promise<void> {
  if (!hasRows(sheets)) {
    throw new Error("Không có dữ liệu để xuất file.");
  }

  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  for (const sheet of sheets) {
    const matrix: (string | number)[][] = [];
    if (sheet.title) {
      matrix.push([sheet.title]);
      matrix.push([]);
    }

    const headerRowIndex = matrix.length;
    matrix.push(sheet.columns.map((column) => column.header));

    for (const row of sheet.rows) {
      matrix.push(sheet.columns.map((column) => row[column.key] ?? ""));
    }

    const worksheet = XLSX.utils.aoa_to_sheet(matrix);
    worksheet["!cols"] = sheet.columns.map((column) => ({ wch: column.width }));

    // The community build of SheetJS drops cell styles when writing .xlsx, so
    // the bold flag only takes effect for a styled build. It is set anyway
    // because it costs nothing and is the documented convention. Frozen header
    // rows are unavailable for the same reason: `write_ws_xml_sheetviews` emits
    // a bare <sheetView> and never reads a freeze/pane hint off the worksheet.
    boldenRow(worksheet, headerRowIndex, sheet.columns.length, XLSX);
    if (sheet.title) boldenRow(worksheet, 0, 1, XLSX);

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      uniqueSheetName(sanitizeSheetName(sheet.name), usedNames)
    );
  }

  XLSX.writeFile(workbook, fileName, { compression: true });
}

type XlsxModule = typeof import("xlsx");

function boldenRow(
  worksheet: import("xlsx").WorkSheet,
  rowIndex: number,
  columnCount: number,
  XLSX: XlsxModule
): void {
  for (let column = 0; column < columnCount; column += 1) {
    const address = XLSX.utils.encode_cell({ r: rowIndex, c: column });
    const cell = worksheet[address];
    if (cell) cell.s = { font: { bold: true } };
  }
}

/** Excel refuses duplicate sheet names; suffix them instead of failing. */
function uniqueSheetName(name: string, used: Set<string>): string {
  let candidate = name;
  let suffix = 2;

  while (used.has(candidate)) {
    const tail = ` (${suffix})`;
    candidate = `${name.slice(0, MAX_SHEET_NAME_LENGTH - tail.length)}${tail}`;
    suffix += 1;
  }

  used.add(candidate);
  return candidate;
}
