# Quy tắc tầng Backend Go (`backend/`)

## Cấu trúc chính
- `cmd/api/main.go`: điểm khởi động dịch vụ hợp nhất (Postgres, AMI, Realtime Hub, HTTP API).
- `internal/ami/`: parser AMI, client tự nối lại có backoff, `CallTracker` theo `Linkedid`, lệnh `Originate`/`Hangup`/`PJSIPReload`/`QueuePause`.
- `internal/httpapi/`: REST API, JWT/RBAC, CORS, `loginLimiter` (HTTP 429), phát ghi âm hỗ trợ `Range`.
- `internal/realtime/`: WebSocket Hub phân phòng theo tenant, Redis Presence có TTL.
- `internal/campaign/`: chiến dịch gọi ra (bộ quay số nhân viên trước, khách sau); kiểm tra bằng `node scripts/verify-campaign.mjs`.
- `internal/video/`: gọi video 1-1 qua LiveKit (token, webhook, đối chiếu phòng, tạm dừng queue); kiểm tra bằng `node scripts/verify-video.mjs`.
- `cmd/ai-worker` + `internal/ai/`: Kallo AI, tiến trình riêng nối với API qua bảng `ai_jobs`. Mỗi thư mục con một việc:
  `service` (cửa vào của backend), `worker` (lắp ráp), `jobs` (hàng đợi, thử lại), `pipeline` (các bước), `transcribe` (chép lời), `sensitive` (che số cá nhân), `numbers` (số đọc bằng chữ),
  `analyze` (LLM), `verify` (kiểm chứng bằng code), `review` (phần người sửa), `profile`, `usage`, `store`, `model` (hợp đồng dữ liệu).
- `internal/contracts/events.gen.go`: **file tự sinh**, không sửa tay — cập nhật `contracts/` rồi chạy `mingw32-make gen`.

## Lệnh chạy kiểm thử trên Windows (không cần cài Go cục bộ)
```powershell
docker run --rm -v "d:/Kallo:/src" -w /src/backend golang:1.23-alpine go test ./...
```
- Giữ tương thích Go 1.23 (`pgx/v5@v5.7.2`, `x/crypto@v0.32.0`).
- Sau khi sửa code Go: build lại container bằng `docker compose up -d --build backend` và chạy `node scripts/verify-e2e.mjs`.
