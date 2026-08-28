# P2-C — Xuất báo cáo Excel

Đã chỉnh theo chốt của điều phối: `docs/design-guidelines.md` §8 là chuẩn cao hơn đặc tả pha.

## Tệp tạo mới

| Tệp | Nội dung |
|---|---|
| `lib/export/workbook.ts` | `SheetSpec`, `downloadWorkbook`, `sanitizeSheetName`, `timestampedFileName`, `hasRows` |
| `lib/export/course-roster.ts` | `buildCourseRoster`, `courseRosterFileName` |
| `lib/export/teacher-schedule.ts` | `buildTeacherSchedule`, `teacherScheduleFileName` |
| `components/reports/export-button.tsx` | `ExportButton` |
| `components/reports/reports-view.tsx` | View `"use client"` — hai khối form |
| `app/reports/page.tsx` | Server Component mỏng, `metadata.title = "Báo cáo"` |

Không sửa tệp nào ngoài phạm vi sở hữu.

## Cột báo cáo — đã khớp §8

**Báo cáo 1 — `Danh sach hoc vien`** (9 cột, đúng §8)
`STT | Mã HV | Họ và tên | Ngày sinh | Số điện thoại | Email | Ngày đăng ký | Trạng thái | Ghi chú`

- `Ghi chú` lấy từ `student.note` — `Enrollment` không có trường ghi chú nào trong `lib/types.ts`.
- Tên tệp: `danh-sach-hoc-vien_{mã khóa}_{yyyyMMdd}.xlsx`.
- Sắp xếp: đăng ký `active` trước, sau đó theo tên tiếng Việt (`localeCompare(…, "vi")`).
  Đăng ký `cancelled` vẫn có mặt, nhãn `Đã hủy đăng ký`.

**Báo cáo 2 — `Lich day`** (10 cột §8 + 1 cột bổ sung)
`STT | Ngày | Thứ | Bắt đầu | Kết thúc | Khóa học | Kỹ năng | Phòng học | Sĩ số | Trạng thái khóa | Trạng thái buổi`

- `Bắt đầu` / `Kết thúc` đã tách thành hai cột `HH:mm` riêng biệt như yêu cầu.
- `Sĩ số` = số đăng ký `active` của khóa `/ maxStudents` (`12/20 chỗ`), đếm một lượt qua
  `enrollments` chứ không lọc lại theo từng dòng.
- `Trạng thái khóa` dùng `COURSE_STATUS_LABELS` của `lib/schemas/course-schema.ts` (chỉ đọc).
- **Cột bổ sung `Trạng thái buổi`**: §8 không liệt kê, nhưng cả đặc tả pha lẫn quy tắc giữ dữ liệu
  đã hủy đều đòi buổi `cancelled` phải có nhãn rõ. Nếu bỏ cột này thì một buổi đã hủy trông y hệt
  buổi còn hiệu lực — mất thông tin. Chọn giữ cột và báo cáo lại thay vì âm thầm bỏ nhãn.
  Nếu điều phối muốn đúng 10 cột, xóa một dòng trong mảng `COLUMNS` là xong.
- Tên tệp: `lich-day_{mã nhân sự}_{yyyyMMdd}.xlsx`.
- Sắp theo `(date, startTime)`; chỉ lấy buổi trong khoảng, hai mốc `yyyy-MM-dd` so sánh chuỗi.

## Xác nhận các quy ước §8 khác

| Quy ước §8 | Trạng thái |
|---|---|
| Khối metadata đầu sheet | Có — dòng `title` in trên bảng: mã + tên khóa, kỹ năng, giảng viên, phòng, thời gian, sĩ số (báo cáo 1); giảng viên, kỳ báo cáo, tổng số buổi (báo cáo 2) |
| Ngày ghi dạng chuỗi `dd/MM/yyyy` | Có — qua `formatDate`, ghi ra ô kiểu chuỗi nên không lệch theo locale máy |
| Giờ dạng `HH:mm` | Có — lấy nguyên chuỗi lưu trữ, không ép kiểu ngày giờ |
| Tên sheet không dấu, ≤ 31 ký tự, không chứa `[]:*?/\` | Có — `Danh sach hoc vien`, `Lich day`; `sanitizeSheetName` cắt độ dài và lọc ký tự cấm |
| Độ rộng cột đặt tường minh | Có — `!cols` theo `width` từng cột, bản cộng đồng hỗ trợ thật |
| Không tạo tệp rỗng | Có — builder trả `[]`, `hasRows()` chặn, `downloadWorkbook` ném lỗi nếu vẫn bị gọi |

## Chữ ký `ExportButton` (chốt cho P3)

```tsx
export function ExportButton(props: {
  label: string;
  fileName: string; // TÊN GỐC, không đuôi, không dấu ngày: "danh-sach-hoc-vien_KH-01"
  build: (s: DomainSnapshot) => SheetSpec[];
}): React.ReactElement;
```

Nút tự gọi `timestampedFileName()` để thêm `_yyyyMMdd.xlsx`, nên toast hiện đúng tên tệp đã ghi.
Dùng kèm `courseRosterFileName(course.code)` / `teacherScheduleFileName(staff.code)`.

```tsx
<ExportButton
  label="Xuất Excel"
  fileName={courseRosterFileName(course.code)}
  build={(s) => buildCourseRoster(s, course.id)}
/>
```

Hành vi: đang xuất → disable + spinner + nhãn `Đang tạo file...`; `build` trả rỗng → toast cảnh báo
`Không có dữ liệu để xuất file.` và KHÔNG tạo tệp; lỗi → toast lỗi + `console.error`.
Ảnh chụp dữ liệu đọc bằng `selectSnapshot(useAppStore.getState())` trong handler, không subscribe.

## Xác minh nạp động

- `grep -n 'from "xlsx"' lib/export/*.ts` → chỉ khớp dòng chú thích `workbook.ts:6`, không có import tĩnh.
- `xlsx` chỉ xuất hiện tại `await import("xlsx")` trong thân `downloadWorkbook` và ở vị trí kiểu
  `typeof import("xlsx")` (bị xóa khi phát mã).
- `pnpm build` → `✓ Compiled successfully`, route `/reports` prerender tĩnh bình thường.
  Không kiểm được tên chunk vì `.next/` bị hook chặn đọc; bằng chứng ở mức mã nguồn là đủ chắc.

## Cổng chất lượng

- `pnpm lint`: sạch toàn dự án (không còn lỗi ở nhánh khác).
- `pnpm typecheck`: sạch.
- `pnpm build`: xanh, 9 trang tĩnh, có `/reports`.

## Giới hạn của SheetJS bản cộng đồng (có bằng chứng)

1. **In đậm hàng tiêu đề: KHÔNG có hiệu lực.** Bản cộng đồng bỏ style ô khi ghi `.xlsx`.
   Vẫn đặt `cell.s = { font: { bold: true } }` cho dòng title và hàng tiêu đề, kèm chú thích trong mã,
   để có tác dụng ngay nếu sau này đổi sang bản có style.
2. **Cố định dòng tiêu đề: KHÔNG cài đặt được, trái với giả định trong chỉ đạo.**
   Đã tra thẳng thư viện đã cài: `node_modules/xlsx/xlsx.mjs:14846-14851`,
   `write_ws_xml_sheetviews()` luôn ghi ra `<sheetView workbookViewId="0"/>` trần, không đọc bất kỳ
   gợi ý `!freeze`/pane nào từ worksheet, và toàn tệp không có mã ghi thẻ `<pane>`
   (`grep -n "freeze|topLeftCell|xSplit"` chỉ khớp một nhánh **đọc** `.xls` ở dòng 17828).
   Nghĩa là đặt `ws["!freeze"]` sẽ bị bỏ qua âm thầm — đó là mã chết giả vờ đáp ứng yêu cầu, nên
   không đưa vào. Đã ghi giới hạn này thành chú thích tại chỗ trong `workbook.ts`.
   Muốn có freeze + bold thật thì phải đổi thư viện (`xlsx-js-style`), tức sửa `package.json` —
   ngoài phạm vi sở hữu của P2-C.

## Sai lệch khác

- `downloadWorkbook` **ném lỗi** khi không có dữ liệu thay vì im lặng, để không bao giờ sinh tệp rỗng
  dù người gọi quên kiểm tra; `hasRows()` được xuất ra cho người gọi kiểm tra trước.
- Không dùng barrel `@/lib/store/selectors`: view đọc `state.courses` / `state.staff` /
  `state.hydrated` trực tiếp, ảnh chụp lấy từ `lib/store/selectors/snapshot.ts`.
- Chọn khoảng ngày bằng hai `<input type="date">` có ràng buộc `min`/`max` chéo nhau,
  mặc định hôm nay → +30 ngày.

## Câu hỏi chưa giải quyết

1. Giữ cột thứ 11 `Trạng thái buổi` ở báo cáo lịch dạy (khuyến nghị giữ), hay cắt cho đúng 10 cột §8
   và chấp nhận buổi đã hủy không có nhãn?
2. `Ghi chú` ở báo cáo danh sách học viên đang lấy `student.note`. Nếu ý định là ghi chú riêng của
   lần đăng ký thì `Enrollment` phải thêm trường — việc đó thuộc `lib/types.ts`, ngoài phạm vi P2-C.
3. Có chấp nhận vĩnh viễn việc không in đậm và không cố định được dòng tiêu đề (giới hạn bản cộng
   đồng), hay P4 sẽ đổi sang `xlsx-js-style`? Nếu chấp nhận, nên sửa `docs/design-guidelines.md` §8
   để tài liệu không hứa điều thư viện không làm được.

Status: DONE_WITH_CONCERNS
Summary: Tầng xuất Excel đã khớp `docs/design-guidelines.md` §8 (9 cột danh sách học viên, cột `Bắt đầu`/`Kết thúc` tách riêng cùng `STT`/`Kỹ năng`/`Sĩ số`/`Trạng thái khóa` cho lịch dạy); `pnpm lint`, `pnpm typecheck`, `pnpm build` đều xanh.
Concerns/Blockers: Yêu cầu "cố định dòng tiêu đề" KHÔNG cài đặt được — `xlsx` bản cộng đồng không ghi thẻ `<pane>` (`node_modules/xlsx/xlsx.mjs:14846-14851`), nên không thêm mã chết giả vờ đáp ứng. In đậm cũng vô hiệu vì cùng lý do. Đã thêm cột thứ 11 `Trạng thái buổi` ngoài §8 để buổi đã hủy không mất nhãn — chờ điều phối chốt.
