# Hướng dẫn triển khai

Ứng dụng chạy hoàn toàn phía trình duyệt. Không có biến môi trường, không có bí mật,
không có cơ sở dữ liệu cần cấp phát.

## 1. Yêu cầu

| Thành phần | Phiên bản |
|---|---|
| Node.js | ≥ 20 LTS |
| pnpm | 10.4.1 (khai báo ở `packageManager`) |
| Trình duyệt | Chrome / Edge / Firefox / Safari bản hiện hành, có IndexedDB |

## 2. Cài đặt và chạy

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Lệnh khác:

```bash
pnpm build      # dựng bản production
pnpm start      # chạy bản đã dựng
pnpm typecheck  # tsc --noEmit
pnpm lint       # eslint
pnpm lint:fix
```

## 3. Triển khai

Vì không có mã chạy phía máy chủ, bản dựng là tĩnh và host được ở bất kỳ đâu.

**Vercel** — cách nhanh nhất: nối repository, framework tự nhận là Next.js, không cần cấu hình.

**Host tĩnh bất kỳ** (Nginx, S3, GitHub Pages, Cloudflare Pages): bật xuất tĩnh trong
`next.config.ts` rồi tải thư mục `out/` lên.

```ts
// next.config.ts
const nextConfig = {
  output: "export",
  images: { unoptimized: true },
};
```

Sau khi bật, `pnpm build` sinh thư mục `out/`. Nếu deploy vào thư mục con thì đặt thêm
`basePath` và `assetPrefix`.

Cần phục vụ qua HTTPS hoặc `localhost` — IndexedDB không hoạt động ổn định trên `file://`.

## 4. Hệ quả vận hành

Dữ liệu nằm trong IndexedDB của **trình duyệt trên máy người dùng**:

- Không đồng bộ giữa các máy, các trình duyệt, hay các hồ sơ trình duyệt.
- Xóa dữ liệu duyệt web, dùng chế độ ẩn danh, hoặc đổi máy đều dẫn tới mất dữ liệu.
- Deploy phiên bản mới **không** làm mất dữ liệu — kho lưu trữ theo origin, độc lập với bản dựng.
- Sao lưu duy nhất là xuất báo cáo `.xlsx` thủ công.

Cần nêu rõ những điều này cho người dùng ngay trên màn hình tổng quan.

## 5. Nâng phiên bản dữ liệu

Khi hình dạng dữ liệu lưu trữ thay đổi, tăng `version` trong cấu hình `persist`
(`lib/store/app-store.ts`) và bổ sung hàm `migrate` chuyển đổi từ phiên bản cũ.
Bỏ qua bước này sẽ khiến dữ liệu cũ bị hiểu sai hoặc bị loại khi hydrate.
