<p align="center"><img src=".github/assets/kallo-logo.png" alt="Kallo" width="420"></p>

**Tổng đài ảo WebRTC mã nguồn mở, tích hợp AI phân tích cuộc gọi.**

![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Go](https://img.shields.io/badge/Go-1.23-00ADD8?logo=go) ![Vue 3](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs) ![Asterisk](https://img.shields.io/badge/Asterisk-22-F68F1E) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker) ![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)

Kallo là tổng đài ảo tự vận hành: Asterisk xử lý cuộc gọi, backend Go quản lý và điều khiển, SDK Web Component một file giúp nhúng softphone vào bất kỳ website hay CRM nào. Khi cuộc gọi kết thúc, AI tự gỡ băng ghi âm, tóm tắt và chấm điểm cuộc trò chuyện.

## Tính năng chính

| Nhóm | Nội dung |
|---|---|
| **Tổng đài lõi** | Máy nhánh PJSIP/WebRTC, IVR, hàng đợi, ring group (đổ cùng lúc/lần lượt), ghi âm MixMonitor tách hai chiều, giờ làm việc + hộp thư thoại, chặn số, gọi lại cuộc nhỡ, ChanSpy nghe lén/nhắc bài, định tuyến SIP trunk/DID, tách dialplan theo doanh nghiệp |
| **WebRTC & SDK** | `voice-sdk.iife.js` (SIP.js) + component `<voice-widget>` (Shadow DOM), voice-token ngắn hạn, giữ máy/tắt tiếng/DTMF/chuyển máy, tự nối lại, kiểm tra micro trước khi gọi, chẩn đoán ICE/TURN |
| **Dashboard quản trị** | Vue 3 + Pinia + Tailwind: máy nhánh, hàng đợi, agent, IVR, lịch sử cuộc gọi kèm trình phát ghi âm, giám sát thời gian thực, thống kê và SLA hàng đợi |
| **Kallo AI** | Chép lời theo từng người nói, tóm tắt, việc cần làm, số tiền/số điện thoại/ngày hẹn, chấm theo tiêu chí tự đặt, cảnh báo; mọi kết luận kèm mốc giây để nghe lại, chỗ chưa chắc thì chờ người xác nhận. Có báo cáo, hạn mức chi phí, che số cá nhân, API nhận file từ web khác và widget `<kallo-insight>` |
| **Tích hợp** | API key theo doanh nghiệp, webhook ký HMAC có hàng đợi thử lại bền vững, link ghi âm ký tạm thời, đối soát CDR |

## Kiến trúc

```mermaid
flowchart LR
  subgraph Client
    SDK["voice-sdk.iife.js / &lt;voice-widget&gt;"]
    DSH["Vue 3 Dashboard"]
  end
  subgraph Backend["Go Backend"]
    API["REST API + WebSocket hub"]
    AMI["AMI client + call tracker"]
  end
  AIW["ai-worker (tiến trình riêng)"]
  SDK -- "SIP over WSS + SRTP" --> AST["Asterisk 22 (PJSIP)"]
  SDK -. "STUN/TURN" .-> TURN["Coturn"]
  SDK -- "voice-token" --> API
  DSH -- "REST / WS" --> API
  AMI <-- "AMI :5038" --> AST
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
| Backend | Go 1.23, `pgx` v5, stdlib `net/http` | REST, WebSocket, AMI, cấp phát cấu hình, pipeline AI |
| Dữ liệu | PostgreSQL, Redis | Lưu CDR/cấu hình, trạng thái agent |
| Frontend | Vue 3, Pinia, Tailwind, Vite | Dashboard và widget SDK |
| SDK | SIP.js 0.21, IIFE bundle | Softphone nhúng |
| AI | Groq Whisper, OpenAI-compatible LLM | Gỡ băng và phân tích cuộc gọi |
| Vận hành | Docker Compose, Caddy (`prod` profile), fail2ban | Triển khai, TLS, chống dò mật khẩu SIP |

## Cấu trúc thư mục

```text
backend/            Go API và ai-worker (cmd/{api,ai-worker,ai-eval}, internal/{ami,httpapi,realtime,ai,webhook,tenancy,...}, migrations)
packages/dashboard  Dashboard quản trị Vue 3 (chạy ở :5173)
packages/sdk        VoiceSDK + <voice-widget>, build ra dist/voice-sdk.iife.js
packages/ai-widget  <kallo-insight>: nhúng kết quả phân tích AI vào web ngoài
contracts/          openapi.yaml, events.schema.json, sdk.d.ts (hợp đồng gốc; `make gen`)
infra/              cấu hình asterisk/, coturn/, caddy/, fail2ban/, backup/
scripts/            sinh secrets/máy nhánh và các script kiểm tra verify-*
docs/               tài liệu kiến trúc và vận hành
testdata/           bộ sự kiện AMI mẫu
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
- Sau khi kéo code mới, build lại image: `docker compose up -d --build`.
- Lệnh hữu ích: `make logs`, `make cli`, `make reload`, `make smoke`, `make verify LAYER="docs infra"`, `make backup`.

| Biến | Ý nghĩa | Ví dụ / mặc định |
|---|---|---|
| `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `AMI_SECRET`, `JWT_SECRET`, `TURN_PASSWORD` | Mật khẩu dịch vụ (`make secrets` tự điền) | ngẫu nhiên |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Tài khoản admin Dashboard (mật khẩu ≥ 12 ký tự) | `admin@example.com` |
| `SIP_DOMAIN_SUFFIX` | Hậu tố tên miền SIP theo doanh nghiệp | `kallo.local` |
| `VOICE_WS_URL`, `VOICE_TOKEN_TTL` | WebSocket SIP và thời hạn voice-token trả cho SDK | `ws://localhost:8088/ws`, `1h` |
| `TURN_EXTERNAL_IP`, `TURN_URLS`, `ASTERISK_PUBLIC_IP` | Cấu hình NAT/TURN cho thiết bị ở xa | để trống khi dev |
| `PUBLIC_BASE_URL`, `RECORDING_URL_TTL` | Địa chỉ gốc và thời hạn link ghi âm ký tạm thời | `http://localhost:8081`, `1h` |
| `GROQ_API_KEY`, `STT_*`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Cấu hình Kallo AI, chi tiết trong `.env.example` | `openai/gpt-oss-120b` |
| `KALLO_DOMAIN`, `ACME_EMAIL` | TLS qua Caddy cho `--profile prod` | `localhost` |
| `ALERT_WEBHOOK_URL`, `ALERT_TELEGRAM_BOT_TOKEN`, `ALERT_TELEGRAM_CHAT_ID`, `ALERT_ENV` | Cảnh báo khi Asterisk/AMI/Postgres/Redis mất kết nối (chu kỳ `HEALTH_INTERVAL`); triển khai lại bằng `make deploy` | trống = chỉ ghi log |
| `BACKUP_HOUR`, `BACKUP_KEEP`, `RECORDING_RETENTION_DAYS` | Lịch sao lưu và thời gian giữ ghi âm | `2`, `7`, `0` (giữ mãi) |

Các cổng dịch vụ nội bộ chỉ mở trên `127.0.0.1` khi dev.

## Nhúng Voice SDK

```html
<meta charset="utf-8">
<voice-widget token-url="https://your-host/api/v1/voice-token" token="USER_JWT"></voice-widget>
<script src="voice-sdk.iife.js"></script>
<script>
  // Hoặc điều khiển bằng code:
  const { VoiceSDK } = window.KalloVoiceSDK;
  const sdk = new VoiceSDK({
    tokenProvider: () => fetch('/api/v1/voice-token', { method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` } }).then((r) => r.json()),
  });
  sdk.on('incomingCall', () => sdk.answer());
  await sdk.register();
  await sdk.call('102');
</script>
```

Build: `cd packages/sdk && npm install && npm run build`. Đầy đủ phương thức, sự kiện và mã lỗi: [packages/sdk/README.md](packages/sdk/README.md).

## Tổng quan API & thời gian thực

| Nhóm | Endpoint (tiền tố `/api/v1`) |
|---|---|
| Xác thực & sức khỏe | `POST /auth/login`, `GET /health`, `GET /ready` |
| Tài nguyên tổng đài | `/extensions`, `/queues`, `/agents`, `/blacklist`, `/pbx/{trunks,dids,routes,ring-groups,greeting,business-hours,privacy}`, `/tenants` |
| Cuộc gọi & thống kê | `/calls`, `/calls/{id}/recording`, `/calls/{id}/insight`, `/calls/chanspy`, `/callbacks`, `/customers`, `/stats/{daily,agents,sla}` |
| Voice | `POST /voice-token` |
| Kallo AI | `/ai/{analyses,reports,profiles,settings}`, nhúng web: [packages/ai-widget/README.md](packages/ai-widget/README.md) |
| Tích hợp (API key) | `/integration/{verify,api-keys,webhooks,extensions}`, `/calls/lookup`, `/recordings/{id}` có chữ ký |

- WebSocket `GET /ws` (JWT, phòng theo doanh nghiệp) đẩy các sự kiện `call.ringing`, `call.answered`, `call.ended`, `call.ai_done`, `agent.status`.
- Schema: [contracts/openapi.yaml](contracts/openapi.yaml), [contracts/events.schema.json](contracts/events.schema.json).

## Đóng góp

1. Fork rồi tạo nhánh từ `dev`: `git checkout -b feat/<topic> origin/dev`.
2. Commit một dòng theo Conventional Commits (`feat(phạm-vi): ...`). Chạy `make verify` và `make docs-lint`.
3. Mở PR vào nhánh **`dev`**. Chỉ dùng PJSIP (không `chan_sip`); không copy code AGPL.

## License

Phát hành theo giấy phép [MIT](LICENSE).
