# Lộ trình 1 tháng: Tổng đài ảo tích hợp AI (Go + Vue 3 + WebRTC + SDK)

> File này viết để bạn đọc và để đưa cho Claude Code làm theo từng bước.
> Cách dùng với Claude Code: đặt file này vào gốc repo, tạo thêm `CLAUDE.md` (mẫu ở mục 9), rồi mỗi ngày giao một bước ("Làm Ngày 3 trong ROADMAP.md").

---

## 0. Phạm vi: phải có / nên có / bỏ nếu trễ

**Phải có (MVP, nếu thiếu là đồ án không chạy):**
1. Hai trình duyệt gọi nhau có tiếng qua Asterisk (WebRTC), có ghi âm.
2. Khách gọi vào → IVR → Queue → Agent nghe máy bằng webphone.
3. Backend Go nghe AMI, lưu lịch sử cuộc gọi (CDR) vào PostgreSQL, đẩy sự kiện real-time lên giao diện.
4. Dashboard Vue: quản lý extension/queue, xem CDR, nghe lại ghi âm.
5. SDK `voice-sdk.js` nhúng vào một trang CRM demo, có popup khi có cuộc gọi đến.
6. AI sau cuộc gọi: gỡ băng, tóm tắt, cảm xúc.

**Nên có (làm nếu kịp):** Click-to-call từ CRM, transcript đồng bộ với audio, biểu đồ thống kê, Blind Transfer.

**Bỏ nếu trễ:** Multi-tenant đầy đủ (nhưng vẫn để cột `tenant_id` trong DB ngay từ đầu để khỏi sửa lại), SIP Trunk thật, outbound campaign / predictive dialer, AI real-time trong lúc gọi.

---

## 1. Kiến trúc và cấu trúc repo (monorepo)

```
kallo/
├── CLAUDE.md
├── ROADMAP.md                  # file này
├── docker-compose.yml
├── infra/
│   ├── asterisk/conf/          # pjsip.conf, extensions.conf, http.conf, manager.conf, queues.conf, rtp.conf
│   ├── asterisk/sounds/        # file lời chào IVR
│   └── coturn/turnserver.conf
├── backend/                    # Go
│   ├── cmd/api/main.go
│   ├── internal/
│   │   ├── domain/             # entity: Agent, Extension, Queue, CallLog...
│   │   ├── usecase/            # logic nghiệp vụ
│   │   ├── repository/         # Postgres (pgx/sqlc), Redis
│   │   ├── delivery/http/      # REST handler + middleware JWT
│   │   ├── delivery/ws/        # WebSocket hub
│   │   ├── ami/                # AMI client + event parser + call tracker
│   │   └── ai/                 # STT client, LLM client, worker
│   └── migrations/
├── packages/
│   ├── sdk/                    # VoiceSDK (TypeScript, bọc SIP.js) + widget custom element
│   └── dashboard/              # Vue 3 + TS + Tailwind + Pinia
├── demo/
│   ├── softphone-test.html     # test 2 tab thuần HTML (Tuần 1)
│   └── crm-demo.html           # trang CRM giả nhúng SDK
└── docs/
```

**Luồng dữ liệu:**
```
Browser (SIP.js) ──WSS──> Asterisk <──AMI(TCP 5038)── Go backend ──> PostgreSQL / Redis
       └──── RTP/DTLS-SRTP (qua Coturn nếu cần) ────┘        │
                                                              ├─WebSocket──> Dashboard / Widget
                                                              └─asynq──> Worker AI (Groq STT → LLM)
```

---

## 2. Repo và tài liệu tham khảo

Cột "Trạng thái" cho biết mình đã mở được trang đó trong phiên làm việc này hay chưa. Mình **không thấy được ngày commit cuối** nên bạn hãy tự kiểm tra tab Commits trước khi dùng.

| Dùng cho | Link | Trạng thái / ghi chú |
|---|---|---|
| Hướng dẫn cấu hình Asterisk cho WebRTC (chính thức) | https://docs.asterisk.org/Configuration/WebRTC/Configuring-Asterisk-for-WebRTC-Clients/ | Đã mở. Bắt đầu từ đây cho `http.conf`/`pjsip.conf` |
| Docker image Asterisk | https://github.com/andrius/asterisk | Đã mở. Hỗ trợ tag đến 23.x; tag `latest`/`stable` đang trỏ 22.x |
| Coturn (TURN/STUN) | https://github.com/coturn/coturn | Đã mở. Có image `coturn/coturn` |
| SIP.js (thư viện SIP cho trình duyệt) | https://github.com/onsip/SIP.js | Đã mở. MIT. Docs: https://sipjs.com |
| Webphone tham khảo giao diện và luồng | https://github.com/InnovateAsterisk/Browser-Phone | Đã mở. **AGPL-3.0: chỉ đọc để học, không copy code** vào SDK của bạn |
| Go AMI client | https://github.com/ivahaev/amigo | Đã mở. Không thấy license trên trang, hãy kiểm tra file LICENSE. Có thể tự viết client AMI (xem Ngày 9) |
| Hàng đợi job Go + Redis | https://github.com/hibiken/asynq | Đã mở. MIT |
| JsSIP (phương án thay SIP.js) | https://github.com/versatica/JsSIP | Chưa mở lại, thư viện nổi tiếng |
| Web framework Go | https://github.com/gin-gonic/gin hoặc https://github.com/go-chi/chi | Chưa mở lại |
| WebSocket Go | https://github.com/gorilla/websocket | Chưa mở lại |
| PostgreSQL driver / sinh code SQL / migration | https://github.com/jackc/pgx · https://github.com/sqlc-dev/sqlc · https://github.com/golang-migrate/migrate | Chưa mở lại |
| Redis client | https://github.com/redis/go-redis | Chưa mở lại |
| Mẫu Clean Architecture Go | https://github.com/bxcodec/go-clean-arch | Chưa mở lại, chỉ tham khảo cách chia tầng |
| Vue 3, Pinia, Vite | https://github.com/vuejs/core · https://github.com/vuejs/pinia · https://github.com/vitejs/vite | Chưa mở lại |
| Vue Custom Element (widget) | https://vuejs.org/guide/extras/web-components | Chưa mở lại, tài liệu chính thức |
| Waveform khi nghe lại ghi âm | https://github.com/katspaugh/wavesurfer.js | Chưa mở lại |
| Gọi LLM từ Go | https://github.com/anthropics/anthropic-sdk-go · https://github.com/sashabaranov/go-openai (dùng được cho endpoint kiểu OpenAI như Groq) | Chưa mở lại |
| Groq Speech-to-Text (Whisper) | https://console.groq.com/docs/speech-to-text | Chưa mở lại, đọc kỹ giới hạn dung lượng file và model hỗ trợ |
| Hệ thống tổng đài hoàn chỉnh (chỉ đọc ý tưởng, không ôm) | https://github.com/omnileads/ominicontacto · https://github.com/wazo-platform | Chưa mở lại |

Mẹo tìm thêm: trên GitHub tìm `asterisk ami golang`, `sip.js vue webphone`, `asterisk docker webrtc`, và lọc theo "Recently updated". Bỏ qua repo dùng `chan_sip`/`sip.conf` (cấu hình cũ, dự án này dùng PJSIP).

---

## 3. TUẦN 1 (Ngày 1–7): Lõi viễn thông và WebRTC

**Mục tiêu tuần:** hai tab trình duyệt gọi nhau có tiếng, có ghi âm, có IVR và Queue cơ bản. Chưa viết Go.

### Ngày 1: Dựng hạ tầng bằng Docker Compose
- Việc làm: `docker-compose.yml` gồm `asterisk`, `coturn`, `postgres`, `redis`. Mount `infra/asterisk/conf` vào `/etc/asterisk`. Mount một volume chung `recordings` để sau này backend đọc file ghi âm.
- Tham khảo: image `andrius/asterisk` (chọn tag 22 LTS), image `coturn/coturn`.
- Lưu ý: nếu chạy Docker Desktop (Windows/macOS), `network_mode: host` không hoạt động như Linux. Hãy map một dải cổng RTP nhỏ (ví dụ `10000-10100/udp`) và đặt cùng dải đó trong `rtp.conf`.
- Xong khi: `docker compose up` chạy, vào được CLI bằng `docker exec -it <asterisk> asterisk -rvvv`.

### Ngày 2: Cấu hình PJSIP + WebSocket + 2 extension
- Việc làm: `http.conf` bật server (cổng 8088 ws; 8089 wss nếu cần), `pjsip.conf` có `transport-wss`, hai endpoint `101` và `102` dùng `webrtc=yes`, `aors`, `auth`; `extensions.conf` có context cho gọi nội bộ `_1XX` → `Dial(PJSIP/${EXTEN})`.
- Tham khảo: trang docs.asterisk.org ở mục 2 (có sẵn mẫu `[transport-wss]`, `[webrtc_client]`).
- Mẹo: dev trên `localhost` dùng `ws://` cổng 8088 là đủ (trình duyệt coi localhost là bối cảnh an toàn nên vẫn xin được micro). Khi test từ máy khác hoặc điện thoại thì phải dùng `wss://` + chứng chỉ (dùng `mkcert`).
- Dùng `dtls_auto_generate_cert=yes` ở endpoint cho dev.
- Xong khi: `pjsip show endpoints` thấy 101 và 102; `http show status` thấy cổng đang nghe.

### Ngày 3: Trang HTML thuần gọi 2 tab
- Việc làm: `demo/softphone-test.html` dùng SIP.js (CDN hoặc bundle): form đăng ký (extension, mật khẩu), ô nhập số, nút Gọi/Nghe/Cúp, thẻ `<audio>` phát tiếng.
- Tham khảo: https://sipjs.com (SimpleUser), và đọc cấu trúc UI của Browser-Phone (chỉ để học).
- Xong khi: tab A đăng ký 101, tab B đăng ký 102, gọi hai chiều có tiếng. **Đây là cột mốc quan trọng nhất của cả tháng.**
- Nếu "đổ chuông được nhưng không có tiếng": kiểm tra theo thứ tự `direct_media=no`, `rtp_symmetric=yes`, `force_rport=yes`, `rewrite_contact=yes`, `externip`/`local_net` ở transport, dải cổng RTP có được map không, `ice_support=yes`.

### Ngày 4: Ghi âm
- Việc làm: trong dialplan thêm `MixMonitor(/var/spool/asterisk/recordings/${UNIQUEID}.wav)` (có thể thêm `${STRFTIME(...)}`) ngay khi cuộc gọi được nhấc máy. Đảm bảo volume `recordings` dùng chung với backend sau này.
- Tuỳ chọn hay: MixMonitor có tuỳ chọn ghi riêng từng chiều (`r(file)` và `t(file)`), rất có lợi cho phần AI vì biết ngay ai nói gì mà không cần nhận diện người nói.
- Xong khi: gọi xong thấy file `.wav` nghe được.

### Ngày 5: Coturn và kiểm tra qua mạng khác
- Việc làm: `infra/coturn/turnserver.conf` (realm, `use-auth-secret` hoặc `user=` tĩnh cho demo, dải cổng relay). Khai báo `stun_server`/`turn_server` ở cả Asterisk (`rtp.conf`) và trong cấu hình SIP.js (`iceServers`).
- Cách chắc chắn kiểm tra TURN: đặt `iceTransportPolicy: 'relay'` trong test page. Nếu gọi vẫn có tiếng thì TURN chạy đúng. Sau đó thử một thiết bị dùng 4G.
- Xong khi: gọi được cả khi ép đi qua relay.

### Ngày 6: IVR và Queue cơ bản
- Việc làm: `extensions.conf` có context cho số vào (ví dụ `1900`): `Answer` → `Background`/`Playback` lời chào → chờ DTMF (`WaitExten`) → `1` vào `Queue(sales)`, `2` vào `Queue(support)`. `queues.conf` khai báo hai queue, chiến lược `ringall` hoặc `leastrecent`. Thêm thành viên qua CLI (`queue add member PJSIP/101 to sales`) để test.
- Dùng lời chào ghi tạm bằng TTS ngoài hoặc file `.wav` 8kHz mono (xem docs Asterisk về định dạng sound).
- Xong khi: tab C đóng vai khách (extension 103) gọi `1900`, bấm 1, và agent 101 đổ chuông.

### Ngày 7: Đệm và dọn dẹp
- Chụp lại cấu hình chạy được, commit, viết `docs/week1-notes.md` (lỗi đã gặp và cách sửa). Nếu còn thời gian, thử thêm Hold/Transfer ngay trên trang test.

---

## 4. TUẦN 2 (Ngày 8–14): Backend Go

**Mục tiêu tuần:** Go kết nối AMI, lưu CDR, có REST API và WebSocket real-time.

### Ngày 8: Khung dự án + Database
- Việc làm: `go mod init`, cấu trúc như mục 1, cấu hình qua biến môi trường, migration (golang-migrate) cho các bảng:
  `tenants`, `users`, `agents`, `extensions`, `queues`, `queue_members`, `call_logs`, `call_ai_insights`.
- Gợi ý schema `call_logs`: `id, tenant_id, linked_id (unique), direction, caller, callee, agent_id, queue_id, started_at, answered_at, ended_at, duration, billsec, disposition, recording_path`.
- Mọi bảng có `tenant_id` (mặc định 1 tenant) để sau này mở rộng multi-tenant.
- Xong khi: migrate chạy, `GET /health` trả OK.

### Ngày 9: Client AMI
- Việc làm: kết nối TCP tới `asterisk:5038`, gửi `Action: Login`, đọc luồng dạng `Key: Value` ngăn cách bằng dòng trống, parse thành `map[string]string`, phát ra kênh (`chan Event`), tự reconnect khi mất kết nối. Hỗ trợ gửi Action kèm `ActionID` và đợi Response.
- Hai hướng: dùng `ivahaev/amigo` (nhanh, nhưng kiểm tra license và cách xử lý reconnect), hoặc để Claude Code tự viết (~200–300 dòng, dễ kiểm soát hơn và dễ test). Mình khuyên tự viết, rồi đọc amigo để so sánh.
- Tài liệu: tìm trên https://docs.asterisk.org phần "AMI Actions" và "AMI Events".
- Xong khi: log ra được các event `Newchannel`, `Hangup`, `BridgeEnter`, `QueueCallerJoin`... khi bạn gọi thử.

### Ngày 10: Call tracker → CDR
- Việc làm: gom event theo `Linkedid` thành một "cuộc gọi" (state machine: ringing → answered → ended). Khi `Hangup` cuối cùng của Linkedid thì ghi `call_logs`. Tự dựng CDR từ event vẫn chắc tay hơn việc dựa vào module CDR có sẵn.
- Xác định `recording_path` (theo quy ước tên file ở Ngày 4) và phát sự kiện nội bộ `CallEnded{id, recording_path}` để Tuần 4 dùng.
- Xong khi: gọi xong thấy một dòng đúng trong `call_logs` (đúng caller, callee, thời lượng, trạng thái).

### Ngày 11: REST API + Đăng nhập
- Việc làm: JWT login (admin/agent), CRUD `extensions`, `queues`, `queue_members`, `GET /calls` (lọc theo ngày/số/agent, phân trang), `GET /calls/:id/recording` (stream file, hỗ trợ HTTP Range để tua audio).
- Cấp phát extension: khi admin tạo extension, backend **sinh file `pjsip_generated.conf`** (được `#include` trong `pjsip.conf`) rồi gửi AMI `Command: pjsip reload`. Cách này nhanh hơn nhiều so với Asterisk Realtime + ODBC.
- Xong khi: tạo extension 104 bằng API → đăng ký được từ trình duyệt mà không sửa tay file cấu hình.

### Ngày 12: WebSocket hub + trạng thái Agent
- Việc làm: endpoint `/ws` (xác thực bằng JWT), hub phát sự kiện JSON: `call.ringing`, `call.answered`, `call.ended`, `agent.status`. Trạng thái agent (offline/available/busy/break) lưu trong Redis; cập nhật tự động theo event Asterisk (`ExtensionStatus`, `DeviceStateChange`) và theo yêu cầu của agent.
- Xong khi: mở trang test in sự kiện từ WebSocket khi gọi.

### Ngày 13: Click-to-call và điều khiển
- Việc làm: `POST /calls/originate {agent_ext, number}` dùng AMI `Originate` (gọi agent trước, nhấc máy xong nối sang khách). Thêm `POST /calls/:id/hangup` nếu cần.
- Xong khi: bấm gọi từ Postman, webphone của agent đổ chuông, nhấc máy thì số kia đổ chuông.

### Ngày 14: Test + đệm
- Viết unit test cho parser AMI và call tracker (dùng chuỗi event ghi sẵn). Dọn code, README backend.

---

## 5. TUẦN 3 (Ngày 15–21): SDK + Dashboard Vue

**Mục tiêu tuần:** có `voice-sdk.iife.js` nhúng được vào CRM giả, và dashboard quản trị chạy với dữ liệu thật.

### Ngày 15–16: VoiceSDK (TypeScript)
- Việc làm: `packages/sdk`, class `VoiceSDK` bọc SIP.js (dùng `SimpleUser` hoặc `UserAgent/Registerer/Inviter` nếu cần nhiều quyền kiểm soát):
  - `init({ server, extension, password, iceServers })`, `register()`, `unregister()`
  - `call(number)`, `answer()`, `hangup()`, `hold()`, `unhold()`, `mute()`, `unmute()`, `sendDTMF()`, `blindTransfer(target)`
  - Sự kiện (EventEmitter tối giản): `registered`, `incomingCall`, `callStarted`, `callEnded`, `error`, `connectionLost`, `reconnected`
  - Tự reconnect WebSocket với backoff, đăng ký lại sau khi nối lại
  - Quản lý thẻ `<audio>` ẩn cho âm thanh từ xa
- Tham khảo: https://sipjs.com (hướng dẫn `SimpleUser`), logic UI trong Browser-Phone (chỉ đọc).
- Xong khi: test thủ công đủ các thao tác trên 2 tab (hold, mute, transfer, mất mạng rồi nối lại).

### Ngày 17: Widget + build 1 file
- Việc làm: giao diện nổi góc phải dưới bằng Vue 3 `defineCustomElement` (Shadow DOM) thành `<voice-widget>`: bàn phím số, trạng thái, nút nghe/cúp/hold/mute, popup cuộc gọi đến. Cấu hình Vite library mode với `formats: ['iife']`, `inlineDynamicImports`, nhúng CSS vào JS (để chỉ cần 1 file). Gắn qua thuộc tính: `<voice-widget server="..." extension="101" token="...">`.
- Tham khảo: https://vuejs.org/guide/extras/web-components
- Xong khi: `dist/voice-sdk.iife.js` nhúng bằng 1 thẻ `<script>` vào một trang HTML trống, widget hiện lên và gọi được.

### Ngày 18: Dashboard: khung và quản lý
- Việc làm: `packages/dashboard` (Vue 3 + TS + Tailwind + Pinia + Vue Router): đăng nhập, layout, trang Extensions, Queues (thêm/xoá thành viên), cấu hình IVR (mức đơn giản: chọn file lời chào + map phím → queue), gọi API đã làm ở Tuần 2.
- Xong khi: tạo extension và queue từ UI, rồi đăng ký và gọi được ngay.

### Ngày 19: Dashboard: CDR, nghe lại, real-time
- Việc làm: trang lịch sử cuộc gọi (bảng, lọc, phân trang), trình phát ghi âm (wavesurfer.js hoặc `<audio>` thường nếu trễ), bảng điều khiển real-time từ WebSocket: danh sách agent + trạng thái, cuộc gọi đang diễn ra, số cuộc gọi hôm nay.
- Xong khi: gọi thử và thấy trạng thái đổi theo thời gian thực không cần reload.

### Ngày 20: CRM demo + Screen pop
- Việc làm: `demo/crm-demo.html` giả lập một CRM: danh sách khách hàng (dữ liệu mẫu có số điện thoại). Khi SDK phát `incomingCall`, tra số trong danh sách và bật popup thông tin khách (tên, lịch sử). Thêm nút "Gọi" cạnh mỗi khách (click-to-call qua SDK).
- Xong khi: demo trọn vẹn: khách gọi → CRM hiện đúng hồ sơ → nhấc máy trong widget.

### Ngày 21: Đệm
- Sửa lỗi, test lại trên Chrome + Firefox + Safari nếu có, dọn UI.

---

## 6. TUẦN 4 (Ngày 22–30): AI và hoàn thiện

**Mục tiêu tuần:** sau khi cúp máy, hệ thống tự gỡ băng, tóm tắt và đánh giá; chuẩn bị demo.

### Ngày 22: Hàng đợi job AI
- Việc làm: khi nhận `CallEnded` có `recording_path` và thời lượng đủ dài (ví dụ ≥ 5 giây), enqueue task `analyze_call{call_id}` bằng asynq (Redis). Worker lấy task, cập nhật trạng thái (`pending/processing/done/failed`) trong `call_ai_insights`, có retry và timeout.
- Tham khảo: https://github.com/hibiken/asynq
- Xong khi: cúp máy xong thấy task xuất hiện và được worker nhận (chưa cần gọi API thật).

### Ngày 23: Speech-to-Text
- Việc làm: gửi file ghi âm đến Groq Whisper (kiểu endpoint OpenAI-compatible), đặt ngôn ngữ `vi`. Lưu transcript kèm mốc thời gian từng đoạn (để đồng bộ với audio ở UI).
- Lưu ý cần kiểm tra: giới hạn dung lượng file của dịch vụ, định dạng được hỗ trợ (có thể cần chuyển `wav` → `mp3`/`flac` bằng `ffmpeg` trước khi gửi), và chất lượng tiếng Việt với audio điện thoại 8kHz. Chạy thử 3–5 cuộc gọi thật trước khi tin vào kết quả.
- Nếu đã ghi riêng hai chiều (Ngày 4): gỡ băng từng file rồi ghép theo mốc thời gian, nhãn "Agent"/"Khách".
- Xong khi: một cuộc gọi thật ra transcript đọc được.

### Ngày 24: Phân tích bằng LLM
- Việc làm: đưa transcript vào LLM (Claude hoặc Gemini) với prompt yêu cầu **chỉ trả về JSON** đúng schema: `summary`, `customer_intent`, `sentiment` (`positive|neutral|negative`), `topics[]`, `action_items[]`, `agent_score` (0–10), `agent_feedback`. Kiểm tra JSON hợp lệ, nếu sai thì thử lại một lần. Lưu vào `call_ai_insights`.
- Xong khi: mỗi cuộc gọi có hàng insight đúng schema.

### Ngày 25: Hiển thị AI trên dashboard
- Việc làm: trang chi tiết cuộc gọi: trình phát audio + transcript (bấm vào câu để tua tới đoạn đó, đoạn đang phát được tô sáng) + thẻ tóm tắt/cảm xúc/điểm. Trạng thái "đang xử lý AI" khi chưa xong (nhận qua WebSocket `call.ai_done`).
- Xong khi: demo được đúng luồng "gọi → cúp → vài chục giây sau thấy tóm tắt".

### Ngày 26: Thống kê (nên có)
- Việc làm: API tổng hợp theo ngày/agent: số cuộc gọi, tỉ lệ nghe máy, thời lượng trung bình, phân bố cảm xúc; biểu đồ trên dashboard (Chart.js hoặc ECharts).

### Ngày 27: Test thật trên thiết bị thật
- Việc làm: kịch bản test: laptop (Wi-Fi) ↔ điện thoại (4G), cuộc gọi vào qua IVR → queue, hold/transfer, rớt mạng rồi nối lại, ghi âm và AI. Ghi lại lỗi và sửa. Điện thoại cần `wss://` + chứng chỉ hợp lệ (mkcert không đủ cho điện thoại trừ khi cài CA lên máy; cách dễ là dùng tên miền thật + Let's Encrypt hoặc tunnel HTTPS).

### Ngày 28: Tài liệu và kịch bản demo
- Việc làm: `README.md` (cách chạy bằng một lệnh), sơ đồ kiến trúc, tài liệu SDK (cách nhúng, danh sách API/sự kiện), kịch bản demo từng bước (3 phút), kịch bản dự phòng nếu mạng hội trường kém (quay sẵn video demo, dùng chung Wi-Fi/hotspot, mang sẵn TURN).

### Ngày 29–30: Đệm, diễn tập, đóng băng code
- Không thêm tính năng mới. Chỉ sửa lỗi, diễn tập demo hai lần.

---

## 7. Rủi ro hay gặp và cách xử lý

| Rủi ro | Dấu hiệu | Cách xử lý |
|---|---|---|
| Gọi được nhưng một chiều/không tiếng | Đổ chuông, nhấc máy rồi im | Kiểm tra NAT/ICE ở Ngày 3 và 5; cổng RTP có map; thêm `externip`/`local_net`; ép `relay` để thử TURN |
| Trình duyệt không xin được micro | `getUserMedia` lỗi | Chỉ chạy trên `localhost` hoặc HTTPS |
| WSS không kết nối | Lỗi chứng chỉ | Mở `https://host:8089/ws` một lần để chấp nhận chứng chỉ khi dev; dùng chứng chỉ tin cậy cho demo |
| AMI mất kết nối | Dashboard đứng | Reconnect có backoff, đăng ký lại event |
| Dùng nhầm tài liệu cũ | Cấu hình `sip.conf`, `chan_sip` | Chỉ dùng PJSIP |
| Dự án phình to | Ôm cả OMniLeads/FreePBX | Chỉ tham khảo; tự giữ phạm vi mục 0 |
| AI sai/chậm | Transcript kém, hết quota | Có trạng thái `failed` + nút "Phân tích lại"; chuẩn bị 2–3 cuộc gọi mẫu đã phân tích sẵn để demo |
| Bảo mật khi mở demo ra mạng | Mật khẩu `101/101`, AMI mở công khai | AMI chỉ bind trong mạng Docker nội bộ, mật khẩu extension ngẫu nhiên, không public cổng 5038 |

## 8. Gợi ý cắt giảm nếu trễ tiến độ

1. Bỏ biểu đồ thống kê (Ngày 26).
2. Bỏ cấu hình IVR từ UI (viết tay trong dialplan).
3. Bỏ transcript đồng bộ audio, chỉ hiển thị văn bản.
4. Bỏ Transfer, chỉ giữ Hold/Mute.
5. Không làm multi-tenant, chỉ giữ cột `tenant_id` trong DB.

Không nên cắt: Tuần 1 (WebRTC thông), CDR, SDK nhúng CRM, AI tóm tắt cơ bản.

## 9. Mẫu `CLAUDE.md` đặt ở gốc repo

```markdown
# Dự án Kallo: tổng đài ảo tích hợp AI

## Stack
Asterisk 22 (PJSIP, WebRTC) + Coturn; Go (Clean Architecture, pgx, go-redis, asynq);
Vue 3 + TypeScript + Tailwind + Pinia; SDK bọc SIP.js build IIFE; Groq Whisper + LLM.

## Quy tắc
- Làm theo ROADMAP.md, mỗi lần một ngày/bước, xong thì cho tôi cách tự kiểm tra (lệnh hoặc thao tác).
- Chỉ dùng PJSIP, không dùng chan_sip/sip.conf.
- Không copy code từ repo có license AGPL (ví dụ Browser-Phone); chỉ học ý tưởng.
- Mọi bảng DB có tenant_id. Secrets đọc từ biến môi trường, không hard-code.
- Mỗi module Go có test cho logic chính (parser AMI, call tracker).
- Giải thích ngắn gọn các dòng cấu hình Asterisk quan trọng bằng comment tiếng Việt, vì tôi đang học.
- Trước khi dùng thư viện từ GitHub: kiểm tra license và ngày commit cuối, báo cho tôi nếu repo bị bỏ hoang.
```

## 10. Prompt mẫu để giao việc cho Claude Code

- **Ngày 1–2:** "Đọc ROADMAP.md mục Ngày 1–2. Tạo docker-compose.yml và các file cấu hình trong infra/asterisk/conf để có 2 extension WebRTC 101/102 qua ws://localhost:8088, dựa trên tài liệu docs.asterisk.org về WebRTC. Chú thích từng tham số quan trọng."
- **Ngày 3:** "Viết demo/softphone-test.html dùng SIP.js để đăng ký extension, gọi và nghe. Hiển thị log trạng thái đăng ký và cuộc gọi trên trang để dễ gỡ lỗi."
- **Ngày 9–10:** "Viết package internal/ami: client AMI tự reconnect, parse event, có test với dữ liệu mẫu. Sau đó viết call tracker gom event theo Linkedid để tạo bản ghi call_logs."
- **Ngày 15–17:** "Viết packages/sdk theo mục Ngày 15–17 trong ROADMAP.md: class VoiceSDK bọc SIP.js, phát sự kiện, tự reconnect; sau đó widget Vue defineCustomElement; build ra 1 file IIFE bằng Vite. Kèm trang demo nhúng bằng 1 thẻ script."
- **Ngày 22–24:** "Viết worker asynq xử lý analyze_call: gọi Groq Whisper (language=vi) rồi LLM trả JSON theo schema trong ROADMAP, lưu vào call_ai_insights, có retry và trạng thái lỗi."