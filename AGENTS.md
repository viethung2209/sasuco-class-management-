<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Bối cảnh dự án

Hệ thống quản lý đào tạo kỹ năng cho trung tâm SASUCO. Next.js 16 + React 19 + TypeScript,
Zustand + IndexedDB, Tailwind 4 + shadcn/ui, Zod + react-hook-form.

**Ứng dụng client-only.** Không backend, không API route, không cơ sở dữ liệu máy chủ.
Không tạo `app/api/`, `route.ts`, hay Server Action ghi dữ liệu. Không `fetch` ra máy chủ ngoài.

**Toàn bộ giao diện bằng tiếng Việt có dấu** — nhãn, nút, tiêu đề cột, trạng thái rỗng, toast,
thông báo lỗi Zod. Tên trong mã nguồn dùng tiếng Anh.

## Đọc trước khi viết mã

| Việc đang làm | Đọc |
|---|---|
| Bất kỳ việc gì | `docs/project-overview-pdr.md` — phạm vi và tiêu chí nghiệm thu |
| Thêm/sửa thực thể, trường dữ liệu | `docs/domain-model.md` |
| Xung đột lịch, vòng đời khóa học, đăng ký, xóa có ràng buộc | `docs/business-rules.md` |
| Đặt mã ở đâu, tầng nào phụ thuộc tầng nào | `docs/system-architecture.md` |
| Quy ước đặt tên, thuật ngữ tiếng Việt, định dạng ngày giờ | `docs/code-standards.md` |
| Bảng, tìm kiếm, phân trang, form, xuất Excel | `docs/design-guidelines.md` |
| Chọn việc tiếp theo | `docs/project-roadmap.md`, `docs/codebase-summary.md` |

## Quy tắc không được vi phạm

1. Luật nghiệp vụ đặt ở `lib/domain/` dạng hàm thuần — không import React, không import store.
2. Mọi cửa ngõ ghi dữ liệu phải gọi kiểm tra xung đột và ràng buộc trước khi `set()`.
   Vi phạm thì không ghi bất kỳ thay đổi nào — tất cả hoặc không.
3. Xóa hồ sơ bị ràng buộc thì **chặn kèm thông báo**, không xóa lan truyền ngầm.
4. Tìm kiếm phải bỏ dấu tiếng Việt và lọc theo từng phím gõ, không cần Enter.
5. Danh sách dài phân trang 20 mục/trang (`PAGE_SIZE`).
6. Trước khi `hydrated === true` thì hiện skeleton, không hiện trạng thái rỗng.
7. Không sửa tay tệp trong `components/ui/`.

## Cổng chất lượng

`pnpm typecheck`, `pnpm lint`, `pnpm build` phải sạch trước khi coi một hạng mục là xong.
