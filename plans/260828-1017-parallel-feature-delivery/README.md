# Kế hoạch phát triển song song — SASUCO

**Ngày:** 28/08/2026 · **Chế độ:** fast (không nghiên cứu thêm) · **Mục tiêu:** rút ngắn thời gian bằng cách chạy nhiều nhánh cùng lúc thay vì tuyến tính 7 giai đoạn của [project-roadmap.md](../../docs/project-roadmap.md).

## 1. Ý tưởng cốt lõi

Lộ trình gốc tuyến tính vì mỗi giai đoạn *cài đặt* xong mới lộ ra hợp đồng cho giai đoạn sau.
Kế hoạch này **đóng băng toàn bộ hợp đồng trước** (kiểu dữ liệu, chữ ký hàm miền, chữ ký action của store),
rồi cho các nhánh cài đặt chạy song song trên các tệp rời nhau.

```mermaid
flowchart LR
    P0A["P0-A · Hợp đồng<br/>types, schemas, domain stubs, store skeleton"]
    P0B["P0-B · Nền chung<br/>search, datetime, hooks, shared UI, deps"]
    P1A["P1-A · schedule + conflict"]
    P1B["P1-B · lifecycle + constraints + enrollment + alerts"]
    P2A["P2-A · Hồ sơ<br/>staff / rooms / students"]
    P2B["P2-B · Khóa học + buổi học"]
    P2C["P2-C · Xuất Excel"]
    P2D["P2-D · Tổng quan"]
    P3["P3 · Tích hợp cửa ngõ ghi + cổng chất lượng"]
    P4["P4 · Hoàn thiện & bàn giao"]

    P0A --> P1A & P1B & P2A & P2B & P2C & P2D
    P0B --> P2A & P2B & P2C & P2D
    P1A & P1B & P2A & P2B & P2C & P2D --> P3 --> P4
```

## 2. Bảng pha

| Pha | Tệp | Song song với | Phụ thuộc | Ước lượng |
|---|---|---|---|---|
| P0-A | [phase-0a-contracts.md](./phase-0a-contracts.md) | P0-B | — | ~1 đơn vị |
| P0-B | [phase-0b-foundation.md](./phase-0b-foundation.md) | P0-A | — | ~1 |
| P1-A | [phase-1a-schedule-conflict.md](./phase-1a-schedule-conflict.md) | P1-B, P2-* | P0-A | ~2 |
| P1-B | [phase-1b-lifecycle-constraints.md](./phase-1b-lifecycle-constraints.md) | P1-A, P2-* | P0-A | ~2 |
| P2-A | [phase-2a-profiles.md](./phase-2a-profiles.md) | mọi P1/P2 | P0-A, P0-B | ~2 |
| P2-B | [phase-2b-courses-sessions.md](./phase-2b-courses-sessions.md) | mọi P1/P2 | P0-A, P0-B | ~3 |
| P2-C | [phase-2c-export.md](./phase-2c-export.md) | mọi P1/P2 | P0-A, P0-B | ~1 |
| P2-D | [phase-2d-dashboard.md](./phase-2d-dashboard.md) | mọi P1/P2 | P0-A, P0-B | ~1 |
| P3 | [phase-3-integration.md](./phase-3-integration.md) | — | tất cả | ~2 |
| P4 | [phase-4-polish.md](./phase-4-polish.md) | — | P3 | ~1 |

Đường găng: P0 → P2-B → P3 → P4. Bốn nhánh P2 chạy đồng thời rút giai đoạn cài đặt từ 6 lượt xuống 1 lượt.

## 3. Quyền sở hữu tệp (bắt buộc)

Kho **không phải git repository** → không có worktree, mọi nhánh dùng chung một thư mục làm việc.
Kỷ luật sở hữu tệp là điều kiện duy nhất giữ cho song song không hỏng.

| Đường dẫn | Chủ sở hữu duy nhất |
|---|---|
| `lib/types.ts`, `lib/schemas/**`, `lib/domain/*` (stub) | P0-A |
| `lib/store/app-store.ts`, `lib/store/*-slice.ts` (khung) | P0-A |
| `lib/search.ts`, `lib/datetime.ts`, `lib/constants.ts`, `lib/hooks/**` | P0-B |
| `components/shared/**`, `components/layout/**`, `package.json`, `vitest.config.ts` | P0-B |
| `lib/domain/schedule.ts`, `lib/domain/conflict.ts` + test | P1-A |
| `lib/domain/lifecycle.ts`, `constraints.ts`, `enrollment.ts`, `alerts.ts` + test | P1-B |
| `app/staff/**`, `app/rooms/**`, `app/students/**`, `components/{staff,rooms,students}/**`, thân `staff-slice`/`rooms-slice`/`students-slice`, `lib/store/selectors/{staff,rooms,students}.ts` | P2-A |
| `app/courses/**`, `components/courses/**`, thân `courses-slice`/`sessions-slice`/`enrollments-slice`, `lib/store/selectors/{courses,sessions,enrollments}.ts` | P2-B |
| `lib/export/**`, `app/reports/**`, `components/reports/**` | P2-C |
| `app/page.tsx`, `components/dashboard/**`, `lib/store/selectors/dashboard.ts` | P2-D |

Quy tắc: **không có tệp barrel `index.ts` dùng chung** cho selectors — import theo đường dẫn cụ thể.
Nhánh nào cần đổi tệp ngoài phạm vi sở hữu thì ghi vào mục "Yêu cầu đổi hợp đồng" của báo cáo, không tự sửa.

## 4. Ranh giới không đổi

Kế thừa nguyên văn từ `AGENTS.md`: client-only, giao diện tiếng Việt có dấu, luật nghiệp vụ là hàm thuần
trong `lib/domain/`, chặn xóa thay vì xóa lan truyền, tìm kiếm bỏ dấu, `PAGE_SIZE = 20`, skeleton trước hydrate,
không sửa tay `components/ui/`.

## 5. Nghiệm thu tổng

Đối chiếu 6 nhóm tiêu chí ở [project-overview-pdr.md](../../docs/project-overview-pdr.md) §5.
Cổng chất lượng: `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` sạch.

## 6. Báo cáo

Mỗi nhánh ghi báo cáo tại `plans/reports/{phase}-260828-{slug}.md` theo mẫu Status/Summary/Concerns.
