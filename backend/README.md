# Annota Backend

API backend cho ứng dụng Annota: upload file (MinIO), lưu/đọc dữ liệu (PostgreSQL).

## Endpoints

| Method | Path | Mô tả |
|--------|------|--------|
| GET | /health | Health check |
| GET | /api/annota/data | Lấy toàn bộ dữ liệu (folders, sources, nodes, codes, memos) của user |
| POST | /api/annota/data | Ghi đè dữ liệu (sync từ frontend) |
| POST | /api/annota/upload | Upload file (PDF/Word/TXT) → MinIO, trả về key + extractedText |
| GET | /api/annota/files | Danh sách file của user trong MinIO |
| GET | /api/annota/download/:key | Tải file (key thuộc user) |
| DELETE | /api/annota/file/:key | Xóa file (key thuộc user) |

## Auth

- **NEXTAUTH_SECRET** có giá trị: xác thực bằng session NextAuth (cookie) — dùng khi tích hợp Portal.
- **Không set NEXTAUTH_SECRET**: chế độ dev, chấp nhận header `X-User-Id: <uuid>` (UUID phải tồn tại trong `ai_portal.users`).

## Chạy

```bash
cp .env.sample .env
# Sửa .env: POSTGRES_*, MINIO_*, CORS_ORIGIN
npm install
psql -h ... -U ... -d your_db -f migrations/annota-tables.sql
npm run dev
```

Mặc định chạy tại http://localhost:3002.
