# P0-B — Nền chung & phụ thuộc

**Phụ thuộc:** không. **Song song với:** P0-A. **Chặn:** P2-A, P2-B, P2-C, P2-D.

Không import `lib/types.ts` → chạy được ngay cả khi P0-A chưa xong.

## Tệp sở hữu

`package.json` · `vitest.config.ts` · `lib/search.ts` · `lib/datetime.ts` · `lib/constants.ts` · `lib/hooks/**` · `components/shared/**` · `components/layout/**`

## 1. Phụ thuộc (chỉ pha này được sửa `package.json`)

```bash
pnpm add xlsx
pnpm add -D vitest @vitest/coverage-v8
```

Thêm script: `"test": "vitest run"`, `"test:watch": "vitest"`.
`vitest.config.ts`: môi trường `node`, alias `@` → gốc dự án, `include: ["lib/**/*.test.ts"]`.

## 2. `lib/constants.ts`

```ts
export const PAGE_SIZE = 20;
export const WEEKDAY_LABELS: Record<Weekday, string>;   // "Thứ 2" … "Chủ nhật" — dùng union tại chỗ, không import types
```

## 3. `lib/search.ts`

```ts
export function normalizeVi(input: string): string;      // NFD, bỏ dấu, bỏ đ/Đ → d, lowercase, trim
export function matchesQuery(haystack: string[], query: string): boolean;
```

`normalizeVi("Nguyễn")` → `"nguyen"`. Xử lý riêng `đ`/`Đ` vì NFD không tách được.
Kèm test `lib/search.test.ts`: có dấu, không dấu, `đ`, chuỗi rỗng, hoa/thường.

## 4. `lib/datetime.ts`

Dùng `date-fns` + locale `vi`.

```ts
export function formatDate(iso: string): string;         // "02/09/2026"
export function formatDateLong(iso: string): string;     // "Thứ 4 ngày 02/09/2026"
export function formatTimeRange(start: string, end: string): string;  // "18:00–19:30"
export function formatDateTime(iso: string): string;
export function todayIso(): string;                      // "yyyy-MM-dd" theo giờ máy
export function weekdayOf(dateIso: string): Weekday;
```

Định dạng bám [code-standards.md](../../docs/code-standards.md) §3.

## 5. `lib/hooks/`

- `use-search.ts` — nhận danh sách + hàm lấy trường tìm kiếm, dùng `useDeferredValue`, không debounce timer (QĐ-05).
- `use-pagination.ts` — nhận mảng, trả `{ page, setPage, pageItems, totalPages, total }`, `PAGE_SIZE`; tự lùi trang khi danh sách co lại.
- Giữ nguyên `use-table-sort.ts`.

## 6. `components/shared/`

| Tệp | Vai trò |
|---|---|
| `search-input.tsx` | Ô tìm kiếm, icon, nút xóa, lọc theo từng phím gõ |
| `data-table-pagination.tsx` | "Hiển thị 1–20 / 137", nút Trước/Sau, số trang |
| `status-badge.tsx` | Badge trạng thái dùng chung; nhận `{ label, tone }` — **không** import kiểu miền |
| `list-page-shell.tsx` | Khung: tiêu đề + nút chính + hàng bộ lọc + `children` bảng + phân trang |
| `constraint-error-dialog.tsx` | Hiển thị danh sách `string[]` lỗi ràng buộc/xung đột, đọc được hết (business-rules §3.4) |

Giữ nguyên `page-header.tsx`, `empty-state.tsx`, `confirm-dialog.tsx`, `table-skeleton.tsx`, `sortable-header.tsx`.

`components/ui/`: chỉ được thêm bằng `pnpm dlx shadcn@latest add`. Cần thêm: `checkbox`, `popover`, `calendar`, `alert`, `scroll-area`.

## 7. `components/layout/main-nav.tsx`

Điều hướng đầy đủ ngay từ đầu: Tổng quan `/` · Khóa học `/courses` · Học viên `/students` · Nhân sự `/staff` · Phòng học `/rooms` · Báo cáo `/reports`.
Liên kết tới trang chưa tồn tại là chấp nhận được trong lúc P2 chạy.

## Nghiệm thu

- `pnpm test` chạy và `lib/search.test.ts` xanh.
- `pnpm typecheck`, `pnpm lint` sạch.
- `normalizeVi` khớp "nguyen" ↔ "Nguyễn", "da" ↔ "Đà".

## Rủi ro

`package.json` là điểm tranh chấp duy nhất — không nhánh nào khác được `pnpm add`. Cần thư viện mới thì báo về P0-B.
