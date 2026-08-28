# Rà soát chất lượng mã — bàn giao SASUCO (26-08-28)

Phạm vi: `lib/domain/**`, `lib/store/**`, `lib/hooks/**`, `lib/schemas/**`, `lib/search.ts`,
`components/**` (trừ `components/ui/`), `app/**`. Chế độ CHỈ ĐỌC — không sửa tệp nào.

Tổng: **1 Nghiêm trọng · 0 Cao · 4 Trung bình · 3 Thấp**.

---

## Nghiêm trọng

### N1. `applyLifecycleChanges` bỏ rơi chuỗi chuyển trạng thái hai bước — khóa kẹt ở `open` vĩnh viễn

`lib/store/courses-slice.ts:253-273`

```ts
const byCourseId = new Map(changes.map((change) => [change.courseId, change]));
set((state) => ({
  courses: state.courses.map((course) => {
    const change = byCourseId.get(course.id);
    if (!change || change.from !== course.status) return course;   // ← rơi vào đây
```

`evaluateCourseLifecycle` (`lib/domain/lifecycle.ts:160-185`, có test tại
`lib/domain/lifecycle.test.ts:347`) cố ý trả về **hai** thay đổi cho một khóa có toàn bộ lịch
đã qua: `{from:"open",to:"running"}` rồi `{from:"running",to:"completed"}`.
`new Map(...)` giữ **phần tử cuối** cho mỗi `courseId`, nên chỉ còn `{from:"running"}`; so với
`course.status === "open"` thì không khớp → **không áp dụng bước nào**.

Kiểm chứng (chạy trực tiếp logic của hàm):

```
node -e '...' → applied: NONE
```

Hậu quả:
- Khóa mở lịch đã kết thúc từ lâu (tab mở lại sau kỳ nghỉ) đứng mãi ở `open`, không bao giờ
  `running`/`completed` — sai §5.2 business-rules và tiêu chí CN4.
- `store-hydration-provider.tsx:31-37` vẫn bắn toast *"chuyển sang trạng thái Đã hoàn thành"*
  dù store không đổi gì → thông báo sai sự thật.
- Không idempotent: mỗi lần focus cửa sổ lại phát sinh cùng hai thay đổi và cùng toast sai.

Đề xuất sửa: áp dụng theo **thứ tự** thay vì gom Map — gom danh sách theo `courseId` rồi duyệt
tuần tự, mỗi bước so `from` với trạng thái đang tính:

```ts
const byCourseId = new Map<string, LifecycleChange[]>();
for (const change of changes) {
  const list = byCourseId.get(change.courseId) ?? [];
  list.push(change);
  byCourseId.set(change.courseId, list);
}
// trong map: let next = course; for (const c of list) if (c.from === next.status) next = {...};
```

Kèm test cho `applyLifecycleChanges` — hiện `lib/store/gateways.test.ts` **không** phủ hàm này
(grep `applyLifecycleChanges` chỉ ra 2 chỗ: định nghĩa slice và lời gọi provider).

---

## Cao

Không có. Xem phần "Đã kiểm, đạt" bên dưới cho bằng chứng từng trọng tâm.

---

## Trung bình

### T1. Form khóa học cài lại luật sức chứa phòng (vi phạm quy tắc 1 AGENTS.md)

`components/courses/course-form-dialog.tsx:133-142`

```ts
const room = rooms.find((item) => item.id === values.roomId);
if (room && values.maxStudents > room.capacity) {
  setError("maxStudents", { ... `vượt sức chứa ${room.capacity} của phòng "${room.code}"` });
```

Đây là bản sao thủ công của `checkRoomCapacity` (`lib/domain/constraints.ts:264-286`). Hai vấn đề:
1. Luật nghiệp vụ bị nhân bản ra tầng UI — hai nguồn sự thật, lệch nhau khi luật đổi.
2. Bản UI chỉ xét **phòng mặc định của khóa**; bản domain xét **mọi phòng mà khóa còn dùng**
   (`courses-slice.ts:171-184`). Thông điệp lỗi cũng khác chữ ("Sĩ số tối đa vượt..." vs
   "Sĩ số tối đa N vượt...").

Đề xuất: bỏ khối này, để `addCourse`/`updateCourse` trả `issues` như mọi lỗi khác; nếu muốn giữ
lỗi cạnh trường `maxStudents`, ánh xạ `issue.code === "course.capacity.exceeded"` sang `setError`.

### T2. `updateRoom` không kiểm tra lại I6 khi giảm sức chứa phòng

`lib/store/rooms-slice.ts:43-67` chỉ kiểm `checkUniqueCode`. Hạ `capacity` của một phòng xuống
dưới `maxStudents` của khóa đang dùng phòng đó ghi thành công → phá bất biến I6
(`docs/domain-model.md:172`) mà không thông báo gì, và không có cảnh báo dashboard nào bắt được
tình huống này (`lib/domain/alerts.ts` chỉ có 5 loại theo §6).

Đề xuất: gọi `checkRoomCapacity` ngược chiều trong `updateRoom` — với mọi khóa chưa kết thúc dùng
phòng này, so `course.maxStudents` với `values.capacity`; chặn kèm danh sách khóa vướng
(cùng dạng thông điệp với `canDeleteRoom`). Nếu chủ ý cho phép, cần bổ sung một cảnh báo §6.

### T3. `CourseFillRow` khôi phục sĩ số từ tỉ lệ đã làm tròn và tự suy luận "chưa đạt tối thiểu"

`components/dashboard/course-fill-rates.tsx:20-23`

```ts
const rate = useAppStore(selectFillRate(course.id));
const active = Math.round(rate * course.maxStudents);   // suy ngược từ tỉ lệ
const belowMinimum = active < course.minStudents;       // luật nghiệp vụ trong component
```

Suy ngược từ số thực chỉ đúng vì `rate = active/maxStudents` — nhưng đây là ràng buộc ngầm
giữa hai tệp, dễ vỡ nếu `selectFillRate` từng bị làm tròn/kẹp giá trị. Đồng thời điều kiện
"chưa đạt sĩ số tối thiểu" là luật §5.1/§6, nên nằm ở `lib/domain/`.

Đề xuất: cho selector trả thẳng `{ active, max, min, belowMinimum }` (dùng
`countActiveEnrollments` sẵn có) và đọc bằng `useShallow`, hoặc dựng một hàm thuần trong
`lib/domain/` cho điều kiện dưới sĩ số tối thiểu.

### T4. Đồng hồ của màn hình Tổng quan bị ghim cho cả phiên

`components/dashboard/dashboard-view.tsx:40`

```ts
const now = useMemo(() => (hydrated ? new Date() : null), [hydrated]);
```

`now` chỉ tính một lần sau hydrate và truyền xuống `AlertPanel`. Tab để mở qua đêm sẽ hiển thị
cảnh báo "Buổi học sắp diễn ra" (cửa sổ 48 giờ, `alerts.ts:27`) và "Nguy cơ hủy khóa" theo mốc
thời gian của hôm qua. Nghịch lý là `store-hydration-provider` *có* xử lý đúng tình huống này cho
vòng đời (listener `focus`) nhưng cảnh báo thì không.

Đề xuất: làm mới `now` trên cùng sự kiện `focus` (hoặc một `setInterval` cỡ phút) thay vì ghim
vĩnh viễn; vẫn giữ `null` trước hydrate để không lệch SSR.

---

## Thấp

### Th1. Thông báo Zod mặc định (tiếng Anh) lọt ra khi nhập chữ vào ô số

`lib/schemas/course-schema.ts:45-58`, `lib/schemas/room-schema.ts:16`. `z.coerce.number()` với
đầu vào không phải số cho `NaN` → Zod dùng thông điệp mặc định tiếng Anh ("Invalid input"),
vi phạm yêu cầu giao diện 100% tiếng Việt. Thực tế khó chạm vì input là `type="number"`, nhưng
dán chữ hoặc `e` vẫn tới được. Đề xuất: thêm `message` cho lớp `number()` gốc, ví dụ
`z.coerce.number<number>({ error: "Vui lòng nhập số" })`.

### Th2. `WEEKDAYS`/`WEEKDAY_LABELS` và kiểu `Weekday` bị khai báo hai nơi

`lib/constants.ts:9-33` và `lib/schemas/common.ts:19-36` giữ hai bản gần như giống hệt. Comment
ở `constants.ts` giải thích chủ ý (giữ tầng UI không phụ thuộc domain), nhưng hai bảng nhãn trùng
nhau vẫn là DRY-risk: đổi một bên mà quên bên kia thì nhãn thứ trong form và trong bảng lệch nhau.
Đề xuất: một bên `import type`/re-export bên kia, hoặc thêm một test khẳng định hai bảng bằng nhau.

### Th3. Cache selector không giới hạn theo `courseId`

`lib/store/selectors/sessions.ts:12-36`, `enrollments.ts:16-37`. `WeakMap<Session[], Map<string, …>>`
tự dọn khi mảng nguồn bị thay, nên không rò rỉ thật sự; chỉ lưu ý rằng `Map` bên trong lớn dần theo
số khóa đã xem trong vòng đời của một mảng. Không cần sửa; ghi lại để người bảo trì sau khỏi lo.

---

## Đã kiểm, đạt (kèm bằng chứng)

**1. Bất biến tất-cả-hoặc-không.** Đọc toàn văn 6 slice ghi
(`courses-slice.ts`, `sessions-slice.ts`, `enrollments-slice.ts`, `staff-slice.ts`,
`rooms-slice.ts`, `students-slice.ts`). Mọi action đều `return fail(...)`/`return <result>` trước
mỗi `set()`; mỗi action chỉ có **đúng một** `set()`, dựng trọn state mới rồi ghi.
`addCourse` ghi `courses` + `sessions` trong một `set` (`courses-slice.ts:98-101`);
`updateCourse` ghi `courses` + thay toàn bộ `sessions` của khóa trong một `set` (`:191-197`);
`removeCourse` ghi ba mảng trong một `set` (`:230-236`). Không tìm thấy đường ghi một phần.

**2. Quy tắc phụ thuộc.** `grep -rn "^import" lib/domain/*.ts` (loại `.test.`): chỉ có `date-fns`,
`@/lib/datetime`, `@/lib/types`, `@/lib/schemas/course-schema` và các module `./` cùng tầng.
Không có `react`, không có `@/lib/store`, không có `@/components`. Đạt quy tắc 1.

**3. Không cài lại luật.** Ngoài T1 và T3 nêu trên, các màn hình đều gọi domain:
`students-view.tsx:104`, `staff-view.tsx:137`, `rooms-view.tsx:102` dùng `canDeleteStudent` /
`canDeleteStaff` / `canDeleteRoom` để kiểm **trước khi** mở hộp xác nhận, rồi lại nhận kết quả từ
action khi xác nhận (kiểm hai lần, không tự tính). `course-enrollments-panel.tsx:104-126` giao
toàn bộ phán quyết cho `enroll`/`unenroll`. `alert-panel.tsx:88` gọi `buildAlerts`, không tự dựng
điều kiện cảnh báo.

**4. Năm cửa ngõ ghi (business-rules §3.3).**
| # | Cửa ngõ | Nơi kiểm | Bằng chứng |
|---|---|---|---|
| 1 | Sinh lịch khi tạo khóa | `courses-slice.ts:92-96` | `detectConflicts` trên toàn tập vừa sinh |
| 2 | Thêm/sửa/dời buổi | `sessions-slice.ts:62-66`, `:84-92` | có `excludeSessionIds:[id]` khi sửa |
| 3 | Đổi giảng viên/phòng của khóa | `courses-slice.ts:186-190` | lan giá trị xuống buổi chưa diễn ra rồi kiểm toàn tập, loại buổi cũ của chính khóa |
| 4 | Đăng ký học viên | `enrollment.ts:65-67` | `detectStudentScheduleConflicts` trên buổi chưa diễn ra |
| 5 | `draft → open` | `lifecycle.ts:88-97` | `validateOpening` gọi `detectConflicts` |
Không có cửa ngõ nào trả `OK` giả.

**5. Chặn xóa, không xóa lan truyền ngầm.** `constraints.ts:43-176` cài đủ 5 dòng bảng §2 với
đúng mẫu thông điệp. Ngoại lệ duy nhất là xóa khóa học, và hộp xác nhận nêu rõ:
`courses-view.tsx:345` — *"…cùng toàn bộ buổi học và đăng ký của khóa sẽ bị xóa vĩnh viễn."*
Hủy đăng ký giữ bản ghi (`enrollments-slice.ts:59-67`), hủy buổi giữ bản ghi
(`sessions-slice.ts:107-116`) — không xóa ngầm ở đâu.

**6. Hydration.** `grep -rn "hydrated"`: 6/6 màn hình danh sách + chi tiết đều
`!hydrated → <TableSkeleton/>` **trước** nhánh trạng thái rỗng
(`students-view.tsx:205`, `staff-view.tsx:230`, `rooms-view.tsx:180`, `courses-view.tsx:205`,
`reports-view.tsx:77`, `course-detail-view.tsx:41`, `dashboard-view.tsx:105`).
`skipHydration: true` + rehydrate trong effect (`app-store.ts:84`,
`store-hydration-provider.tsx:56-58`) nên render đầu của client khớp server.
Toàn bộ 7 tệp trong `app/` là Server Component mỏng, không đọc `window`/`crypto`/IndexedDB
(đã đọc phần đầu từng tệp); `crypto.randomUUID` chỉ nằm trong action của store.

**7. Tìm kiếm bỏ dấu & phân trang 20.** `lib/search.ts:23-31` NFD + strip dấu + `đ/Đ`, có test
`lib/search.test.ts`. `use-search.ts` dùng `useDeferredValue`, lọc mỗi phím gõ, không có form/Enter
(`search-input.tsx:9-11`). `PAGE_SIZE = 20` khai báo một chỗ (`lib/constants.ts:12`) và mọi danh
sách dài đều qua `usePagination`: 4 màn hình danh sách + panel buổi học + panel đăng ký.
`usePagination` kẹp trang trong render (không dùng effect) nên list co lại không nháy trang rỗng.

**8. Giao diện tiếng Việt có dấu.** Quét chuỗi hiển thị trong `components/*/*.tsx` và `app/`:
mọi chuỗi tiếng Anh còn lại đều là tên module import, `variant`, `id`, hoặc literal của kiểu
(`"cancelled"`, `"regenerate"`) — không có nhãn/nút/tiêu đề cột/trạng thái rỗng/toast nào bằng
tiếng Anh. Thông điệp Zod trong `lib/schemas/*.ts` đều tiếng Việt có dấu (ngoại lệ Th1).
Thông điệp domain trong `lib/domain/*.ts` khớp mẫu §1/§2/§3.4/§5.

**9. Ranh giới client-only.** `find app -name "route.ts*"` → rỗng. `grep -rn "use server"` → rỗng.
`grep -rn "fetch("` trong `app|components|lib` → rỗng. Không có `app/api/`. Lưu trữ duy nhất là
`idb-keyval` qua `lib/store/idb-storage.ts`.

**10. React 19.** Chỉ có một `useEffect` toàn dự án (`store-hydration-provider.tsx:53-72`): có cờ
`cancelled`, có `removeEventListener("focus")` khi unmount, `.catch` xử lý lỗi kèm toast — không rò
rỉ listener. Không có `setState` trong effect gây render dây chuyền.
Selector trả tham chiếu mới đều được xử lý đúng: `selectSnapshot`/`selectDashboardCounts`/
`selectOpenCourses`/`selectUpcomingSessions` bọc `useShallow` (4 tệp dashboard);
`selectSessionsByCourse`/`selectActiveTeachers`/`selectActiveRooms`/`selectActiveStudents`/
`selectEnrolledStudentIds` ổn định tham chiếu bằng cache `WeakMap` khóa theo mảng nguồn.
Không tìm thấy selector trả mảng/đối tượng mới mà thiếu cả hai cơ chế.

**11. Chất lượng chung.** `grep` cho `: any` / `as any` / `@ts-ignore` / `@ts-expect-error` trong
mã sản phẩm → **0 kết quả**. `TODO/FIXME/HACK` → **0 kết quả**. Chỉ có một `catch`
(`export-button.tsx:58`) và nó `console.error` + toast tiếng Việt, không nuốt lỗi.
Ép kiểu duy nhất đáng chú ý là `persisted as typeof EMPTY_PERSISTED_STATE` trong `migrate`
(`app-store.ts:78`) — chấp nhận được vì dữ liệu tới từ IndexedDB không có kiểu tĩnh.
Bình luận trong mã giải thích *tại sao*, không mô tả lại *cái gì* — chất lượng trên trung bình.

---

## Câu hỏi chưa giải quyết

1. **I7 vs business-rules §1 mâu thuẫn trong tài liệu.** `docs/domain-model.md:173` phát biểu I7
   là bất biến cứng ("mọi khóa chưa kết thúc chỉ dùng giảng viên/phòng `active`"), nhưng
   `docs/business-rules.md` §1 nói rõ buổi đã xếp **vẫn giữ nguyên** khi hồ sơ chuyển `suspended`,
   chỉ nêu trong cảnh báo. Mã cài theo §1 (`alerts.ts:106-146`). Cần chốt: I7 là bất biến hay chỉ
   là ràng buộc tại thời điểm gán?
2. **Đổi `role` của nhân sự khỏi `teacher`** trong khi họ đang phụ trách khóa chưa kết thúc hiện
   ghi được không cản (`staff-slice.ts:41-64`); `checkAssignable` chỉ chạy khi *gán mới*. Tài liệu
   không nói về tình huống này. Có cần chặn giống T2 không?
3. Câu hỏi mở của `p3-260828-integration.md:147` (lựa chọn thứ ba "Giữ lịch, giữ cả phân công riêng
   của từng buổi") vẫn chưa có quyết định — hiện `updateCourse(..., "keep")` cố ý ghi đè giáo viên
   dạy thay ở buổi chưa diễn ra (`courses-slice.ts:145-176`).

Status: DONE_WITH_CONCERNS
Summary: Kiến trúc, ranh giới tầng, 5 cửa ngõ ghi, hydration, tìm kiếm/phân trang và giao diện
tiếng Việt đều đạt; phát hiện 1 Nghiêm trọng (khóa học kẹt ở `open` do `applyLifecycleChanges` gom
Map làm mất chuỗi chuyển hai bước, kèm toast báo sai), 0 Cao, 4 Trung bình, 3 Thấp.
Concerns/Blockers: N1 cần sửa trước bàn giao và cần bổ sung test cho `applyLifecycleChanges`
(hiện `gateways.test.ts` không phủ hàm này). T2 là lỗ hổng bất biến I6 chưa được tài liệu hóa.
