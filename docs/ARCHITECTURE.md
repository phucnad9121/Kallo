# Kiến trúc hệ thống Kallo (AI Cloud Contact Center)

Kallo là nền tảng tổng đài ảo WebRTC đa tenant tích hợp giám sát thời gian thực và phân tích cuộc gọi bằng AI (STT + LLM), tổ chức theo 5 tầng độc lập nối nhau qua hợp đồng (`contracts/`).

## 1. Sơ đồ tổng thể

```mermaid
flowchart LR
  subgraph Client["Trình duyệt (WebRTC + HTTP/WS)"]
    SDK["Webphone SDK (<voice-widget> IIFE)"]
    DSH["Dashboard Vue 3"]
    CRM["Trang CRM Demo"]
  end

  subgraph Edge["Viễn thông (Docker)"]
    AST["Asterisk 20 (PJSIP WS/RTP/IVR/Queue/MixMonitor)"]
    TURN["Coturn (STUN/TURN 3478, UDP 49160-49200)"]
  end

  subgraph Core["Backend Go (127.0.0.1:8080)"]
    API["Core HTTP API + JWT/RBAC + RateLimit"]
    ADP["AMI Adapter + Call Tracker + Provisioning"]
    RT["Realtime WS Hub + Redis Presence"]
    AI["ai-worker (tiến trình riêng: STT + LLM)"]
  end

  subgraph Data["Lưu trữ dùng chung"]
    PG["PostgreSQL 16 (CDR, Users, Ext, Queues, Insights)"]
    RD["Redis 7 (Presence TTL)"]
    VOL["Volume recordings & pjsip_generated"]
  end

  CRM --> SDK
  SDK <-->|"SIP over WS :8088 + RTP/ICE"| AST
  SDK -.->|"TURN Relay (Wi-Fi/4G)"| TURN
  DSH <-->|"REST /api/v1 + WS /ws"| API
  API --> RT
  ADP <-->|"AMI :5038 (nội bộ)"| AST
  ADP -->|"CallEnded / Presence"| API
  ADP -->|"Sự kiện miền"| RT
  API --> PG
  RT --> RD
  AST -->|"Ghi WAV 2 chiều"| VOL
  VOL -->|"Đọc Range + STT"| API
  AI <-->|"ai_jobs / ai_analyses"| PG
  VOL --> AI
```

## 2. Trách nhiệm từng tầng

| Tầng | Thư mục | Công nghệ | Trách nhiệm chính |
| --- | --- | --- | --- |
| Hạ tầng & Viễn thông | `infra/`, `docker-compose.yml` | Asterisk 20, Coturn, Postgres, Redis | Định tuyến SIP/WebRTC, IVR `1900`, Queue `sales`/`support`, ghi âm `MixMonitor` 2 chiều (`<id>.wav`, `-in.wav`, `-out.wav`), TURN relay. |
| Hợp đồng | `contracts/`, `scripts/gen-contracts.mjs` | JSON Schema, OpenAPI 3, `.d.ts` | Nguồn chân lý duy nhất cho sự kiện miền/WS, REST API và API công khai của SDK; `mingw32-make gen` sinh mã Go & TypeScript. |
| Backend Core | `backend/` | Go 1.23, `pgx/v5`, WebSocket | AMI client/tracker, provisioning PJSIP nóng, REST API (JWT + RBAC + CORS + rate-limit), phát audio HTTP `Range`, WS Hub, Redis Presence, AI Pipeline. |
| Webphone SDK | `packages/sdk/` | TypeScript, `sip.js`, Vue 3 Custom Element | Thư viện WebRTC + widget `<voice-widget>` bọc Shadow DOM, đóng gói 1 file IIFE (`dist/voice-sdk.iife.js`) nhúng bằng 1 thẻ `<script>`. |
| Dashboard & CRM | `packages/dashboard/`, `demo/` | Vue 3, Pinia, Tailwind, Font Awesome | Quản trị máy nhánh/hàng đợi/IVR, giám sát realtime, lịch sử CDR + nghe lại + AI insight, biểu đồ thống kê, trang CRM demo Screen Pop & Click-to-Call. |

## 3. Luồng dữ liệu chính

1. **Cuộc gọi WebRTC:** `<voice-widget>` đăng ký SIP qua `ws://localhost:8088/ws` → Asterisk định tuyến `_1XX` bằng `${PJSIP_DIAL_CONTACTS(${EXTEN})}` (đổ chuông mọi tab), `600` (echo) hoặc `1900` (IVR → Queue).
2. **Ghi âm → CDR → Realtime:** `MixMonitor` ghi 3 file WAV vào volume `recordings` → AMI báo `Hangup` → `CallTracker` gom theo `Linkedid` phát `CallEnded` → Backend lưu CDR chống trùng vào Postgres, đẩy `call.ended` lên WebSocket `/ws` và ghi việc vào bảng `ai_jobs`.
3. **Phân tích AI:** `ai-worker` nhận việc từ `ai_jobs` → chép lời từng kênh → che số cá nhân → LLM rút kết luận kèm câu trích → code đối chiếu câu trích và con số với bản chữ → lưu `ai_analyses` → backend phát `call.ai_done`. Chi tiết ở mục Kallo AI.

## 4. Quy tắc an toàn & vận hành

- Cổng nhạy cảm (`5038` AMI, `5432` Postgres, `6379` Redis, `8080` Backend) chỉ gắn `127.0.0.1` trong phát triển; AMI chặn `0.0.0.0/0` trong `manager.conf`.
- Không commit `.env`, `pjsip_dev_extensions.conf` hay API key vào git.
- Kiểm tra toàn hệ thống bằng `mingw32-make verify`, `node scripts/verify-e2e.mjs`, `scripts/verify-turn-relay.sh`, `scripts/verify-security.sh`.

## Tích hợp hệ thống ngoài (CRM)
- Xác thực: `Authorization: Bearer kallo_sk_…` (admin tạo ở `POST /integration/api-keys`), kiểm tra bằng `GET /integration/verify`.
- Nhiều khách hàng: CRM giữ một key của tenant `default` (nhà vận hành) và gửi `X-Kallo-Tenant: <tenant>` để thao tác
  thay từng khách; admin `default` nạp số (`POST /pbx/dids`, loại `hotline` đầu tiên là số gọi ra) và máy nhánh theo cách đó.
- Webhook: `POST` JSON `{id, type, tenant_id, created_at, data}`; `type` là `call.ended` (CDR + `recording_url`) hoặc `call.ai_done`.
- Chữ ký: `X-Kallo-Signature: t=<unix>,v1=<hex>`, `v1 = HMAC-SHA256(secret, "<t>.<raw body>")`. Chấp nhận nếu một `v1` bất kỳ khớp
  (sau xoay vòng có hai `v1` trong 24 giờ). Từ chối nếu `t` lệch quá 5 phút; dùng `id` để bỏ sự kiện trùng.
- Bên nhận trả 2xx trong 10 giây; lỗi thì thử lại sau 10s, 1m, 5m, 30m, 2h. Hàng đợi nằm trong bộ nhớ, nên CRM
  đối soát định kỳ bằng `GET /calls?since=` để bù sự kiện mất khi backend khởi động lại.
- `recording_url` hết hạn theo `RECORDING_URL_TTL`; cần URL mới thì gọi `GET /calls/lookup?linked_id=`.

## Kallo AI
- Lõi không gắn với ngành nào: khác biệt giữa các web nằm trong *hồ sơ phân tích* (từ vựng, tiêu chí, cảnh báo, trường cần lấy, bảng giá). Mã ở `backend/internal/ai/`.
- LLM chỉ đề xuất. Kết luận không có câu trích thật thì bị loại; con số không khớp thì mang trạng thái `needs_review`. Không rõ ai là nhân viên thì không chấm.
- Phần người dùng sửa lưu ở cột riêng, chạy lại không mất. Số cá nhân tách sang bảng `ai_personal_values` (chưa mã hóa), LLM và API chỉ thấy bản che; `?reveal=true` chỉ cho quản lý, có ghi log.
- Worker tắt giữa chừng thì việc được nhận lại, kênh đã chép lời không gửi lại. Hết hạn mức tháng thì dừng với `budget_exceeded`.
- Web ngoài: `POST /ai/analyses` (file hoặc bản chữ) → webhook `call.ai_done` → nhúng `<kallo-insight>` bằng token ngắn hạn mở đúng một phân tích.
- Đo chất lượng: `make ai-eval`; thử tích hợp: `node scripts/verify-ai.mjs`.

## Tách tenant ở tầng Asterisk
- Máy nhánh 101 của tenant `acme` là endpoint `101@acme.<SIP_DOMAIN_SUFFIX>`; PJSIP nhận diện theo `user@domain` của header From,
  nên các tenant trùng số không lẫn nhau. Người dùng vẫn bấm `101`; voice-token trả `domain` để SDK ghép URI.
- Endpoint gắn `TENANT`; dialplan `[sub-tenant]` dựng `TDOMAIN`/`QPREFIX`, mọi tra cứu theo tenant: gọi nội bộ, `blacklist/<tenant>`,
  `pbx/<tenant>/bh_*`, `kallo/ring/<tenant>`, ChanSpy, queue `<tenant>-<tên>` (tenant `default` giữ tên cũ).
- Backend tách tenant từ tên kênh `PJSIP/<số>@<domain>-…` (`internal/tenancy`) để CDR, sự kiện WebSocket, webhook và presence vào đúng tenant.
- Tạo tenant: `POST /api/v1/tenants` (admin tenant `default`) tạo admin và queue; backend sinh `pjsip_generated/queues.conf`.
  Số DID gọi vào: AstDB `did/<số>` = tenant, `didroute/<số>` = đích; ring group `rg/<tenant>/<7XX>`; lời chào tải lên vào volume `tenant_sounds`.
- `domain_alias` cho `localhost`/`127.0.0.1` giữ tương thích softphone đăng nhập bằng mật khẩu của tenant `default`.

## Ngưỡng tải 1 node (`make load-test`)
SIPp gọi vào endpoint tạm `loadtest` (tự tạo/xóa), số 1001 = phát âm thanh + MixMonitor 2 chiều, giữ máy 30s.
Đo ngày 2026-12-24 trên Docker Desktop 4 vCPU (máy dev), RTP thường không SRTP, không CDR/AI:
- Cấu hình hiện tại `rtp.conf` 10000–10100: **tối đa 51 cuộc đồng thời**, cuộc thứ 52 trở đi bị từ chối (hết cổng RTP); CPU Asterisk ~53% của 1 lõi.
- Nới tạm dải RTP 10000–20000: 100/200/400/600/800 cuộc đều đạt 100%, CPU đỉnh ~1,9 lõi, RAM ~340 MB ở 800 cuộc.
- Nút thắt là dải cổng RTP, không phải CPU. Production cần nới `rtpstart/rtpend` + cổng compose + tường lửa (mỗi cuộc 2 cổng/kênh).
- Chưa tính: WebRTC DTLS-SRTP (tốn CPU hơn), cuộc gọi bắc cầu 2 bên, ghi CDR/AI của backend; cần đo lại trên VPS đích.

### Gọi video kèm thoại (`node scripts/load-test-video.mjs`)
Đo ngày 2026-12-26 trên cùng máy dev 4 vCPU, bộ tạo tải chạy chung máy, 60 giây; mỗi phòng thử nặng hơn cuộc 1-1 thật khoảng 1,5 lần:
- 10 phòng video + 5 cuộc thoại: LiveKit trung bình 54%, đỉnh 100% của một lõi, RAM 441 MB, gửi ra 47 Mbps, mất gói video cao nhất 0,17%.
- Thoại không mất gói; gói trễ trên 100 ms là 0,17%, bằng lúc không có video.
- 20 phòng: mất gói video lên 1,4%, thoại vẫn đủ gói. Vì vậy giữ `VIDEO_MAX_ACTIVE=10`; đo lại trên VPS trước khi nâng.
