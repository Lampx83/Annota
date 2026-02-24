# Gợi ý cải tiến Annota

Tài liệu này liệt kê các hướng cải tiến có thể thực hiện cho ứng dụng Annota, ưu tiên theo tác động và độ khó.

---

## 1. Backend & lưu trữ (ưu tiên cao)

### 1.1 Đồng bộ Annotation lên backend ✅
- **Đã làm**: Bảng `annota_annotations`; GET/POST `/data` gửi/nhận `annotations`. Migration: `backend/migrations/annota-v2-annotations-memo-weight.sql` (và schema đầy đủ trong `annota-tables.sql` / `schema/portal-embedded.sql`).

### 1.2 Lưu thêm trường cho Memo và Code ✅
- **Đã làm**: Cột `memo_type` trên `annota_memos`; cột `weight`, `coder_id` trên `annota_codes`. Backend GET/POST đọc/ghi các trường này.
- **Code groups & Stop words**: Vẫn chỉ lưu localStorage; có thể thêm bảng/JSONB sau nếu cần đồng bộ đa thiết bị.

---

## 2. Trải nghiệm người dùng (UX)

### 2.1 Xác nhận trước khi xóa ✅
- Đã có: dialog xác nhận khi xóa thư mục, nguồn, mã, memo.

### 2.2 Phản hồi lưu / lỗi ✅
- Đã có: thanh trạng thái "Đang lưu…" / "Đã lưu." / "Lỗi lưu." khi dùng backend.

### 2.3 Phím tắt ✅
- `Escape`: đóng popover gán mã, đóng modal mã hóa từ khóa.
- `Ctrl/Cmd + S`: gửi lưu lên backend ngay.
- (Tùy chọn) Phím tắt chuyển tab Nguồn / Mã / Memo / Truy vấn.

### 2.4 Tìm kiếm ✅
- **Memo**: ô "Tìm trong memo (tiêu đề, nội dung)" trong sidebar Memo.
- **Mã**: ô "Tìm trong tên mã" trong sidebar Mã; cây mã lọc theo tên (giữ đường dẫn cha).

### 2.5 Systematic review & PRISMA workflow ✅
- **Đã làm**: View **Sàng lọc** với bảng nguồn (giai đoạn: title/abstract, full-text; quyết định: included, excluded, maybe; lý do loại trừ). Sơ đồ PRISMA tóm tắt (số bản ghi → sàng title/abstract → đánh giá full-text → included). **Tìm nguồn trùng lặp**: phát hiện cặp trùng theo title chuẩn hóa hoặc nội dung (đoạn đầu), hiển thị trong modal để xử lý thủ công. Screening lưu qua metadata (`screening_stage`, `screening_decision`, `screening_reason`) nên không cần migration DB.

---

## 3. Xuất & báo cáo

### 3.1 Xuất hình ảnh biểu đồ ✅
- Đã có: nút **Xuất SVG** trong Trực quan (bar, pie, treemap, radial, crosstab, network); tải file SVG của biểu đồ hiện tại.

### 3.2 REFI-QDA (QDPX)
- Xuất/nhập dự án theo chuẩn REFI-QDA để trao đổi với NVivo, MAXQDA, Atlas.ti. Cần đọc spec QDPX (XML), map nguồn/mã/memo/annotations sang định dạng chuẩn.

---

## 4. Trực quan hóa

### 4.1 Tùy chỉnh và tương tác
- Trục biểu đồ: cho phép đổi thứ tự mã (sort theo tên hoặc theo số lần mã hóa).
- Heat map: tùy chọn thang màu (xanh lá, xanh dương, đơn sắc).
- Sơ đồ liên kết mã: bố trí lực (force-directed) thay vì vòng tròn; click nút để highlight các cạnh liên quan.

### 4.2 Biểu đồ bổ sung
- **Timeline**: nếu metadata có trường ngày (date), trục thời gian theo nguồn hoặc theo mã (số lần mã hóa theo thời gian).
- **Sunburst**: cây mã phân cấp dạng sunburst (Recharts có thể hỗ trợ qua cấu trúc children).

---

## 5. Hiệu năng & kỹ thuật

### 5.1 Ảnh hưởng khi dữ liệu lớn
- Danh sách nguồn/mã rất dài: cân nhắc virtualisation (react-window / react-virtuoso) cho sidebar.
- Nguồn văn bản rất dài (vài chục nghìn ký tự): highlight và coding stripes có thể cần tối ưu (chunk, lazy render).
- Save debounce 800ms đã hợp lý; có thể thêm "Đang lưu" để người dùng yên tâm.

### 5.2 Code splitting
- Trang Trực quan (Recharts) có thể lazy load: `const VisualizationPanel = lazy(() => import('./VisualizationPanel'))` để giảm bundle ban đầu (hiện build đã cảnh báo chunk > 500KB).

---

## 6. Truy cập (a11y)

- ✅ Một số `aria-label` đã thêm (Thêm nguồn, Thêm mã, Thêm memo, Tìm memo, Tìm mã, Xuất SVG); thanh trạng thái lưu có `role="status"` và `aria-live="polite"`.
- Modal/popover: đóng bằng Escape (đã có).
- Biểu đồ: mô tả ngắn cho screen reader hoặc bảng dữ liệu thay thế (Recharts hỗ trợ một phần).

---

## 7. Kiểm thử & chất lượng

### 7.1 Unit test
- `wordFrequency.ts`: test tokenize, countWords, stop words.
- `store.ts`: test load/save (có thể dùng localStorage mock).

### 7.2 Integration / E2E
- Test API backend: GET/POST data, upload file (với file giả).
- (Tùy chọn) Playwright/Cypress: mở app, thêm nguồn, gán mã, chạy truy vấn, kiểm tra kết quả.

---

## 8. Roadmap dài hạn (đã nêu trong README)

- **Transcription**: chuyển âm thanh/video thành văn bản (backend/API bên ngoài).
- **Collaboration**: nhiều người cùng chỉnh một dự án (cần backend realtime hoặc merge).
- **Inter-coder agreement**: so sánh mã hóa giữa nhiều người (Kappa, Krippendorff α); cần `coder_id` và giao diện so sánh.
- **AI**: gợi ý mã, tóm tắt nguồn (tích hợp API LLM).

---

## Thứ tự gợi ý triển khai

1. ~~Nhanh, tác động rõ~~ ✅
2. ~~Quan trọng dữ liệu~~ ✅
3. ~~UX tiếp theo~~ ✅ (thêm aria-label cho nút chính)
4. **Nâng cao**: REFI-QDA; trực quan tùy chỉnh và bố trí lực cho sơ đồ mã; test tự động.
