<div align="center">

# TechShop

**Nền tảng thương mại điện tử và quản trị chuỗi cửa hàng công nghệ đa chi nhánh**

[![React](https://img.shields.io/badge/React-19-149ECA?style=flat&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=flat&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-ioredis-DC382D?style=flat&logo=redis&logoColor=white)](https://redis.io/)

[Trải nghiệm trực tuyến](https://techshop-ctut.netlify.app/) · [Giao diện quản trị](#giao-diện-quản-trị) · [Tính năng](#tính-năng-chính) · [Kiến trúc](#kiến-trúc-hệ-thống) · [Cài đặt](#hướng-dẫn-cài-đặt) · [Biến môi trường](#cấu-hình-biến-môi-trường)

</div>

---

## Giao diện quản trị

> Do bản demo trực tuyến không mở tài khoản quản trị công khai, dưới đây là một số màn hình thực tế từ hệ thống **Admin Portal** (sử dụng dữ liệu minh họa).

**Tổng quan (Dashboard)** — Thống kê doanh thu, đơn hàng, lợi nhuận theo kỳ và cơ cấu phương thức thanh toán.

![Tổng quan doanh thu và biểu đồ](./docs/screenshots/admin-dashboard.png)

**Quản lý đơn hàng** — Theo dõi chỉ số đơn theo trạng thái, lọc theo chi nhánh/thời gian, kiểm tra thanh toán và tạo đơn trực tiếp tại quầy (POS).

![Quản lý đơn hàng và tạo đơn tại quầy](./docs/screenshots/admin-orders.png)

**Quản lý người dùng** — Tra cứu, lọc trạng thái và cập nhật thông tin tài khoản khách hàng, nhân viên.

![Quản lý người dùng](./docs/screenshots/admin-users.png)

**Quyền hạn hệ thống (CASL RBAC)** — Danh mục quyền thao tác chi tiết theo từng phân hệ chức năng.

![Quản lý quyền hạn hệ thống](./docs/screenshots/admin-permissions.png)

**Gán vai trò người dùng** — Phân công vai trò và phạm vi chi nhánh phụ trách cho từng tài khoản.

![Gán vai trò và chi nhánh cho người dùng](./docs/screenshots/admin-user-roles.png)

---

## Tổng quan

**TechShop** là hệ thống full-stack phục vụ kinh doanh sản phẩm công nghệ theo mô hình chuỗi cửa hàng đa chi nhánh, bao gồm **Storefront** cho khách hàng mua sắm trực tuyến và **Admin Portal** phục vụ quản lý sản phẩm, kho vận liên chi nhánh, đơn hàng (online & tại quầy) cùng hệ thống phân quyền động.

> [!NOTE]
> **Bản demo trực tuyến:** https://techshop-ctut.netlify.app/
>
> Do giới hạn chi phí triển khai máy chủ cho mô hình **Rasa Chatbot**, tính năng trợ lý tư vấn AI hiện không chạy trên môi trường production. Nếu muốn trải nghiệm đầy đủ chatbot, bạn có thể chạy dự án cục bộ kết hợp với kho mã nguồn huấn luyện tại [lai-tran-the-vinh/chatbot-training](https://github.com/lai-tran-the-vinh/chatbot-training).

---

## Tính năng chính

### Storefront (Khách hàng)
- **Danh mục & bộ lọc thông số động:** Duyệt sản phẩm theo danh mục, thương hiệu và bộ lọc thuộc tính kỹ thuật cấu hình riêng cho từng loại sản phẩm.
- **Chi tiết sản phẩm đa biến thể:** Chọn phiên bản bộ nhớ, màu sắc, thư viện ảnh và kiểm tra tồn kho thực tế theo từng chi nhánh.
- **Tìm cửa hàng gần nhất:** Tích hợp bản đồ MapLibre GL, Geoapify và truy vấn tọa độ không gian MongoDB (`2dsphere`) để định vị chi nhánh lân cận.
- **Giỏ hàng & thanh toán trực tuyến:** Hỗ trợ thanh toán qua cổng **VNPay Sandbox** (xác thực chữ ký HMAC-SHA512), thanh toán khi nhận hàng (COD), áp dụng khuyến mãi và chính sách bảo hành.
- **Gợi ý sản phẩm cá nhân hóa:** Hệ thống gợi ý dựa trên nội dung (**TF-IDF** + độ tương đồng Cosine) kết hợp lịch sử xem sản phẩm của người dùng.
- **Trợ lý tư vấn AI:** Kết hợp **Rasa** (phân loại ý định & truy xuất dữ liệu) cùng **Google Gemini** để phản hồi tự nhiên bằng tiếng Việt kèm thẻ sản phẩm trực quan.
- **Tài khoản & đánh giá:** Đăng nhập bằng email/mật khẩu hoặc **Google OAuth 2.0**, xác thực OTP qua email, theo dõi đơn hàng, yêu cầu đổi trả và viết đánh giá sản phẩm.

### Admin Portal (Quản trị chuỗi cửa hàng)
- **Tổng quan & báo cáo:** Theo dõi doanh thu, tỷ lệ trạng thái đơn hàng, hiệu suất chi nhánh và sản phẩm bán chạy theo mốc thời gian bằng biểu đồ Recharts.
- **Quản lý sản phẩm & nội dung:** Quản lý sản phẩm đa biến thể, trình soạn thảo mô tả (SunEditor), tải ảnh qua Cloudinary, cấu hình danh mục, thương hiệu, banner, khuyến mãi và chính sách bảo hành.
- **Quản lý kho đa chi nhánh:** Theo dõi tồn kho theo biến thể/chi nhánh; hỗ trợ tạo **phiếu nhập kho**, **phiếu xuất kho** và **chuyển kho nội bộ** có quy trình phê duyệt và in phiếu.
- **Quản lý đơn hàng & bán tại quầy (POS):** Xử lý vòng đời đơn hàng, cập nhật trạng thái thanh toán/vận chuyển và tạo đơn trực tiếp tại quầy có kiểm soát tồn kho chi nhánh.
- **Phân quyền chi tiết (RBAC):** Quản lý người dùng, vai trò và quyền hạn theo từng phân hệ bằng **CASL**, kết hợp gán phạm vi chi nhánh cho nhân viên.

### Điểm nhấn kỹ thuật
- **Chống bán vượt tồn kho (Concurrency Control):** Sử dụng **Redis Distributed Lock** với Lua script `Compare-And-Delete` nguyên tử để tránh race condition khi nhiều đơn hàng trừ cùng một biến thể tồn kho.
- **Tối ưu hiệu năng truy vấn:** Kết hợp **TanStack React Query v5** ở phía client (caching, deduplication, đồng bộ cache giữa Admin và Storefront) và **Redis** ở phía server.
- **Huấn luyện gợi ý tự động:** Mô hình TF-IDF được lưu bền vững trên MongoDB và tự động cập nhật định kỳ qua `@nestjs/schedule`.

---

## Kiến trúc hệ thống

```mermaid
flowchart LR
    Client["TechShop Client (React 19 · Vite 6 · React Query)"]
    API["TechShop Server (NestJS 11 · JWT/OAuth · CASL)"]
    Mongo[("MongoDB (Core Data · 2dsphere · TF-IDF)")]
    Redis[("Redis (Cache · Distributed Lock)")]
    Cloud["External Services (Cloudinary · VNPay · SMTP · Geoapify)"]
    AI["AI Pipeline (Rasa NLU · Google Gemini)"]

    Client -->|REST API & Cookie| API
    Client -->|Map Tiles & Geocode| Cloud
    API --> Mongo
    API --> Redis
    API --> Cloud
    API --> AI
```

---

## Công nghệ sử dụng

| Tầng hệ thống | Công nghệ & thư viện chính |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, React Router DOM 7, Tailwind CSS 4, Ant Design 5, TanStack React Query 5 |
| **UI & Visualization** | Recharts, MapLibre GL (`react-map-gl`), Turf.js, SunEditor, React Icons (`lucide`), React Slick |
| **Backend** | NestJS 11, TypeScript 5, Mongoose (MongoDB), Passport (JWT, Local, Google OAuth 2.0), CASL |
| **Caching & Concurrency** | Redis (`ioredis`), Atomic Lua Distributed Lock, `@nestjs/schedule` |
| **AI & Recommendation** | Google Generative AI (Gemini), Rasa Webhook, Natural (TF-IDF) |
| **Tích hợp ngoài** | Cloudinary (Upload ảnh), VNPay Sandbox (Thanh toán), Nodemailer (SMTP Mail), Geoapify |

---

## Cấu trúc dự án

```text
techshop/
├── client/                     # Ứng dụng Frontend (React + Vite)
│   ├── src/
│   │   ├── components/         # Component dùng chung, Storefront & Admin
│   │   ├── constants/          # Hằng số quyền hạn, enum trạng thái
│   │   ├── contexts/           # Context toàn cục (Auth, App state)
│   │   ├── helpers/            # Hàm xử lý định dạng, phân quyền
│   │   ├── hooks/              # Custom React hooks
│   │   ├── layouts/            # Layout Storefront & Admin
│   │   ├── lib/                # Cấu hình TanStack Query & query keys
│   │   ├── pages/
│   │   │   ├── admin/          # 13 phân hệ quản trị (Dashboard, Order, Product, Warehouse, ...)
│   │   │   ├── app/            # Đăng nhập, đăng ký, quên mật khẩu, OAuth callback
│   │   │   └── users/          # Trang chủ, danh sách, chi tiết SP, giỏ hàng, đơn hàng
│   │   ├── routes/             # Khai báo router & bảo vệ route
│   │   ├── services/           # Lớp gọi API (Axios)
│   │   └── styles/             # Hệ thống CSS dùng chung
│   └── package.json
│
├── server/                     # Ứng dụng Backend (NestJS)
│   ├── src/
│   │   ├── auth/               # Xác thực JWT, Refresh Token, Google OAuth, OTP
│   │   ├── banner/             # Quản lý banner quảng cáo
│   │   ├── benefit/            # Chính sách khuyến mãi & bảo hành
│   │   ├── branch/             # Quản lý chi nhánh & tọa độ cửa hàng
│   │   ├── brand/              # Quản lý thương hiệu
│   │   ├── cart/               # Giỏ hàng người dùng
│   │   ├── casl/               # Ability factory & kiểm tra phân quyền động
│   │   ├── category/           # Danh mục & trường cấu hình thông số động
│   │   ├── chatbot/            # Tích hợp Rasa + Google Gemini AI
│   │   ├── cloundinary/        # Dịch vụ upload/xóa ảnh trên Cloudinary
│   │   ├── common/             # Guards, Interceptors, Exception Filters
│   │   ├── config/             # Cấu hình MongoDB, Multer
│   │   ├── dashboard/          # API thống kê doanh thu & vận hành
│   │   ├── inventory/          # Tồn kho, nhập/xuất kho & chuyển kho liên chi nhánh
│   │   ├── mail/               # Gửi email OTP, xác nhận đơn hàng
│   │   ├── order/              # Đặt hàng, cập nhật trạng thái, đơn POS tại quầy
│   │   ├── payment/            # Xử lý thanh toán & callback VNPay
│   │   ├── permission/         # Quản lý danh mục quyền hạn
│   │   ├── product/            # Quản lý sản phẩm & biến thể
│   │   ├── recommendation/     # Gợi ý sản phẩm TF-IDF & lịch sử xem
│   │   ├── redis/              # Redis client & Distributed Lock service
│   │   ├── review/             # Đánh giá & bình luận sản phẩm
│   │   ├── role/               # Quản lý vai trò
│   │   ├── tfidf-mode/         # Lưu trữ mô hình TF-IDF trên MongoDB
│   │   ├── user/               # Quản lý tài khoản & địa chỉ người dùng
│   │   └── main.ts             # Điểm khởi chạy ứng dụng NestJS
│   └── package.json
│
├── docs/
│   └── screenshots/            # Ảnh chụp màn hình giao diện Admin Portal
│
└── README.md
```

---

## Hướng dẫn cài đặt

### Yêu cầu hệ thống
- **Node.js** `>= 20.x` và **npm** `>= 10.x`
- **MongoDB** (Atlas hoặc bản cài cục bộ)
- **Redis** (tùy chọn nhưng khuyến nghị để kích hoạt caching và distributed lock)
- Tài khoản các dịch vụ ngoài nếu dùng đầy đủ tính năng: Cloudinary, Google OAuth, Gmail App Password, Geoapify, Google AI Studio (Gemini), VNPay Sandbox.

### 1. Clone kho mã nguồn

```bash
git clone https://github.com/lai-tran-the-vinh/techshop.git
cd techshop
```

### 2. Cài đặt và chạy Backend (`server`)

```bash
cd server
npm install
```

Tạo tệp `server/.env` theo mẫu ở mục [Cấu hình biến môi trường](#cấu-hình-biến-môi-trường), sau đó khởi chạy ở chế độ phát triển:

```bash
npm run start:dev
```

Mặc định API chạy tại `http://localhost:8080` (theo giá trị `PORT` trong `.env`).

### 3. Cài đặt và chạy Frontend (`client`)

Mở terminal mới tại thư mục gốc dự án:

```bash
cd client
npm install
```

Tạo tệp `client/.env` theo mẫu ở mục [Cấu hình biến môi trường](#cấu-hình-biến-môi-trường), sau đó khởi chạy:

```bash
npm run dev
```

Ứng dụng web sẽ chạy tại `http://localhost:5173`.

### 4. (Tùy chọn) Chạy Chatbot Rasa cục bộ

Để sử dụng đầy đủ trợ lý tư vấn AI, tải và khởi chạy máy chủ Rasa từ kho [chatbot-training](https://github.com/lai-tran-the-vinh/chatbot-training), sau đó trỏ `VITE_RASA_URL` về endpoint webhook cục bộ (mặc định `http://localhost:5005/webhooks/rest/webhook`).

---

## Cấu hình biến môi trường

> [!IMPORTANT]
> Không commit tệp `.env` chứa khóa bí mật, mật khẩu cơ sở dữ liệu hoặc API key thật lên kho mã nguồn công khai.

### Client (`client/.env`)

```env
# Địa chỉ Backend API
VITE_SERVER_URL=http://localhost:8080

# Endpoint webhook của Rasa Chatbot (khi chạy cục bộ)
VITE_RASA_URL=http://localhost:5005/webhooks/rest/webhook

# Public key của Geoapify cho tính năng bản đồ & tìm chi nhánh
VITE_REACT_APP_GEOAPIFY_PUBLIC_KEY=your_geoapify_public_key
```

### Server (`server/.env`)

<details>
<summary><strong>Xem mẫu đầy đủ cho <code>server/.env</code></strong></summary>

```env
# Ứng dụng & CORS
NODE_ENV=development
PORT=8080
APP_NAME=TechShop
BASE_URL=http://localhost:8080
URL_REACT_FRONTEND=http://localhost:5173

# Cơ sở dữ liệu MongoDB
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/techshop_db?retryWrites=true&w=majority

# Xác thực JWT
JWT_ACCESS_TOKEN_SECRET=your_access_token_secret
JWT_ACCESS_EXPIRE=15m
JWT_REFRESH_TOKEN_SECRET=your_refresh_token_secret
JWT_REFRESH_EXPIRE=30d

# Google OAuth 2.0
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:8080/api/v1/auth/google/callback

# Redis (Cache & Distributed Lock)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_USERNAME=
REDIS_PASSWORD=

# Upload ảnh Cloudinary
CLOUDINARY_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Gửi email (Gmail SMTP)
MAIL_USER=your_email@gmail.com
MAIL_PASSWORD=your_gmail_app_password
EMAIL_FROM="TechShop <your_email@gmail.com>"

# AI & Bản đồ
GEMINI_API_KEY=your_gemini_api_key
GEOAPIFY_SECRET_KEY=your_geoapify_secret_key

# Thanh toán VNPay Sandbox
VNPAY_TMN_CODE=your_vnpay_tmn_code
VNPAY_HASH_SECRET=your_vnpay_hash_secret
```

</details>

---

## Scripts hữu ích

### Client (`/client`)

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy máy chủ phát triển Vite (`http://localhost:5173`) |
| `npm run build` | Đóng gói bản production vào thư mục `dist/` |
| `npm run preview` | Xem trước bản build production cục bộ |
| `npm run format` | Định dạng mã nguồn trong `src/` bằng Prettier |

### Server (`/server`)

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run start:dev` | Chạy NestJS ở chế độ watch (tự tải lại khi sửa code) |
| `npm run build` | Biên dịch TypeScript sang thư mục `dist/` |
| `npm run start:prod` | Chạy bản production từ `dist/main` |
| `npm run lint` | Kiểm tra và tự sửa lỗi ESLint |
| `npm run format` | Định dạng mã nguồn bằng Prettier |
| `npm run test` | Chạy bộ kiểm thử đơn vị (Jest) |
| `npm run test:e2e` | Chạy bộ kiểm thử End-to-End |

---

## Đóng góp

Mọi đóng góp nhằm cải thiện dự án đều được chào đón:

1. **Fork** kho mã nguồn này về tài khoản của bạn.
2. Tạo nhánh mới từ `main`:
   ```bash
   git checkout -b feat/ten-tinh-nang
   ```
3. Commit thay đổi theo chuẩn [Conventional Commits](https://www.conventionalcommits.org/):
   ```bash
   git commit -m "feat: mo ta ngan gon thay doi"
   ```
4. Đẩy nhánh lên GitHub và tạo **Pull Request** kèm mô tả chi tiết:
   ```bash
   git push origin feat/ten-tinh-nang
   ```

---

## Nhóm phát triển

- **Lại Trần Thế Vinh** — [@lai-tran-the-vinh](https://github.com/lai-tran-the-vinh)
- **Võ Quốc Việt**
