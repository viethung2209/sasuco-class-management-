# Chuẩn mã nguồn

## 1. Ngăn xếp công nghệ

| Thành phần | Lựa chọn |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 |
| Ngôn ngữ | TypeScript, `strict` |
| Trạng thái | Zustand 5 + middleware `persist` |
| Lưu trữ | IndexedDB qua `idb-keyval` |
| Form | react-hook-form + `@hookform/resolvers` |
| Validate | Zod 4 |
| Giao diện | Tailwind CSS 4 + shadcn/ui (`radix-nova`) |
| Icon | lucide-react |
| Thông báo | sonner |
| Ngày giờ | date-fns (locale `vi`) |
| Xuất Excel | SheetJS (`xlsx`), nạp động |
| Quản lý gói | pnpm |

> Next.js 16 có thay đổi phá vỡ so với các bản trước. Đọc tài liệu trong
> `node_modules/next/dist/docs/` trước khi viết mã liên quan tới API framework.

## 2. Quy ước đặt tên

| Đối tượng | Quy ước | Ví dụ |
|---|---|---|
| Tệp và thư mục | kebab-case | `course-form-dialog.tsx`, `teacher-schedule.ts` |
| Component React | PascalCase | `CourseFormDialog` |
| Hook | `use` + camelCase | `useTableSort`, `usePagination` |
| Kiểu, interface | PascalCase | `Course`, `ConflictIssue` |
| Hằng số module | SCREAMING_SNAKE_CASE | `PAGE_SIZE`, `WEEKDAY_LABELS` |
| Zod schema | camelCase + `Schema` | `courseFormSchema` |
| Selector | `select` + PascalCase | `selectActiveCourses` |

Tên trong mã nguồn dùng **tiếng Anh**; tên hiển thị cho người dùng dùng **tiếng Việt**.
Không đặt tên biến tiếng Việt không dấu (`danhSachHocVien`).

## 3. Ngôn ngữ giao diện

Ràng buộc C4: mọi thứ người dùng nhìn thấy đều bằng tiếng Việt có dấu.

- Nhãn trường, tiêu đề cột, nút bấm, tiêu đề dialog, trạng thái rỗng, toast, thông báo lỗi.
- Chuỗi hiển thị đặt cạnh nơi dùng, hoặc trong bảng nhãn dùng chung khi lặp lại nhiều chỗ
  (`WEEKDAY_LABELS`, `COURSE_STATUS_LABELS`, `PROFILE_STATUS_LABELS`).
- Thông điệp lỗi zod viết ngay trong schema, không để mặc định tiếng Anh của zod.
- Không dùng thư viện i18n — hệ thống chỉ một ngôn ngữ.

**Từ điển thuật ngữ bắt buộc dùng thống nhất**

| Khái niệm | Nhãn chuẩn |
|---|---|
| Staff | Nhân sự |
| Teacher | Giảng viên |
| Room | Phòng học |
| Student | Học viên |
| Course | Khóa học |
| Session | Buổi học |
| Enrollment | Đăng ký |
| Capacity | Sức chứa |
| min/maxStudents | Sĩ số tối thiểu / tối đa |
| active / suspended | Hoạt động / Tạm ngừng |
| draft / open / running / completed / cancelled | Nháp / Đang tuyển sinh / Đang diễn ra / Đã hoàn thành / Đã hủy |
| scheduled / cancelled (buổi học) | Đã xếp lịch / Đã hủy |
| Enrollment active / cancelled | Đang theo học / Đã hủy đăng ký |

## 4. Định dạng ngày giờ

| Ngữ cảnh | Định dạng |
|---|---|
| Lưu trữ ngày | `yyyy-MM-dd` |
| Lưu trữ mốc thời gian | ISO 8601 (`createdAt`, `updatedAt`) |
| Lưu trữ giờ | `HH:mm` 24 giờ |
| Hiển thị ngày | `dd/MM/yyyy` |
| Hiển thị ngày có thứ | `Thứ 4 ngày 02/09/2026` — nhãn thứ lấy từ `WEEKDAY_LABELS`, ngày theo `dd/MM/yyyy` |
| Hiển thị khung giờ | `18:00–19:30` (gạch nối dài) |
| Ô nhập | `<input type="date">`, `<input type="time">` |

Nhãn thứ **không** dùng `EEEE` của date-fns: mẫu thông báo bắt buộc ở
[business-rules.md](./business-rules.md) §3.4 viết "Thứ 4 ngày 02/09/2026", trong khi `EEEE`
locale `vi` cho "thứ tư". `formatDateLong` trong `lib/datetime.ts` là nơi duy nhất dựng chuỗi này.

Dùng `date-fns` với locale `vi`. Không tự nối chuỗi ngày bằng tay.
Không dùng `new Date("dd/MM/yyyy")`.

## 5. Zod & form

- Mỗi thực thể có một tệp schema trong `lib/schemas/`, xuất kèm `type XxxFormValues` và `emptyXxxForm`.
- Trường tùy chọn dạng chuỗi mô hình hóa là `"" | value`, không phải `undefined`, để
  react-hook-form giữ input luôn ở chế độ controlled.
- Ràng buộc giữa nhiều trường dùng `.refine()` với `path` trỏ đúng trường để lỗi hiện đúng chỗ.
- Ràng buộc cần nhìn dữ liệu khác (mã trùng, xung đột lịch) **không** đặt trong zod —
  đặt ở `lib/domain/` và trả lỗi về form bằng `setError`.
- Form gửi đi bằng `handleSubmit`; kết quả action trả về kiểu `Result` tường minh:

```ts
type Result<E> = { ok: true } | { ok: false; issues: E[] };
```

Không ném exception cho lỗi nghiệp vụ.

## 6. Store

- Mỗi thực thể một slice trong `lib/store/`, gộp trong `app-store.ts`.
- Component đọc dữ liệu **chỉ qua selector**, mỗi lần gọi `useAppStore` lấy một mảnh nguyên tử.
  Không lấy cả object rồi destructure — sẽ render lại thừa.
- Selector dẫn xuất tốn kém (lọc, gộp nhóm) đặt trong `lib/store/selectors.ts` và ghi nhớ ở
  phía component bằng `useMemo`.
- Action ghi dữ liệu phải gọi `lib/domain` kiểm tra trước, và không được ghi một phần khi thất bại.
- `updatedAt` cập nhật ở mọi thao tác sửa.

## 7. Server và Client Component

- Mặc định là Server Component. Chỉ thêm `"use client"` khi cần store, state, hoặc sự kiện.
- Đẩy ranh giới `"use client"` xuống càng sâu càng tốt: trang giữ phần vỏ ở server,
  chỉ phần bảng/form là client.
- Không đọc `window`, `localStorage`, `crypto.randomUUID()` ở thân Server Component.
- Trước khi `hydrated === true`, hiển thị skeleton chứ không hiển thị trạng thái rỗng.

## 8. Mô-đun hóa

- Tệp component vượt ~250 dòng thì tách: khối bảng, khối bộ lọc, dialog thành tệp riêng.
- Kiểm tra thành phần dùng chung trong `components/shared/` và `lib/hooks/` trước khi viết mới.
- Không tạo lớp trừu tượng cho một chỗ dùng duy nhất.
- Không sửa tay tệp trong `components/ui/` — thêm bằng CLI shadcn.

## 9. Bình luận mã

Bình luận giải thích **vì sao**, không mô tả lại **cái gì**. Bắt buộc có bình luận ở:
luật nghiệp vụ không hiển nhiên, lý do so sánh chuỗi giờ, lý do `skipHydration`,
mọi chỗ cố tình lệch khỏi cách làm thông thường. Viết bằng tiếng Anh, ngắn.

Không đặt mã kế hoạch, số hiệu giai đoạn hay mã phát hiện audit vào bình luận,
tên test hay thông điệp commit.

## 10. Cổng chất lượng

```bash
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint
pnpm build       # next build
```

Cả ba phải sạch trước khi coi một hạng mục là xong.
Không tắt quy tắc lint, không dùng `any`, không dùng `@ts-ignore` để né lỗi kiểu.
Không che giấu lỗi kiểm thử hay lỗi biên dịch.

## 11. Git

- Conventional commits, không nhắc tới AI trong thông điệp.
- Không commit bí mật, tệp `.env`, token.
- Khối `nextjs-agent-rules` trong `AGENTS.md` do `next dev` tự sinh — commit kèm thay đổi
  để cây làm việc sạch, không xóa khỏi diff.
