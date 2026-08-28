# P2-C — Xuất báo cáo Excel

**Phụ thuộc:** P0-A (kiểu), P0-B (`xlsx`, `datetime`). **Song song với:** mọi P1/P2. **Nghiệm thu CN6.**

Nhánh nhỏ, gần như độc lập hoàn toàn — chỉ đọc dữ liệu, không ghi.

## Tệp sở hữu

`lib/export/workbook.ts` · `lib/export/course-roster.ts` · `lib/export/teacher-schedule.ts` ·
`app/reports/**` · `components/reports/**`

## 1. `workbook.ts`

```ts
export type SheetSpec = {
  name: string;
  columns: { header: string; key: string; width: number }[];
  rows: Record<string, string | number>[];
  title?: string;                 // dòng tiêu đề in đậm phía trên bảng
};
export async function downloadWorkbook(fileName: string, sheets: SheetSpec[]): Promise<void>;
```

- `xlsx` nạp động: `const XLSX = await import("xlsx")` bên trong `downloadWorkbook` — **không** import ở đầu tệp (QĐ-04).
- Đặt `!cols` theo `width`, in đậm hàng tiêu đề.
- Tên sheet ≤ 31 ký tự, bỏ ký tự Excel cấm `[]:*?/\`.
- Tên tệp có dấu thời gian: `danh-sach-hoc-vien_KH-01_20260828.xlsx`.

## 2. `course-roster.ts`

```ts
export function buildCourseRoster(s: DomainSnapshot, courseId: string): SheetSpec[];
```

Dòng tiêu đề: mã + tên khóa, kỹ năng, giảng viên, phòng, thời gian, sĩ số.
Cột: STT · Mã HV · Họ tên · Ngày sinh · Điện thoại · Email · Ngày đăng ký · Trạng thái đăng ký.
Gồm cả đăng ký `cancelled` với nhãn rõ ràng.

## 3. `teacher-schedule.ts`

```ts
export function buildTeacherSchedule(s: DomainSnapshot, teacherId: string,
  fromIso: string, toIso: string): SheetSpec[];
```

Cột: Ngày · Thứ · Giờ · Mã khóa · Tên khóa · Phòng · Trạng thái buổi. Sắp theo `(date, startTime)`.
Chỉ lấy buổi trong khoảng, gồm cả `cancelled` với nhãn.

## 4. `app/reports/page.tsx`

Hai khối form:

- **Danh sách học viên theo khóa** — chọn khóa → nút Xuất Excel.
- **Lịch dạy giảng viên** — chọn giảng viên + khoảng ngày (mặc định 30 ngày tới) → nút Xuất Excel.

Trạng thái nút: đang xuất → disable + spinner. Xuất xong → toast. Không có dữ liệu → thông báo, không tạo tệp rỗng.

## 5. Nút xuất tại chỗ

Component `components/reports/export-button.tsx` dùng lại ở:

- Chi tiết khóa (`app/courses/[courseId]`) — do **P2-B** gắn vào, P2-C chỉ cung cấp component.
- Chi tiết/danh sách nhân sự — do **P2-A** gắn vào.

P2-C giao component đúng chữ ký sau, thông báo trước cho hai nhánh kia:

```tsx
export function ExportButton(props: {
  label: string;
  fileName: string;
  build: (s: DomainSnapshot) => SheetSpec[];
}): JSX.Element;
```

## Nghiệm thu

- Cả hai tệp mở đúng trong Excel locale tiếng Việt: không lỗi font, không dồn cột, độ rộng đọc được.
- `xlsx` **không** nằm trong bundle lần tải đầu — kiểm bằng `pnpm build`, xác nhận `xlsx` ở chunk riêng.
- `pnpm typecheck`, `pnpm lint` sạch.

## Rủi ro

Vô tình `import * as XLSX from "xlsx"` ở đầu tệp làm hỏng mục tiêu nạp động → chỉ import bên trong hàm.
