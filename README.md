# Annota

Ứng dụng **phân tích dữ liệu định tính** (qualitative data analysis), có thể chạy độc lập hoặc nhúng trong Research Portal (research.neu.edu.vn).

## Tính năng

### Quản lý và tổ chức dữ liệu
- **Thư mục**: Tạo cấu trúc thư mục, phân loại nguồn theo dự án/chủ đề; lọc nguồn theo thư mục.
- **Metadata**: Gắn thuộc tính cho nguồn (người tham gia, thời gian, địa điểm và thuộc tính tùy chỉnh).
- **Nguồn văn bản**: Thêm/sửa nội dung tài liệu (phỏng vấn, ghi chú, bài báo). **Tải file lên** (PDF, Word, TXT) khi dùng backend — file lưu MinIO, text trích xuất tự động. **Nhân bản nguồn**: nút sao chép bên cạnh mỗi nguồn để tạo bản sao (tên thêm " (bản sao)").
- **Mã (nodes)**: **Gộp mã**: chọn một mã, chọn "Gộp mã này vào" → chọn mã đích → Gộp; tất cả mã hóa của mã nguồn (và mã con) chuyển sang mã đích, mã nguồn bị xóa.

### Mã hóa (Coding)
- **Cây mã (nodes)**: Tạo mã/chủ đề phân cấp, tùy màu, sửa/xóa.
- **Mã hóa thủ công**: Chọn đoạn văn trong nguồn → gán vào mã (popover chọn node). Tùy chọn **trọng số mã** (code weight).
- **Mã hóa tự động theo từ khóa**: Nhập danh sách từ/cụm từ → chọn mã → chạy mã hóa trên nguồn đang chọn hoặc toàn bộ.
- **Coding stripes**: Thanh màu bên cạnh nội dung nguồn, hiển thị vị trí mã hóa (bật/tắt được).
- **Nhóm mã (code groups)**: Tạo nhóm mã, lọc theo nhóm khi truy vấn và ma trận.

### Tìm kiếm và truy vấn
- **Tìm văn bản**: Tìm từ/khái niệm trong nội dung đã mã hóa.
- **Tần suất từ**: Phân tích toàn bộ hoặc nguồn đang chọn; **từ loại trừ (stop words)** mặc định + tùy chỉnh (mỗi dòng một từ).
- **Truy vấn mã**: Chọn nhiều mã → tìm nội dung được gán **Và** (cùng nguồn có tất cả mã) hoặc **Hoặc** (có ít nhất một mã). Có thể lọc theo nhóm mã.
- **Ma trận mã**: Nguồn × Mã (số lần mã hóa).
- **Crosstab theo thuộc tính**: Bảng Thuộc tính × Mã (vd. theo người tham gia).
- **Trùng mã (overlap)**: Ma trận số đoạn văn cùng được gán hai mã.

### Ghi chú và memo
- **Annotation**: Chọn đoạn văn → thêm ghi chú gắn với đoạn; xem/xóa trong "Ghi chú trong nguồn". Có thể thêm ghi chú khi chưa tạo mã.
- **Memo**: Tạo memo gắn với nguồn/mã; chọn **loại memo** (Memo, Commentary, Theory). Nút "Tạo memo tóm tắt từ nguồn" để tạo memo gắn nguồn.

### Sàng lọc (Systematic review & PRISMA)
- **View Sàng lọc**: Tab **Sàng lọc** trên thanh công cụ mở bảng sàng lọc nguồn theo workflow kiểu Covidence/Rayyan.
- **Giai đoạn & quyết định**: Mỗi nguồn có **Giai đoạn** (Title/Abstract, Full-text), **Quyết định** (Included, Excluded, Maybe) và **Lý do loại trừ** (khi Excluded). Dữ liệu lưu trong metadata (`screening_stage`, `screening_decision`, `screening_reason`), đồng bộ backend như các metadata khác.
- **Sơ đồ PRISMA (tóm tắt)**: Trong view Sàng lọc hiển thị số liệu: Bản ghi xác định → Sàng lọc title/abstract (đã sàng, loại) → Đánh giá full-text (đã đánh giá, loại) → Nghiên cứu included. Tự cập nhật theo dữ liệu sàng lọc.
- **Tìm nguồn trùng lặp**: Nút **Tìm nguồn trùng lặp** phát hiện cặp nguồn có thể trùng theo title (chuẩn hóa) hoặc nội dung (đoạn đầu). Modal liệt kê các cặp để người dùng xem và xử lý thủ công (gộp hoặc đánh dấu), không tự xóa.

### Trực quan hóa
- **Biểu đồ cột / tròn / Treemap / vòng / đám mây mã**: **Sắp xếp** theo tên (A→Z, Z→A) hoặc theo số lần mã hóa (tăng/giảm dần).
- **Biểu đồ cột**: Số lần mã hóa theo từng mã (node).
- **Biểu đồ tròn (Pie)**: Phân bố phần trăm mã hóa theo mã.
- **Treemap mã**: Ô hình chữ nhật theo tỷ lệ số lần mã hóa, màu theo mã.
- **Biểu đồ vòng (Radial)**: Biểu đồ thanh vòng theo mã.
- **Đám mây mã (Code cloud)**: Tên mã hiển thị với kích thước font theo tần suất mã hóa.
- **Heat map (Nguồn × Mã)**: Bảng nhiệt — cường độ màu theo số lần mã hóa từng nguồn × mã.
- **So sánh theo thuộc tính**: Biểu đồ cột xếp chồng theo giá trị metadata (vd. người tham gia) và mã.
- **Liên kết mã (Network)**: Sơ đồ nút–cạnh: mỗi mã là một nút, cạnh nối hai mã nếu có đoạn văn cùng được gán cả hai; độ dày cạnh = số lần đồng xuất hiện.
- **Theo người mã hóa (Inter-coder)**: Bảng Mã × Coder (số lần mã hóa). Dùng khi gán `coder_id` cho mã hóa để so sánh nhiều người mã.
- **Word cloud**: Đám mây từ theo tần suất (sau khi chạy Tần suất từ trong Truy vấn).

### Xuất báo cáo
- **Xuất bảng mã hóa**: CSV (nguồn, mã, trích dẫn, vị trí, trọng số nếu có).
- **Xuất trích dẫn**: CSV (nguồn, mã, trích dẫn).
- **Xuất cho XLSTAT/SPSS/Excel**: CSV gồm nguồn, mã, trích dẫn, vị trí và toàn bộ metadata.

### Lưu trữ dữ liệu
- **Có backend (Portal hoặc backend riêng)**: Dữ liệu đồng bộ PostgreSQL (nguồn, mã, mã hóa, memo, **ghi chú đoạn / annotations**); file tải lên lưu MinIO (prefix `annota/{user_id}/`). Trạng thái **Đang lưu / Đã lưu / Lỗi** hiển thị khi dùng backend. **Ctrl/Cmd+S** gửi lưu ngay.
- **Không backend / chưa đăng nhập**: Dữ liệu chỉ lưu trên trình duyệt (localStorage).
- **Migration v2**: Nếu đã có schema annota cũ, chạy `backend/migrations/annota-v2-annotations-memo-weight.sql` để thêm bảng annotations và cột memo_type, weight (coder_id).

---

## Chạy và phát triển

### Chạy đầy đủ (frontend + backend riêng)

1. **Backend**
   ```bash
   cd AI-Apps/Annota/backend
   cp .env.sample .env   # sửa POSTGRES_*, MINIO_*, CORS_ORIGIN
   npm install
   # Tạo bảng: psql -f migrations/annota-tables.sql (hoặc dùng chung DB với Portal)
   npm run dev
   ```
   Backend chạy tại `http://localhost:3002`. API: `GET/POST /api/annota/data`, `POST /api/annota/upload`, `GET /api/annota/download/:key`. Dev không session: dùng header `X-User-Id: <uuid>` (UUID trong `ai_portal.users`).

2. **Frontend**
   ```bash
   cd AI-Apps/Annota
   echo 'VITE_ANNOTA_API_URL=http://localhost:3002' >> .env
   npm install
   npm run dev
   ```
   Mở http://localhost:5173.

### Chạy chỉ frontend (dev hoặc nhúng Portal)

```bash
cd AI-Apps/Annota
npm install
npm run dev
```
Không set `VITE_ANNOTA_API_URL` → gọi cùng origin (khi embed trong Portal sẽ dùng `/api/annota` của Portal). Dữ liệu lưu localStorage nếu không có backend.

### Build và đóng gói cho Portal

- **Build**: `npm run build` (base `./`) hoặc `npm run build:basepath` (nhúng tại `/embed/annota`).
- **Đóng gói zip**: `npm run pack` hoặc `npm run pack:basepath` → file `dist/annota-app-package.zip`. Upload trong Research Portal (Admin → Ứng dụng → Cài từ file .zip).
- Sau khi cài, Annota xuất hiện trong menu ứng dụng (vd. `https://research.neu.edu.vn/embed/annota`).

---

## Cấu trúc dự án

- **Frontend**: `src/App.tsx` (giao diện chính), `src/api.ts` (client API), `src/store.ts`, `src/types.ts`, `src/utils/wordFrequency.ts`, `src/embed-config.ts`, `src/portal-theme.ts`. `package/manifest.json` khai báo app cho Portal.
- **Backend** (`backend/`): `src/server.ts` (Express, mount `/api/annota`), `src/routes/annota.ts` (upload MinIO, CRUD PostgreSQL), `src/lib/db.ts`, `migrations/annota-tables.sql`. Auth: NextAuth JWT (cookie) hoặc header `X-User-Id` (dev).

**Công nghệ**: React 18, TypeScript, Vite, Tailwind CSS 4, Lucide React, Recharts (frontend); Express, PostgreSQL, MinIO (backend).

---

## Có thể cải tiến thêm

Xem **[IMPROVEMENTS.md](./IMPROVEMENTS.md)** để biết các gợi ý tiếp theo (REFI-QDA, kiểm thử, v.v.). Đã áp dụng: **xác nhận trước khi xóa**; **Escape** đóng popover/modal; **đồng bộ annotations + memo_type + weight** lên backend; **Đang lưu / Đã lưu / Lỗi**; **Ctrl/Cmd+S** lưu; **tìm trong memo** và **lọc mã theo tên**; **Xuất SVG** biểu đồ trong Trực quan; **aria-label** cho nút chính.
