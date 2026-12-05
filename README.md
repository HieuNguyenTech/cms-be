# cms-base

Khung backend cho CMS: NestJS 11, Fastify, MongoDB, Redis, vai trò động.

## Chạy dự án

Cần Node.js >= 22.12 và Docker.

```bash
npm install
cp .env.example .env        # điền JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up -d mongo redis   # chỉ MongoDB và Redis
npm run start:dev
```

Chạy cả API trong Docker (không cần `npm run start:dev`, hai cách dùng chung cổng 8000):

```bash
docker compose up -d --build     # build lại sau khi sửa code
docker compose logs -f api
```

- API: `http://localhost:8000`
- Swagger (không bật ở production): `http://localhost:8000/docs`
- Health check: `GET /api/health`

Lần chạy đầu tạo vai trò `super_admin`, `editor`, `author` và tài khoản quản trị từ `ADMIN_EMAIL`,
`ADMIN_PASSWORD`. `editor` và `author` chưa có quyền nào cho đến khi bạn gán.

## Lệnh

| Lệnh | Việc làm |
|---|---|
| `npm run lint` | Kiểm tra code, gồm cả chiều phụ thuộc giữa các tầng |
| `npm run typecheck` | Kiểm tra kiểu |
| `npm test` | Unit test |
| `npm run test:e2e` | Test toàn bộ API (lần đầu tải MongoDB, khá lâu; Redis được thay bằng bộ nhớ) |
| `npm run build` | Build vào `dist/` |

## Cấu trúc

```
src/
  config/     đọc và kiểm tra biến môi trường
  core/       hạ tầng: database, cache
  common/     decorator, filter, interceptor, phân trang, validation
  modules/    nghiệp vụ: auth, user, role, health, seed
```

Trong mỗi module, khai báo field tách khỏi xử lý logic:

```
modules/<tên>/
  schemas/     field lưu trong database
  dto/         field của request, response và rule validation
  services/    xử lý logic
  controllers/ khai báo API, nhận request và gọi service
  <tên>.module.ts, <tên>.permissions.ts
```

Phụ thuộc một chiều: `modules` -> `common` -> `core` -> `config`. ESLint chặn import ngược.

## API

| Method | Đường dẫn | Quyền |
|---|---|---|
| POST | `/api/auth/login`, `/api/auth/refresh` | công khai |
| GET | `/api/auth/me` | đã đăng nhập |
| POST | `/api/auth/logout` | đã đăng nhập |
| PUT | `/api/auth/password` | đã đăng nhập |
| GET | `/api/permissions`, `/api/roles`, `/api/roles/:id` | `role:read` |
| POST, PATCH, DELETE | `/api/roles`, `/api/roles/:id` | `role:manage` |
| GET | `/api/users`, `/api/users/:id` | `user:read` |
| POST, PATCH, DELETE | `/api/users`, `/api/users/:id` | `user:manage` |
| PUT | `/api/users/:id/roles` | `user:manage` |
| GET | `/api/association/banners`, `/api/association/banners/:id` | công khai |
| POST, PATCH, DELETE | `/api/association/banners`, `/api/association/banners/:id` | `association:manage` |
| GET | `/api/association/introduction` | công khai |
| GET | `/api/association/introduction-categories`, `/api/association/introduction-categories/:id` | công khai |
| POST, PATCH, DELETE | `/api/association/introduction-categories`, `/api/association/introduction-categories/:id` | `association:manage` |
| GET | `/api/association/pages/:key` (nội dung trang cố định, khoá hiện có: `members.benefits`) | công khai |
| PUT | `/api/association/pages/:key` (tạo mới hoặc ghi đè toàn bộ nội dung) | `association:manage` |
| POST | `/api/contacts` (form liên hệ) | công khai |
| GET | `/api/contacts?status=`, `/api/contacts/:id` | `contact:read` |
| PATCH, DELETE | `/api/contacts/:id` | `contact:manage` |
| POST | `/api/contacts/:id/reply` (gửi email trả lời) | `contact:manage` |
| GET | `/api/media` | `media:read` |
| GET | `/api/media/:id/file` | công khai |
| POST, DELETE | `/api/media`, `/api/media/:id` | `media:manage` |
| GET | `/api/blog/categories`, `/api/blog/categories/:id` | công khai |
| POST, PATCH, DELETE | `/api/blog/categories`, `/api/blog/categories/:id` (không xóa được danh mục "Tin hội viên", id `000000000000000000000001`, nơi chứa bài của hội viên) | `blog:manage` |
| GET | `/api/blog/posts?page=&limit=&categoryId=&tag=`, `/api/blog/posts/:id`, `/api/blog/posts/by-slug/:lang/:slug` | công khai |
| POST, PATCH, DELETE | `/api/blog/posts`, `/api/blog/posts/:id` | `blog:manage` |
| GET | `/api/blog/manage/posts?status=`, `/api/blog/manage/posts/:id` (gồm cả bài nháp) | `blog:manage` |
| POST | `/api/members/applications` (đơn gia nhập, kèm PDF dạng base64, tổng tối đa 5 MB) | công khai |
| GET | `/api/members/directory` (tổ chức đã được duyệt) | công khai |
| GET | `/api/members?status=&applicantType=`, `/api/members/:id`, `/api/members/:id/attachments/:attachmentId` | `member:read` |
| PATCH, DELETE | `/api/members/:id` | `member:manage` |
| POST | `/api/members/:id/invitation` (gửi lại mật khẩu tạm) | `member:manage` |
| GET | `/api/branches` (chi hội kèm số hội viên), `/api/branches/:id` | `member:read` |
| GET | `/api/branches/:id/members?search=` (hội viên trong chi hội), `/api/branches/:id/candidates?search=` (hội viên chưa thuộc chi hội này) | `member:read` |
| POST, PATCH, DELETE | `/api/branches`, `/api/branches/:id` | `member:manage` |
| POST, DELETE | `/api/branches/:id/members` (`{ "memberIds": [] }`, tối đa 100), `/api/branches/:id/members/:memberId` | `member:manage` |
| GET | `/api/events?page=&limit=&from=&to=`, `/api/events/:id`, `/api/events/by-slug/:lang/:slug` | công khai |
| GET | `/api/events/:id/calendar.ics?lang=` (thêm vào lịch) | công khai |
| POST, PATCH, DELETE | `/api/events`, `/api/events/:id` | `event:manage` |
| GET | `/api/events/manage?status=`, `/api/events/manage/:id` (gồm cả bản nháp) | `event:manage` |
| GET | `/api/events/manage/speaker-options?search=&page=&limit=` (hội viên để chọn làm diễn giả) | `event:manage` |
| POST | `/api/events/:eventId/registrations` (form đăng ký tham dự) | công khai |
| GET | `/api/events/:eventId/registrations?status=` | `event:registration:read` |
| GET | `/api/event-registrations/events?search=&page=&limit=` (sự kiện kèm số người đã đăng ký; tìm theo tên sự kiện) | `event:registration:read` |
| PATCH, DELETE | `/api/events/:eventId/registrations/:id` | `event:registration:manage` |
| GET | `/api/settings/public` (thông tin website, liên hệ) | công khai |
| GET | `/api/settings` | `settings:manage` |
| PUT | `/api/settings/contact`, `/api/settings/site`, `/api/settings/mail` | `settings:manage` |
| POST | `/api/settings/mail/test` | `settings:manage` |
| GET | `/api/members/directory/:id` (hồ sơ công khai) | công khai |
| GET, PUT | `/api/member-portal/profile` | `member:portal` |
| GET, POST, PUT, DELETE | `/api/member-portal/products`, `/:id`, `/:id/document` | `member:portal` |
| GET, POST | `/api/member-portal/product-categories` (danh mục dùng chung: hội viên chỉ xem và thêm) | `member:portal` |
| GET | `/api/products?categoryId=&memberId=&form=&validity=`, `/api/products/:id`, `/api/products/:id/document`, `/api/product-categories` (chỉ sản phẩm đã duyệt) | công khai |
| GET | `/api/products/manage?status=`, `/api/products/manage/:id/document`, `/api/product-categories/manage` | `product:read` |
| PATCH, DELETE | `/api/products/manage/:id` (duyệt, từ chối, xoá) | `product:manage` |
| POST, PATCH, DELETE | `/api/product-categories/manage`, `/manage/:id` | `product:manage` |

Response thành công: `{ "data": ... }`, danh sách phân trang có thêm `meta`.
Lỗi: `{ "data": null, "error": { "code", "status", "message" }, "meta": null }`.

### Phân trang và tìm kiếm

Mọi danh sách phân trang nhận chung `?page=&limit=&search=`, ghép được với các bộ lọc riêng ở bảng trên.

- `page` từ 1 (mặc định 1, tối đa 100000), `limit` từ 1 đến 100 (mặc định 20).
- `search` tìm một phần của chuỗi, không phân biệt hoa thường, tối đa 100 ký tự. Ký tự đặc biệt được
  hiểu đúng như đã gõ. Không phân biệt dấu tiếng Việt: `lua`, `lúa`, `LỤA` đều khớp `Lúa`; `dong`
  khớp `Đồng`. Bỏ trống thì không tìm.
- Tham số ngoài danh sách cho phép trả về 400.
- `meta`: `{ "total", "page", "limit", "totalPages" }`.

| Danh sách | `search` tìm trong | Thứ tự |
|---|---|---|
| `/api/users` | tên, email | mới nhất trước |
| `/api/contacts` | tên, email, điện thoại, công ty, tiêu đề | mới nhất trước |
| `/api/media` | tên file, thư mục | mới nhất trước |
| `/api/blog/posts`, `/api/blog/manage/posts` | tiêu đề, mô tả (cả hai ngôn ngữ) | mới nhất trước |
| `/api/events`, `/api/events/manage` | tiêu đề, mô tả (cả hai ngôn ngữ) | theo giờ bắt đầu: sớm nhất / muộn nhất trước |
| `/api/events/:eventId/registrations` | tên, đơn vị, email | mới nhất trước |
| `/api/events/manage/speaker-options` | tên hội viên, người đại diện | theo tên |
| `/api/members` | tên, người đại diện, email, điện thoại, mã số thuế | mới nhất trước |
| `/api/members/directory` | tên | theo tên |
| `/api/branches/:id/members`, `/api/branches/:id/candidates` | tên, người đại diện, email, điện thoại | theo tên |
| `/api/products/manage` | tên, mã, loài, tác giả, số quyết định | mới sửa trước |

Vai trò, chi hội, danh mục, banner, giống công khai của một hội viên và giống của chính hội viên trả về toàn bộ,
không nhận các tham số trên.

Thêm danh sách mới: DTO query kế thừa `ListQueryDto`, service gọi `paginate()`
(`common/pagination/`). Với API công khai, `searchFields` chỉ gồm field được phép công khai.

## Phân quyền

- Mọi API **mặc định yêu cầu đăng nhập**. Gắn `@Public()` để mở công khai.
- `@RequirePermissions('x:y')` yêu cầu quyền. API không gắn decorator này thì ai đăng nhập cũng gọi được.
- Vai trò do người dùng tạo qua API. Danh sách quyền khai báo trong code.
- Thay đổi vai trò có hiệu lực ngay ở request kế tiếp.
- Không ai cấp, sửa hoặc chiếm được quyền cao hơn quyền của chính mình.
- Luôn còn ít nhất một super admin đang hoạt động.

## Tài khoản hội viên

Duyệt đơn (`status: approved`) sẽ tạo tài khoản theo email trong đơn, vai trò **Hội viên** (chỉ xem và
sửa hồ sơ, giống cây trồng của chính mình), và gửi
mật khẩu tạm tới email đó. Cần cấu hình `SMTP_HOST` (xem `.env.example`); chưa cấu hình thì tài khoản
vẫn được tạo, gửi sau bằng `/api/members/:id/invitation`. Email đã có tài khoản thì giữ nguyên tài
khoản đó. Bỏ duyệt sẽ khoá, xoá đơn sẽ xoá tài khoản hội viên (trừ tài khoản đã được gán vai trò).

Máy chủ email đặt trong trang Cấu hình (ưu tiên) hoặc biến `SMTP_*`. Mật khẩu SMTP lưu trong database
được mã hoá bằng khoá suy ra từ `JWT_SECRET`: đổi `JWT_SECRET` thì phải nhập lại mật khẩu.

## Chi hội

- Tên chi hội không trùng nhau, không phân biệt hoa thường. Đổi tên thì hội viên đổi theo.
- Mỗi hội viên thuộc tối đa một chi hội; thêm vào chi hội khác là chuyển chi hội. Chỉ hội viên đã
  được duyệt mới thêm được.
- `PATCH /api/members/:id` với `branch` phải là tên một chi hội đã có; để trống là rời chi hội.
- Không xoá được chi hội còn hội viên.
- Khi khởi động, tên chi hội đã nhập tay trên hồ sơ hội viên được tạo thành chi hội tương ứng.
- `status` là `active` (mặc định) hoặc `inactive`; chỉ để ghi nhận, không chặn thao tác nào.
  `scope` là phạm vi hoạt động.
- Chi hội trưởng `leader` (`null` là bỏ trống) và tối đa 10 chi hội phó `deputies` (gửi cả danh sách):
  `{ "memberId", "name", "phone", "email" }`. Bỏ `memberId` là nhập tay. Có `memberId` thì phải là
  hội viên đã được duyệt khi bổ nhiệm; mỗi hội viên giữ tối đa một chức vụ trong một chi hội. Tên,
  điện thoại, email lưu theo giá trị gửi lên, không đổi theo hồ sơ. Bỏ duyệt vẫn giữ chức vụ; xoá
  hội viên thì gỡ khỏi mọi chức vụ. Giữ chức vụ không tự đưa người đó vào chi hội.

## Sự kiện

- `startAt`, `endAt`, `from`, `to` là ISO 8601 có múi giờ, ví dụ `2026-12-05T08:30:00+07:00`
  (trên query string, `+` viết là `%2B`). `from` và `to` lấy các sự kiện diễn ra trong khoảng đó.
- Đăng ký đóng khi sự kiện bắt đầu, hoặc hết ngày `registrationDeadline` (giờ Việt Nam) nếu sớm hơn.
- Form gồm `name`, `organization`, `email`, `attendees` (1–10, mặc định 1). Mỗi email đăng ký một lần
  cho mỗi sự kiện. `capacity` tính theo số người; `null` là không giới hạn.
- Có máy chủ email thì người đăng ký nhận thư xác nhận. Gửi lỗi vẫn giữ lượt đăng ký.
- Không xoá được sự kiện còn lượt đăng ký (kể cả đã huỷ); chuyển về `draft` để ẩn.
- Diễn giả chọn từ hội viên đã được duyệt: `speakers: [{ "memberId": "..." }]`. Bỏ trống `name` thì lấy
  tên cá nhân, hoặc người đại diện của tổ chức; bỏ trống `organization` thì lấy tên tổ chức. Gửi hai
  trường này để thêm học hàm hoặc ghi người khác của doanh nghiệp. Giá trị được chép vào sự kiện lúc
  lưu: hội viên đổi tên thì sự kiện không đổi theo. Bỏ duyệt vẫn giữ diễn giả đã gắn; xoá hội viên thì
  gỡ khỏi mọi sự kiện.

## Thêm module mới

Ví dụ module `content`:

1. Tạo `src/modules/content/` theo khuôn của `role/`: `module`, `permissions`,
   `schemas/`, `dto/`, `services/`, `controllers/`.
2. Thêm quyền vào `content.permissions.ts`, rồi khai báo trong `src/modules/permissions.ts`.
3. Gắn `@RequirePermissions()` cho các API quản trị.
4. Đăng ký module trong `app.module.ts`.
5. Trả dữ liệu qua response DTO, không trả thẳng document.

Quyền kiểu "chỉ sửa bài của mình" (`content:update:own`) cần kiểm tra thêm trong service.

Nếu module tham chiếu tới vai trò, đăng ký `roleService.registerUsageCheck()` để chặn xoá vai trò đang dùng.

## Trước khi lên production

- Đặt `NODE_ENV=production`, `CORS_ORIGINS`, và `TRUST_PROXY` nếu chạy sau reverse proxy.
- Bật mật khẩu cho MongoDB và Redis. `docker-compose.yml` chỉ dành cho máy phát triển.
- Chạy nhiều instance thì chuyển bộ đếm rate limit sang Redis.
