# Báo cáo P0-B — Nền chung & phụ thuộc

Ngày: 28/08/2026 · Pha: P0-B · Trạng thái: hoàn thành

## 1. Phụ thuộc đã cài

| Gói | Phiên bản | Loại |
|---|---|---|
| `xlsx` | 0.18.5 | dependency |
| `vitest` | 4.1.11 | devDependency |
| `@vitest/coverage-v8` | 4.1.11 | devDependency |
| `react-day-picker` | 10.0.1 | dependency (shadcn `calendar` tự thêm) |

Script mới trong `package.json`: `"test": "vitest run"`, `"test:watch": "vitest"`.

shadcn đã thêm: `components/ui/{checkbox,popover,calendar,alert,scroll-area}.tsx`
(qua `pnpm dlx shadcn@latest add`, không sửa tay).

## 2. Tệp tạo / sửa

| Tệp | Trạng thái |
|---|---|
| `package.json` | sửa — deps + script test |
| `vitest.config.ts` | tạo |
| `lib/search.ts` | tạo |
| `lib/search.test.ts` | tạo — 11 test |
| `lib/constants.ts` | tạo |
| `lib/datetime.ts` | tạo |
| `lib/hooks/use-search.ts` | tạo |
| `lib/hooks/use-pagination.ts` | tạo |
| `components/shared/search-input.tsx` | tạo |
| `components/shared/data-table-pagination.tsx` | tạo |
| `components/shared/status-badge.tsx` | tạo |
| `components/shared/list-page-shell.tsx` | tạo |
| `components/shared/constraint-error-dialog.tsx` | tạo |
| `components/layout/main-nav.tsx` | sửa — 6 mục điều hướng |
| `components/ui/{checkbox,popover,calendar,alert,scroll-area}.tsx` | thêm qua CLI |

Giữ nguyên: `lib/hooks/use-table-sort.ts`, `components/shared/{page-header,empty-state,confirm-dialog,table-skeleton,sortable-header}.tsx`.

## 3. Hợp đồng công khai (4 nhánh P2 dựa vào đây)

### `lib/constants.ts`

```ts
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const PAGE_SIZE = 20;
export const WEEKDAYS: readonly Weekday[];              // mon → sun
export const WEEKDAY_LABELS: Record<Weekday, string>;   // "Thứ 2" … "Chủ nhật"
```

`Weekday` khai báo tại chỗ, khớp nguyên văn union của P0-A trong `lib/types.ts`.
Không import `lib/types.ts`.

### `lib/search.ts`

```ts
export function normalizeVi(input: string): string;
export function matchesQuery(haystack: string[], query: string): boolean;
```

`matchesQuery` với từ khóa rỗng hoặc toàn khoảng trắng trả `true` (khớp tất cả).
Mảng `haystack` rỗng luôn trả `false` với từ khóa không rỗng.

### `lib/datetime.ts`

```ts
export function formatDate(iso: string): string;        // "02/09/2026" · "" nếu không hợp lệ
export function formatDateLong(iso: string): string;    // "Thứ 4 ngày 02/09/2026"
export function formatTimeRange(start: string, end: string): string;  // "18:00–19:30"
export function formatDateTime(iso: string): string;    // "02/09/2026 18:00"
export function todayIso(): string;                     // "yyyy-MM-dd" giờ máy
export function weekdayOf(dateIso: string): Weekday;    // ném RangeError nếu chuỗi hỏng
```

Bốn hàm `format*` trả `""` khi chuỗi rỗng hoặc không parse được — an toàn để render thẳng.
`weekdayOf` ném `RangeError` vì đầu vào là dữ liệu đã lưu, chuỗi hỏng là lỗi lập trình.

### `lib/hooks/use-search.ts`

```ts
export type UseSearchResult<T> = {
  query: string;
  setQuery: (value: string) => void;
  deferredQuery: string;
  results: T[];
  isPending: boolean;
};

export function useSearch<T>(
  items: T[],
  getFields: (item: T) => string[],
  initialQuery?: string
): UseSearchResult<T>;
```

Dùng `useDeferredValue`, không debounce timer.
**Bắt buộc:** bọc `getFields` trong `useCallback`, nếu không bộ lọc chạy lại mọi lần render.

### `lib/hooks/use-pagination.ts`

```ts
export type UsePaginationResult<T> = {
  page: number;          // đã kẹp trong [1, totalPages]
  setPage: (page: number) => void;
  pageItems: T[];
  totalPages: number;    // tối thiểu 1
  total: number;
  from: number;          // chỉ số 1-based dòng đầu, 0 khi rỗng
  to: number;            // chỉ số 1-based dòng cuối, 0 khi rỗng
};

export function usePagination<T>(items: T[], resetKey?: unknown): UsePaginationResult<T>;
```

Kẹp trang ngay trong render (không dùng effect) nên danh sách co lại không hiện trang trống.
Truyền `resetKey` — thường là `query` ghép các bộ lọc đang bật — để tự về trang 1 khi đổi bộ lọc.

### `components/shared/search-input.tsx`

```tsx
<SearchInput
  value={string}
  onChange={(value: string) => void}
  placeholder?={string}   // mặc định "Tìm kiếm..."
  label?={string}         // aria-label, mặc định "Tìm kiếm"
  className?={string}
/>
```

### `components/shared/data-table-pagination.tsx`

```tsx
<DataTablePagination
  page={number}
  totalPages={number}
  total={number}
  from={number}
  to={number}
  onPageChange={(page: number) => void}
  className?={string}
/>
```

Trả `null` khi `total === 0`. Ẩn dãy nút khi chỉ có 1 trang, vẫn hiện dòng đếm
`Hiển thị {from}–{to} trong {total} kết quả`. Rót thẳng kết quả `usePagination` vào.

### `components/shared/status-badge.tsx`

```tsx
export type StatusTone =
  | "success"   // Hoạt động, Đang diễn ra
  | "info"      // Đang tuyển sinh
  | "neutral"   // Đã hoàn thành
  | "muted"     // Tạm ngừng
  | "outline"   // Nháp
  | "danger";   // Đã hủy

<StatusBadge label={string} tone={StatusTone} className?={string} />
```

Không import kiểu miền. Mỗi nhánh tự ánh xạ trạng thái của mình sang `tone`.

### `components/shared/list-page-shell.tsx`

```tsx
<ListPageShell
  title={string}
  description?={string}
  action?={ReactNode}       // nút chính, ví dụ "Thêm học viên"
  filters?={ReactNode}      // ô tìm kiếm + dropdown lọc
  pagination?={ReactNode}   // thường là <DataTablePagination />
>
  {children}                {/* bảng, skeleton hoặc trạng thái rỗng */}
</ListPageShell>
```

Server Component (không có `"use client"`). Vùng `children` đã bọc `overflow-x-auto`.

### `components/shared/constraint-error-dialog.tsx`

```tsx
<ConstraintErrorDialog
  open={boolean}
  onOpenChange={(open: boolean) => void}
  title={string}
  description?={string}
  issues={string[]}
  closeLabel?={string}      // mặc định "Đã hiểu"
/>
```

Hiển thị **toàn bộ** danh sách trong `ScrollArea`, không cắt còn 5 dòng.

### `components/layout/main-nav.tsx`

Tổng quan `/` · Khóa học `/courses` · Học viên `/students` · Nhân sự `/staff` ·
Phòng học `/rooms` · Báo cáo `/reports`.

## 4. Sai lệch so với đặc tả

| Sai lệch | Lý do |
|---|---|
| `usePagination` trả thêm `from` / `to` | Dòng đếm "Hiển thị 1–20 trong 87 kết quả" cần hai số này; tính một chỗ thay vì lặp lại ở cả 4 nhánh P2 |
| `usePagination` nhận thêm `resetKey` | Quy tắc "đổi bộ lọc thì về trang 1" (design-guidelines §2); để mỗi nhánh tự viết effect sẽ dễ sót |
| `useSearch` trả thêm `deferredQuery` / `isPending` | Trạng thái rỗng phải trích đúng từ khóa đã lọc (`Không tìm thấy kết quả cho "..."`), không phải từ khóa đang gõ |
| `lib/constants.ts` xuất thêm `WEEKDAYS` | Thứ tự tuần bắt đầu từ Thứ 2, dùng chung cho form chọn lịch và bảng lịch |
| `formatDateLong` trả `"Thứ 4 ngày 02/09/2026"` thay vì `EEEE, dd/MM/yyyy` của code-standards §4 | Bám phase-0b và mẫu thông báo xung đột ở business-rules §3.4, đồng thời dùng lại nhãn `WEEKDAY_LABELS` cho nhất quán thuật ngữ |
| `StatusBadge` tone `success` / `info` dùng lớp màu Tailwind trực tiếp | `components/ui/badge.tsx` chỉ có `default/secondary/destructive/outline/ghost/link`, không có biến thể xanh lá / xanh dương; không được sửa tay `components/ui/` |

## 5. Cổng chất lượng

| Cổng | Kết quả |
|---|---|
| `pnpm test` | XANH — 1 tệp, 11 test |
| `pnpm lint` | SẠCH |
| `pnpm typecheck` | Còn lỗi, **không lỗi nào nằm trong tệp của P0-B** |

Lỗi `typecheck` nằm ở `components/classes/**`, `components/students/**`,
`components/dashboard/**` — mã cũ tham chiếu `@/lib/schemas/class-schema`,
`@/lib/store/selectors`, `ClassRecord`, `addClass`… mà P0-A đang viết lại.
Không sửa vì ngoài phạm vi sở hữu.

Cảnh báo phụ khi chạy `vitest`: Vite báo `vitest.config.ts` dùng cú pháp ESM trong tệp nạp
kiểu CommonJS. Chỉ là cảnh báo tương thích tương lai, không ảnh hưởng kết quả test.

## 6. Yêu cầu đổi hợp đồng

Không có.

---

Status: DONE
Summary: Đã cài xlsx + vitest, thêm 5 component shadcn, dựng `lib/{search,datetime,constants}`, hai hook dùng chung, 5 component `components/shared/` và điều hướng 6 mục; `pnpm test` và `pnpm lint` sạch.
Concerns/Blockers: `pnpm typecheck` còn lỗi ở `components/{classes,students,dashboard}/**` do P0-A đang viết lại `lib/types.ts` và store — ngoài phạm vi P0-B. Thư mục `components/classes/**` hiện không có chủ sở hữu trong bảng §3 của README, cần chỉ định nhánh xóa/thay thế.
