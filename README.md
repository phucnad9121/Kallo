<p align="center"><img src=".github/assets/kallo-logo.png" alt="Kallo" width="420"></p>

**Tổng đài ảo WebRTC mã nguồn mở, có gọi video 1-1 và AI phân tích cuộc gọi.**

![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Go](https://img.shields.io/badge/Go-1.23-00ADD8?logo=go) ![Vue 3](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs) ![Asterisk](https://img.shields.io/badge/Asterisk-22-F68F1E) ![LiveKit](https://img.shields.io/badge/LiveKit-1.14-1F6FEB) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker) ![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)

Kallo là tổng đài ảo tự vận hành: Asterisk xử lý cuộc gọi, backend Go quản lý và điều khiển, SDK Web Component một file giúp nhúng softphone vào bất kỳ website hay CRM nào. Khách không cần tài khoản vẫn gọi video được qua một đường link. Khi cuộc gọi kết thúc, AI chép lời, tóm tắt và chấm điểm, mỗi kết luận đều kèm câu trích để nghe lại.

## Tính năng chính

| Nhóm | Nội dung |
|---|---|
| **Tổng đài lõi** | Máy nhánh PJSIP/WebRTC, IVR, hàng đợi, ring group (đổ cùng lúc/lần lượt), ghi âm MixMonitor tách hai chiều, giờ làm việc + hộp thư thoại, chặn số, gọi lại cuộc nhỡ, ChanSpy nghe lén/nhắc bài, định tuyến SIP trunk/DID, tách dialplan theo doanh nghiệp |
| **Chiến dịch gọi ra** | Nhập khách bằng CSV, đổ chuông nhân viên rảnh rồi mới quay số khách, giới hạn giờ gọi và số lần thử, hẹn gọi lại |
| **Gọi video 1-1** | Nhân viên gửi link, khách mở trên trình duyệt; HD 720p qua LiveKit, tự giảm nét khi mạng yếu, dự phòng TCP và TURN/TLS, tự tạm dừng hàng đợi khi đang gọi |
| **WebRTC & SDK** | `voice-sdk.iife.js` (SIP.js) + component `<voice-widget>` (Shadow DOM), voice-token ngắn hạn, giữ máy/tắt tiếng/DTMF/chuyển máy, tự nối lại, kiểm tra micro trước khi gọi, chẩn đoán ICE/TURN |
| **Dashboard** | Bàn làm việc gọi một chạm, danh bạ và ghi chú dùng chung, danh sách cần gọi lại, thanh cuộc gọi ở mọi trang, tìm nhanh, menu theo vai trò, giám sát thời gian thực, thống kê và SLA hàng đợi |
| **Kallo AI** | Chép lời theo từng người nói, tóm tắt, việc cần làm, số tiền/số điện thoại/ngày hẹn, chấm theo tiêu chí tự đặt, cảnh báo; chỗ chưa chắc thì chờ người xác nhận. Có báo cáo, hạn mức chi phí, che số cá nhân, API nhận file từ web khác và widget `<kallo-insight>` |
| **Tích hợp** | API key theo doanh nghiệp, webhook ký HMAC có hàng đợi thử lại bền vững, link ghi âm ký tạm thời, đối soát CDR |

## Kiến trúc

```mermaid
flowchart LR
  SDK["Voice SDK và voice-widget"]
  DSH["Vue 3 Dashboard"]
  GST["Khách mở link video"]
  API["Go Backend: REST + WebSocket hub"]
  AMI["Go Backend: AMI client + call tracker"]
  AIW["ai-worker (tiến trình riêng)"]
  SDK -- "SIP over WSS + SRTP" --> AST["Asterisk 22 (PJSIP)"]
  SDK -. "STUN/TURN" .-> TURN["Coturn"]
  SDK -- "voice-token" --> API
  DSH -- "REST / WS" --> API
  AMI <-- "AMI :5038" --> AST
  DSH -- "hình và tiếng" --> LK["LiveKit (tùy chọn)"]
  GST -- "hình và tiếng" --> LK
  API <-- "tạo phòng / webhook" --> LK
  API --> PG[("PostgreSQL")]
  API --> RD[("Redis: presence")]
  AIW -- "bảng ai_jobs" --> PG
  AIW --> STT["Groq Whisper STT"]
  AIW --> LLM["LLM (OpenAI-compatible)"]
```

## Công nghệ

| Tầng | Công nghệ | Vai trò |
|---|---|---|
| Telephony | Asterisk 22 (PJSIP), Coturn | Điều khiển cuộc gọi, media WebRTC, xuyên NAT |
| Video | LiveKit 1.14 (`video` profile) | Phòng gọi video 1-1, tách khỏi phần thoại |
| Backend | Go 1.23, `pgx` v5, stdlib `net/http` | REST, WebSocket, AMI, cấp phát cấu hình, `ai-worker` chạy riêng |
| Dữ liệu | PostgreSQL, Redis | Lưu CDR, khách hàng, cấu hình, việc AI; trạng thái agent |
| Frontend & SDK | Vue 3, Pinia, Tailwind, Vite, SIP.js 0.21 | Dashboard, widget softphone và widget AI (mỗi widget một file IIFE) |
| AI | Groq Whisper, OpenAI-compatible LLM | Gỡ băng và phân tích cuộc gọi |
| Vận hành | Docker Compose, Caddy (`prod` profile), fail2ban | Triển khai, TLS, chống dò mật khẩu SIP |

## Cấu trúc thư mục

```text
backend/            Go API và ai-worker (cmd/{api,ai-worker,ai-eval}, internal/{ami,httpapi,realtime,ai,webhook,tenancy,...}, migrations)
packages/dashboard  Dashboard quản trị Vue 3 (chạy ở :5173)
packages/sdk        VoiceSDK + <voice-widget>, build ra dist/voice-sdk.iife.js
packages/ai-widget  <kallo-insight>: nhúng kết quả phân tích AI vào web ngoài
contracts/          openapi.yaml, events.schema.json, sdk.d.ts (hợp đồng gốc; `make gen`)
infra/              cấu hình asterisk/, coturn/, livekit/, caddy/, fail2ban/, backup/
scripts/            sinh secrets/máy nhánh, triển khai, đo tải và các script kiểm tra verify-*
docs/               tài liệu kiến trúc và vận hành
samples/, testdata/ cuộc gọi mẫu để chấm AI và bộ sự kiện AMI mẫu
```

## Chạy nhanh

**Yêu cầu:** Docker có Compose v2, `make` (Windows dùng `mingw32-make`), Git Bash trên Windows. Node 20+ chỉ cần khi build SDK hoặc chạy `scripts/*.mjs`.

```bash
git clone https://github.com/phucnad9121/Kallo.git && cd Kallo
cp .env.example .env
make up                  # sinh secrets + máy nhánh 101/102 rồi bật toàn bộ dịch vụ
docker compose ps        # mọi dịch vụ phải ở trạng thái healthy
curl http://127.0.0.1:8081/ready
```

- Dashboard: <http://localhost:5173>. Đăng nhập bằng `ADMIN_EMAIL` và `ADMIN_PASSWORD` trong `.env`.
- Trang chủ có danh sách **Hoàn tất cài đặt** dẫn qua từng bước: máy nhánh, nhân viên, hàng đợi, trunk, đầu số, định tuyến. Kết nối máy nhánh rồi gọi số `600` để nghe lại tiếng của chính mình.
- Bật AI: điền `GROQ_API_KEY` trong `.env` rồi chạy `docker compose up -d`. Bật gọi video: đặt `COMPOSE_PROFILES=video` trong `.env` rồi chạy cùng lệnh đó; `make down` cũng sẽ tắt luôn LiveKit.
- Sau khi kéo code mới, build lại image: `docker compose up -d --build`.
- Lệnh hữu ích: `make logs`, `make cli`, `make reload`, `make smoke`, `make verify LAYER="docs infra"`, `make backup`.

| Biến | Ý nghĩa | Ví dụ / mặc định |
|---|---|---|
| `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `AMI_SECRET`, `JWT_SECRET`, `TURN_PASSWORD` | Mật khẩu dịch vụ (`make secrets` tự điền) | ngẫu nhiên |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Tài khoản admin Dashboard (mật khẩu ≥ 12 ký tự) | `admin@kallo.local` |
| `SIP_DOMAIN_SUFFIX`, `VOICE_WS_URL`, `VOICE_TOKEN_TTL` | Hậu tố tên miền SIP theo doanh nghiệp; WebSocket SIP và thời hạn voice-token trả cho SDK | `kallo.local`, `ws://localhost:8088/ws`, `1h` |
| `TURN_EXTERNAL_IP`, `TURN_URLS`, `ASTERISK_PUBLIC_IP` | Cấu hình NAT/TURN cho thiết bị ở xa | để trống khi dev |
| `PUBLIC_BASE_URL`, `RECORDING_URL_TTL` | Địa chỉ gốc và thời hạn link ghi âm ký tạm thời | `http://localhost:8081`, `1h` |
| `GROQ_API_KEY`, `STT_*`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Cấu hình Kallo AI, chi tiết trong `.env.example` | `openai/gpt-oss-120b` |
| `LIVEKIT_API_SECRET`, `LIVEKIT_NODE_IP`, `VIDEO_MAX_ACTIVE` | Khóa LiveKit (`make secrets` tự điền), IP trình duyệt gửi hình tới, số phòng tối đa | ngẫu nhiên, `127.0.0.1`, `10` |
| `WEB_BIND` | Địa chỉ mở Dashboard; `0.0.0.0` để máy khác trong mạng vào được. Các cổng nội bộ luôn chỉ mở trên `127.0.0.1` khi dev | `127.0.0.1` |
| `KALLO_DOMAIN`, `ACME_EMAIL` | TLS qua Caddy cho `--profile prod` | `localhost` |
| `ALERT_WEBHOOK_URL`, `ALERT_TELEGRAM_BOT_TOKEN`, `ALERT_TELEGRAM_CHAT_ID`, `ALERT_ENV` | Cảnh báo khi Asterisk/AMI/Postgres/Redis mất kết nối (chu kỳ `HEALTH_INTERVAL`); triển khai lại bằng `make deploy` | trống = chỉ ghi log |
| `BACKUP_HOUR`, `BACKUP_KEEP`, `RECORDING_RETENTION_DAYS` | Lịch sao lưu và thời gian giữ ghi âm | `2`, `7`, `0` (giữ mãi) |

## Triển khai lên VPS

1. Trỏ DNS về máy chủ, đặt `KALLO_DOMAIN`, `ACME_EMAIL`, `PUBLIC_BASE_URL` và các biến NAT/TURN trong `.env`.
2. Chạy `make secrets`, rồi `make firewall`. Dùng video thì đặt `LIVEKIT_NODE_IP` là IP công khai trước bước này.
3. Chạy `BRANCH=main make deploy`: kéo code, sao lưu, build, đợi `/ready`. Kèm video: `PROFILES="--profile prod --profile video"`. Dialplan thay đổi thì chạy `make reload`. Lệnh này ngắt các cuộc đang gọi, nên làm ngoài giờ.

## Nhúng vào web khác

```html
<meta charset="utf-8">
<voice-widget token-url="https://your-host/api/v1/voice-token" token="USER_JWT"></voice-widget>
<script src="https://your-host/sdk/voice-sdk.iife.js"></script>
<script type="module">
  // Hoặc điều khiển bằng code; jwt là token đăng nhập của nhân viên.
  const sdk = new window.KalloVoiceSDK.VoiceSDK({
    tokenProvider: () => fetch('https://your-host/api/v1/voice-token', { method: 'POST', headers: { Authorization: `Bearer ${jwt}` } }).then((r) => r.json()),
  });
  await sdk.register();
  await sdk.call('102');
</script>
```

Dashboard phục vụ sẵn hai file `/sdk/voice-sdk.iife.js` và `/sdk/kallo-insight.iife.js`. Phương thức, sự kiện, cách build và cài bằng npm: [packages/sdk/README.md](packages/sdk/README.md). Nhúng kết quả AI: [packages/ai-widget/README.md](packages/ai-widget/README.md).

## Tổng quan API & thời gian thực

| Nhóm | Endpoint (tiền tố `/api/v1`) |
|---|---|
| Xác thực & sức khỏe | `POST /auth/login`, `GET /health`, `GET /ready` |
| Tài nguyên tổng đài | `/extensions`, `/queues`, `/agents`, `/blacklist`, `/pbx/{trunks,dids,routes,ring-groups,greeting,business-hours,privacy}`, `/tenants` |
| Cuộc gọi & thống kê | `/campaigns`, `/calls`, `/calls/{id}/recording`, `/calls/{id}/insight`, `/calls/chanspy`, `/callbacks`, `/customers`, `/stats/{daily,agents,sla}` |
| Voice & video | `POST /voice-token`, `/video/calls`, `/video/calls/{id}/{join,end}`, `POST /video/guest/join` |
| Kallo AI | `/ai/{analyses,reports,profiles,settings}` |
| Tích hợp (API key) | `/integration/{verify,api-keys,webhooks,extensions}`, `/calls/lookup`, `/recordings/{id}` có chữ ký |

- WebSocket `GET /ws` (JWT, phòng theo doanh nghiệp) đẩy các sự kiện `call.ringing`, `call.answered`, `call.ended`, `call.ai_done`, `agent.status`, `video.updated`.
- Schema: [contracts/openapi.yaml](contracts/openapi.yaml), [contracts/events.schema.json](contracts/events.schema.json). Kiến trúc và số đo tải: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Thiết kế gọi video: [docs/PBX_CALL_CONTROLS.md](docs/PBX_CALL_CONTROLS.md). Việc còn lại: [ROADMAP.md](ROADMAP.md).

## Đóng góp

1. Fork rồi tạo nhánh từ `dev`: `git checkout -b feat/<topic> origin/dev`.
2. Commit một dòng theo Conventional Commits (`feat(phạm-vi): ...`). Chạy `make verify` và `make docs-lint`.
3. Mở PR vào nhánh **`dev`**. Chỉ dùng PJSIP (không `chan_sip`); không copy code AGPL.

## License

Phát hành theo giấy phép [MIT](LICENSE).
