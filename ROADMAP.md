# Lộ trình phát triển Kallo

## Khóa chất lượng — Phase 7

- [x] CI chạy Go test/vet, SDK typecheck/build/test, dashboard typecheck/build và test realtime/report.
- [x] SDK bổ sung regression cho reject/cancel/INVITE lỗi/BYE treo, không phải reload để gọi mới; diagnostic không xuất secrets/SDP.
- [x] Liveness tách readiness có deadline: Postgres, Redis, AMI, WS listener và TURN listener khi có cấu hình.
- [x] Browser SIP Call-ID nối tới AMI Linkedid và CDR; có nút xuất diagnostic kỹ thuật trên dashboard.
- [x] Có mẫu báo cáo và gate từ chối nghiệm thu nếu thiếu audio, tải media, thiết bị, pilot hoặc còn lỗi chặn chưa retest.
- [x] Chốt mục tiêu ban đầu: 5 agent, tối đa 5 cuộc gọi đồng thời; smoke test đạt 5 REGISTER và 5 cuộc Local.
- [ ] Kiểm chứng 5 cuộc WebRTC có âm thanh đồng thời trên môi trường đích.
- [ ] Hoàn tất nghe thử hai thiết bị và pilot nhóm nhỏ 3–5 ngày làm việc; ghi đầy đủ mọi sự cố/reload.

Quy trình và giới hạn: phần Phase 7 trong [OUTAGE_RECOVERY](docs/OUTAGE_RECOVERY.md); mẫu dữ liệu `pilot/report.example.json`.

## Thao tác tổng đài — Phase 6

- [x] Hold/unhold chờ SIP 200, xử lý từ chối/timeout và không gửi chồng; giữ trạng thái mute.
- [x] DTMF ưu tiên RTP, fallback SIP INFO, kiểm tra phím và báo lỗi gửi.
- [x] Chuyển máy theo REFER/NOTIFY: phân biệt nhận yêu cầu và kết quả cuối; busy/không nghe/timeout có thông báo.
- [x] PJSIP auto_info/allow_transfer; dialplan giữ nguyên nhân bận/không nghe/chưa đăng ký.
- [x] 71 test SDK; SIP thật 480/486; E2E đối chiếu đúng Linkedid và ghi âm.
- [ ] Nghe thử hold/unhold và DTMF IVR trên thiết bị thật; chuyển chuỗi 101–102–103 và các trường hợp thất bại.
- [ ] Agent queue sẵn sàng/nghỉ/mất kết nối trên thiết bị thật.
- [ ] SIP Trunk: chờ xác nhận nhà mạng, caller ID/kế hoạch số; chưa nghiệm thu 10 cuộc vào + 10 cuộc ra số thật.

Chi tiết: [PBX_CALL_CONTROLS](docs/PBX_CALL_CONTROLS.md).

## Phục hồi sau sự cố — Phase 5

- [x] SDK giới hạn chờ phục hồi: 10 giây lúc thiết lập/đổ chuông, 30 giây lúc đang nói; dọn phiên/micro và báo lỗi nếu không phục hồi.
- [x] Tách trạng thái SIP và media; chỉ Online sau REGISTER; sự kiện lỗi lặp không kéo dài deadline.
- [x] Cuộc gọi mới lấy token hiện hành để xử lý backend restart trong khi SIP socket còn sống.
- [x] AMI retry cả khi lần kết nối đầu thất bại, heartbeat và không bỏ im lặng sự kiện khi buffer đầy.
- [x] Đối chiếu CoreShowChannels theo ActionID/ListItems, khôi phục kênh và đóng cuộc gọi đã mất; đồng bộ endpoint presence mỗi 15 giây.
- [x] Tách AI worker khỏi vòng quét presence; toàn bộ Go test và 65 test SDK đạt.
- [x] Gateway WS tự nối lại/pong timeout, bỏ dữ liệu cũ khi mất kết nối; server replay cuộc gọi đang sống đúng tenant khi client quay lại.
- [x] Local đạt AMI reconnect, backend restart, Asterisk restart và backend lên trước Asterisk; mỗi tình huống gọi mới/E2E đạt.
- [ ] Nghiệm thu mất mạng/đổi Wi-Fi–4G trên thiết bị thật; giữ nguyên media giữa đổi mạng là kiểm chứng riêng.

Hướng dẫn và phạm vi kiểm chứng: [OUTAGE_RECOVERY](docs/OUTAGE_RECOVERY.md).

## Nghe gọi qua nhiều mạng — Phase 4 (đang triển khai)

- [x] Dashboard dùng API/event WS cùng origin; SDK chặn SIP/TURN loopback cho thiết bị ở xa và WS trên HTTPS.
- [x] Cấu hình NAT Asterisk tĩnh, TURN/UDP/TCP và overlay TURN/TLS; đối chiếu cổng RTP/relay/firewall.
- [x] Dashboard ép relay trước khi kết nối; chẩn đoán cặp ICE được chọn và giao thức tới TURN.
- [x] Có preflight không in secrets, test cấu hình và hướng dẫn triển khai/ma trận tại [NETWORK_TESTING](docs/NETWORK_TESTING.md).
- [x] Stack local đồng bộ tenant và Redis AUTH; infra/telephony, relay UDP/TCP, REGISTER/reconnect, API/WS/CDR đạt kiểm tra thực tế.
- [x] SDK/dashboard có lựa chọn TURN UDP/TCP/TLS; 59 test SDK đạt, có kiểm tra token qua dashboard proxy.
- [ ] Kiểm chứng proxy HTTPS/WSS local bằng `scripts/verify-https-wss.mjs` (lượt đầu chưa đạt; chờ kiểm tra Docker).
- [ ] Triển khai lên IP public/tên miền thật; kiểm chứng chứng chỉ, NAT, TURN TCP/TLS từ mạng ngoài.
- [ ] Đủ 5 cuộc/tổ hợp Wi-Fi A/A, A/B, Wi-Fi/4G, 4G/Wi-Fi, ép relay/mạng khác; không còn lỗi một chiều chưa rõ nguyên nhân.

## Ổn định nghe gọi local — Phase 3
- [x] Preflight micro trước gọi/nghe, phân loại lỗi quyền/thiếu/bận; có kiểm tra micro riêng và thử lại.
- [x] Xử lý autoplay bị chặn, nút bật âm thanh; cập nhật remote track đến muộn; dọn stream/listener/timer khi kết thúc.
- [x] Tách trạng thái media với SIP, theo dõi ICE/PC và thay đổi thiết bị; khôi phục micro giữ mute/hold.
- [x] Chẩn đoán gói audio, mất gói, jitter, RTT, codec; dữ liệu thiếu là null, không suy luận mất tiếng từ khoảng lặng.
- [x] Kiểm tra Asterisk local nạp Opus, máy nhánh cho phép opus/ulaw với ICE/DTLS; SDK có test media và factory SIP.js thật.
- [ ] Nghiệm thu 2 thiết bị thật, 3 cuộc 15–30 phút, loa/tai nghe, rút thiết bị và chỉ báo micro theo `docs/DEMO_RUNBOOK.md`.

## Ổn định nghe gọi local — Phase 1 (kế hoạch hiện tại)
- [x] Lifecycle SDK: đăng ký dùng chung tác vụ, chặn gọi khi chưa Registered; ngắt hủy timer/listener và bỏ phản hồi muộn.
- [x] Phục hồi socket/REGISTER: giữ callback SIP.js, backoff, xin lại token, chỉ báo khôi phục sau SIP 200; sai xác thực dừng thử.
- [x] Dashboard/widget đồng bộ trạng thái, có Hủy kết nối; đổi máy nhánh dọn phiên cũ; đăng xuất hủy ý định nối lại.
- [x] Hồi quy tự động và script REGISTER Asterisk thật: `node scripts/verify-sdk-connection.mjs`.
- [ ] Nghiệm thu hai trình duyệt/thiết bị, nhiều tab cùng máy nhánh và mất mạng thật theo `docs/DEMO_RUNBOOK.md`.


Danh sách các hạng mục cần hoàn thành theo từng khối chức năng và làn phát triển song song.

---

## INF — Hạ tầng
- [x] **INF-1:** Compose chạy 4 dịch vụ (Asterisk, Coturn, Postgres, Redis) → `make up` thì cả 4 khỏe, cổng nhạy cảm chỉ ở `127.0.0.1`.
- [x] **INF-2:** Khung `make verify` (mục theo tầng) và `make docs-lint` (kiểm ngân sách dòng) → chạy được, hiện bảng `PASS/FAIL`.
- [x] **INF-3:** Volume ghi âm dùng chung, đúng quyền ghi/đọc → Asterisk tạo được file, container khác đọc được.

## TEL — Lõi viễn thông (Asterisk, Coturn)
- [x] **TEL-1:** Cấu hình nền Asterisk (`http`, `rtp`, `manager`, tắt `chan_sip`) → chạy sạch, không ERROR trong log.
- [x] **TEL-2:** Transport WebSocket, mẫu endpoint WebRTC, script sinh `101`/`102` với mật khẩu ngẫu nhiên → `pjsip show endpoints` thấy `101`, `102`; bắt tay WebSocket trả `101 Switching Protocols`.
- [x] **TEL-3:** Dialplan nội bộ `_1XX` và số `600` echo → `dialplan show` thấy mẫu quay số.
- [x] **TEL-4:** `[thử]` Client Node tự viết đăng ký qua WebSocket → `101`, `102` nhận `200 OK`, sai mật khẩu bị từ chối, xong thì xóa client.
- [x] **TEL-5:** Ghi âm bằng `MixMonitor`, đặt tên theo quy ước, ghi riêng từng chiều → gọi xong có file hợp lệ trong volume.
- [x] **TEL-6:** Coturn thật: `turnserver.conf`, thông tin đăng nhập, `external-ip`, khai báo trong `rtp.conf` → ép `relay` vẫn nghe được tiếng *(rủi ro cao)*.
- [x] **TEL-7:** IVR một lời chào với DTMF → bấm `1` rẽ vào queue, bấm số khác phát lại.
- [x] **TEL-8:** Queue: `queues.conf`, thành viên động, chiến lược đổ chuông → khách vào queue thì agent rảnh đổ chuông.
- [x] **TEL-9:** Ghi lại bộ sự kiện AMI mẫu cho 6 kịch bản (nội bộ thành công, nhỡ máy, từ chối, IVR → queue → nghe, hold/transfer, cúp giữa chừng) → 6 file trong `testdata`, không chứa mật khẩu.

## CON — Hợp đồng nối các khối
- [x] **CON-1:** `events.schema.json` (sự kiện miền và sự kiện WebSocket).
- [x] **CON-2:** Khung `openapi.yaml` (đăng nhập, extension, queue, cuộc gọi).
- [x] **CON-3:** `sdk.d.ts` (API công khai của SDK).
- [x] **CON-4:** `make gen` sinh kiểu dữ liệu Go và client TypeScript từ hợp đồng → sinh lại không có thay đổi lạ.

## ADP — Telephony adapter (Go)
- [x] **ADP-1:** Parser tin AMI (`Key: Value`, tách theo dòng trống) → test pass với file mẫu của `TEL-9`.
- [x] **ADP-2:** Client AMI: đăng nhập, tự nối lại có backoff, gửi Action kèm `ActionID` → test với server AMI giả.
- [x] **ADP-3:** Call tracker cho cuộc gọi nội bộ (gom theo `Linkedid`) → phát `CallRinging`, `CallAnswered`, `CallEnded` đúng với kịch bản mẫu.
- [x] **ADP-4:** Mở rộng tracker cho IVR, queue, transfer, cuộc gọi nhỡ → 6 kịch bản mẫu đều ra đúng chuỗi sự kiện.
- [x] **ADP-5:** Nhận biết ghi âm xong, gắn đường dẫn file và thời lượng vào `CallEnded` → test với file thật.
- [x] **ADP-6:** Lệnh điều khiển: gọi ra (`Originate`), cúp máy, nạp lại PJSIP → thử trên Asterisk thật, agent đổ chuông.
- [x] **ADP-7:** Trạng thái thiết bị → phát `AgentPresence` → test với sự kiện mẫu.

## API — Core API (Go)
- [x] **API-1:** Khung: cấu hình, log, kết nối Postgres, công cụ migration, `/health` → chạy được.
- [x] **API-2:** Schema đợt 1 (`tenants`, `users`, `agents`, `extensions`, `queues`, `queue_members`) kèm repository → test với DB thật.
- [x] **API-3:** Đăng nhập JWT và phân quyền `admin`/`supervisor`/`agent` → test token đúng/sai/hết hạn.
- [x] **API-4:** CRUD extension kèm provisioning (sinh file PJSIP, nạp lại qua adapter) → tạo extension `104` bằng API thì đăng ký được ngay *(rủi ro cao)*.
- [x] **API-5:** CRUD queue và thành viên, đồng bộ sang Asterisk → thêm thành viên thì queue nhận.
- [x] **API-6:** Lưu CDR từ `CallEnded`, chống ghi trùng theo `linked_id` → phát lại cùng sự kiện hai lần chỉ có một dòng.
- [x] **API-7:** API xem CDR có lọc và phân trang → test các bộ lọc.
- [x] **API-8:** Phát file ghi âm (hỗ trợ `Range`) có kiểm quyền → tua được trong trình phát, người khác tenant bị từ chối.
- [x] **API-9:** Thống kê theo ngày và theo agent → số liệu khớp với dữ liệu mẫu.

## RT — Realtime gateway
- [x] **RT-1:** WebSocket hub: xác thực, vào phòng theo tenant, ping/pong → test nhiều client.
- [x] **RT-2:** Chuyển sự kiện miền sang WebSocket đúng schema → client nhận đúng định dạng.
- [x] **RT-3:** Presence agent trong Redis (có hạn, có sự kiện `agent.status`) → mất kết nối thì chuyển offline.
- [x] **RT-4:** Agent đổi trạng thái (sẵn sàng, nghỉ) và đồng bộ tạm dừng queue → trạng thái đổi ở cả hai nơi.

## AI — Pipeline AI
- [x] **AI-1:** Hàng đợi việc (bản đầu nằm trong bộ nhớ, thay bằng bảng `ai_jobs` ở `AI-12`): đưa việc khi có `CallEnded` đủ dài, trạng thái `pending/processing/done/failed`, có retry → worker nhận được việc (chưa gọi AI).
- [x] **AI-2:** `[thử]` STT với Groq Whisper trên 3–5 file thật (tiếng Việt, 8 kHz) → ghi lại chất lượng, giới hạn dung lượng, định dạng cần.
- [x] **AI-3:** STT thật: đổi định dạng nếu cần, lưu transcript có mốc thời gian → một cuộc gọi thật ra transcript đọc được.
- [x] **AI-4:** `[thử]` Soạn prompt và schema JSON cho phân tích, chạy trên 5 transcript → chọn được prompt ổn định.
- [x] **AI-5:** LLM thật: kiểm tra JSON, thử lại một lần, lưu `call_ai_insights` → mỗi cuộc gọi có hàng kết quả đúng schema.
- [x] **AI-6:** Sự kiện `call.ai_done` và API "phân tích lại" → bấm lại thì chạy lại.
- [x] **AI-7:** *(nên có)* Ghép transcript hai chiều theo mốc thời gian, gắn nhãn Agent/Khách → đọc đúng người nói.

### Kallo AI — Giai đoạn 0: Sửa nền
Lõi AI không gắn ngành nào; khác biệt giữa các web nằm trong *hồ sơ phân tích*. Không qua cổng thì không sang giai đoạn sau.
- [x] **AI-8:** Lưu cài đặt quyền riêng tư vào Postgres; đọc lỗi thì không gửi dữ liệu ra ngoài → tắt AI, khởi động lại, vẫn tắt.
- [x] **AI-9:** Sửa bộ che dữ liệu → giữ nguyên `6.500.000 đồng` và `09-01-2027`, vẫn che số điện thoại, CCCD, số thẻ.
- [x] **AI-10:** Gắn nhãn người nói theo chiều gọi, thêm `channel` (`caller`/`callee`) → đúng ở gọi vào, gọi ra, nội bộ và chiến dịch; cuộc gọi nội bộ không chấm điểm.
- [x] **AI-11:** Lưu đủ kết quả vào Postgres → tải lại trang vẫn bấm câu để tua được.
- [x] **AI-12:** Bảng `ai_jobs`, tiến trình `ai-worker`, thử lại có khoảng chờ, cắt đoạn ghi âm dài, bỏ im lặng nhưng giữ mốc giây gốc → tắt worker giữa chừng, bật lại, việc chạy tiếp và phần đã lưu không phải chép lời lại.

### Kallo AI — Giai đoạn 1: Đo chất lượng
- [ ] **AI-13:** Bộ 20 cuộc gọi mẫu giọng người trong `samples/private/` và script chấm (`make ai-eval` đã có, mới chạy trên 4 mẫu giọng máy và 20 cuộc ghép từ giọng người đọc tin bằng `scripts/make-ai-voice-samples.py`; còn thiếu cuộc gọi thật kèm số liệu đúng) → một lệnh ra tỷ lệ sai từ và số giá trị sai.
- [x] **AI-14:** So ít nhất 3 lựa chọn speech-to-text, có và không có từ vựng → bảng kết quả kèm chi phí. Sai từ có/không từ vựng trên 4 mẫu giọng máy, rồi trên 20 cuộc giọng người (không từ vựng): `turbo` 4,2%/5,0%, chưa đo giọng người, 0,034 USD/giờ; `large-v3` 4,5%/5,2%, 8,4%, 0,094–0,11 USD/giờ; PhoWhisper-medium tự chạy (`scripts/local-stt-server.py`) 6,6%/7,1%, 9,1%, không tốn phí API nhưng mất 43 giây CPU cho mỗi cuộc 87 giây. Giữ `turbo` làm mặc định.
- [x] **AI-15:** So LLM trên cùng bản chữ → chọn model theo số liệu (`gpt-oss-120b`: đủ cảnh báo, không chấm sai; `gpt-oss-20b` bỏ sót và lẫn tiếng Anh).

### Kallo AI — Giai đoạn 2: Phân tích có bằng chứng
- [x] **AI-16:** Hồ sơ phân tích và hồ sơ chung mặc định → đổi hồ sơ là đổi kết quả, không sửa code.
- [x] **AI-17:** Dữ liệu quan trọng và quy tắc cảnh báo; số cá nhân mặc định trả bản che → không có số sai nào thiếu cảnh báo trong bộ mẫu (đo trên 4 mẫu giọng máy, đo lại khi có `AI-13`).
- [x] **AI-18:** Tóm tắt, việc cần làm, chấm điểm, cảnh báo cảm xúc kèm bằng chứng → câu trích không tồn tại thì bị loại.
- [x] **AI-19:** Màn hình xem, sửa và xác nhận trên Dashboard → chạy lại không mất bản sửa.

### Kallo AI — Giai đoạn 3: Mở cho mọi web
- [x] **AI-20:** API gửi file và API key đọc kết quả → một script ngoài Kallo gửi file và nhận kết quả.
- [x] **AI-21:** Widget `<kallo-insight>` → chạy trong trang HTML trống và trong trang CRM demo.
- [x] **AI-22:** Webhook có `schema_version`, tài liệu trong `openapi.yaml` → `make gen` không có thay đổi lạ.

### Kallo AI — Giai đoạn 4: Báo cáo và chạy thử
- [x] **AI-23:** Báo cáo tổng hợp → số liệu khớp khi đếm lại từ danh sách cuộc gọi.
- [x] **AI-24:** Hạn mức chi phí theo doanh nghiệp → vượt hạn mức thì dừng và báo rõ.
- [ ] **AI-25:** Chạy thử nhóm 3–5 người trong 3–5 ngày làm việc → ghi lại tỷ lệ kết quả phải sửa.

## SDK — Webphone SDK
- [x] **SDK-1:** Khung package và build IIFE ra một file → nhúng một thẻ `<script>` vào trang trống không lỗi.
- [x] **SDK-2:** Đăng ký/hủy đăng ký, sự kiện `registered`, `error` → trạng thái đúng khi sai mật khẩu.
- [x] **SDK-3:** Gọi đi, nhận, nghe, cúp, phát âm thanh từ xa → hai tab gọi nhau có tiếng.
- [x] **SDK-4:** Hold, unhold, mute, DTMF → kiểm tra trên hai tab.
- [x] **SDK-5:** Blind transfer → A gọi B, B chuyển sang C thì C đổ chuông.
- [x] **SDK-6:** Tự nối lại WebSocket và đăng ký lại → ngắt mạng rồi bật lại, tự đăng ký.
- [x] **SDK-7:** Widget Web Component (Vue `defineCustomElement`, Shadow DOM): bàn phím và trạng thái → CSS trang chủ không ảnh hưởng widget.
- [x] **SDK-8:** Popup cuộc gọi đến và các sự kiện công khai cho trang chủ → trang chủ bắt được `incomingCall`.
- [x] **SDK-9:** Tài liệu API (một trang) và `sdk.d.ts` khớp mã thật → trình biên dịch TypeScript pass.

## DSH — Dashboard (Vue)
- [x] **DSH-1:** Khung: router, Pinia, Tailwind, client API sinh từ OpenAPI, đăng nhập → vào được trang sau đăng nhập.
- [x] **DSH-2:** Trang extension: danh sách, tạo, xóa → thao tác thấy kết quả thật.
- [x] **DSH-3:** Trang queue và thành viên → thêm/bớt được.
- [x] **DSH-4:** Lịch sử cuộc gọi: bảng, lọc, phân trang → khớp dữ liệu.
- [x] **DSH-5:** Chi tiết cuộc gọi và trình phát ghi âm → tua được.
- [x] **DSH-6:** Bảng thời gian thực (agent, cuộc gọi đang diễn ra) → đổi trạng thái không cần tải lại.
- [x] **DSH-7:** Hiển thị AI: transcript đồng bộ với audio, tóm tắt, cảm xúc, điểm → bấm vào câu thì tua tới đúng đoạn.
- [x] **DSH-8:** Biểu đồ thống kê → khớp `API-9`.
- [x] **DSH-9:** *(tùy chọn)* Cấu hình IVR đơn giản → đổi lời chào và phím rẽ nhánh.

## CRM — Trang demo
- [x] **CRM-1:** Trang demo và danh sách khách mẫu, nhúng SDK bằng một thẻ `<script>` → widget hiện lên.
- [x] **CRM-2:** Popup thông tin khách theo số gọi đến → đúng hồ sơ.
- [x] **CRM-3:** Nút gọi nhanh cạnh mỗi khách → bấm thì gọi đi.

## Xuyên suốt
- [x] **E2E-1:** Bài kiểm tra xuyên suốt: đăng ký, gọi nhau, rồi có CDR, có sự kiện WebSocket, có file ghi âm.
- [x] **E2E-2:** Kịch bản demo trên thiết bị thật (Wi-Fi và 4G) và video quay dự phòng.
- [x] **SEC-1:** Bảo mật cơ bản: AMI chỉ trong mạng nội bộ, không bí mật trong repo, CORS, giới hạn thử đăng nhập.
- [x] **DOC-1:** `ARCHITECTURE.md` (≤ 120 dòng) và `CLAUDE.md` của từng tầng.

---

# Lộ trình hoàn thiện vận hành thực tế (Production — 5 Phase)

Sắp xếp theo thứ tự ưu tiên từ **dễ triển khai ngay trên máy cục bộ** đến **phụ thuộc hạ tầng công khai, nhà mạng và kiểm thử tải**.

## Phase 1 — Tính năng tổng đài cốt lõi (làm ngay trên local)
- [x] **P1-1:** Giờ làm việc (Business Hours) & ngoài giờ phát thông báo tự động rẽ vào hộp thư thoại (Voicemail).
- [x] **P1-2:** Danh sách cuộc gọi nhỡ & yêu cầu gọi lại tự động (Missed-call Callback) hiển thị trên Bàn làm việc Agent.
- [x] **P1-3:** Danh sách chặn số (Blacklist) kiểm tra ngay tại dialplan trước khi đổ chuông.
- [x] **P1-4:** Đo SLA của hàng đợi (tỉ lệ nghe máy trong ngưỡng `T` giây, thời gian chờ trung bình, tỉ lệ bỏ ngang) và hiển thị trên Thống kê.
- [x] **P1-5:** Supervisor nghe lén & nhắc bài (`ChanSpy` chế độ Listen / Whisper) trực tiếp từ màn hình Giám sát.

## Phase 2 — Bảo mật, Vận hành & Quyền riêng tư dữ liệu
- [x] **P2-1:** Loại bỏ toàn bộ mật khẩu dev cố định (AMI, Postgres, Redis, Admin, TURN) — bắt buộc nạp từ secrets/biến môi trường và kiểm tra khi khởi động.
- [x] **P2-2:** Chống dò mật khẩu SIP (Fail2ban / giới hạn đăng nhập PJSIP, tường lửa cổng) bảo vệ máy chủ khi mở ra internet.
- [x] **P2-3:** Sao lưu & khôi phục tự động (Backup/Restore) PostgreSQL + volume ghi âm, kèm chính sách tự động xóa file ghi âm quá hạn (Retention Policy).
- [x] **P2-4:** Log tập trung, giám sát sức khỏe dịch vụ và cảnh báo tức thì khi Asterisk hoặc AMI Adapter ngắt kết nối; quy trình triển khai lặp lại (`deploy` production). → `internal/monitor` (lỗi 2 lần liên tiếp mới báo, báo cả khi hồi phục) gửi webhook/Telegram; log json-file xoay vòng 10 MB×5; `make deploy` (sao lưu, build, đợi `/ready`). `go test ./internal/monitor` đạt; dừng Asterisk local thấy cảnh báo down/up.
- [x] **P2-5:** Quyền riêng tư dữ liệu cuộc gọi: phát thông báo ghi âm đầu cuộc gọi, bật/tắt gửi audio sang AI bên ngoài theo tenant và che thông tin nhạy cảm (PII). → `PUT /api/v1/pbx/privacy` (`recording_notice`, `ai_enabled`, `redact_pii`), `[sub-record]` phát `rec-notice.wav` theo AstDB `pbx/<tenant>/rec_notice`; `go test ./internal/ai ./internal/httpapi` và `verify-e2e.mjs` đạt. *(Còn chờ file thu âm lời thông báo tiếng Việt.)*

## Phase 3 — Multi-tenant thật, Token SDK & Chiến dịch gọi ra
- [x] **P3-1:** Multi-tenant thật ở tầng Asterisk: tách riêng context dialplan, hàng đợi, lời chào IVR và máy nhánh theo từng doanh nghiệp (không chỉ dừng ở cột `tenant_id` trong DB). → endpoint `<số>@<tenant>.<suffix>`, `node scripts/verify-tenancy.mjs` đạt (hai tenant cùng số 101 không lẫn cuộc gọi/token/CDR).
- [x] **P3-1b:** API tạo tenant (`POST /api/v1/tenants`), sinh `queues.conf` theo tenant, lời chào IVR theo tenant, định tuyến DID vào đúng tenant qua AstDB → `node scripts/verify-tenancy.mjs` 18/18. Trunk/DID/định tuyến lưu bảng `pbx_config`, nạp lại và đồng bộ AstDB khi khởi động.
- [x] **P3-2:** Cấp phát `voice-token` ngắn hạn từ Backend cho `<voice-widget>` / `VoiceSDK` thay vì truyền trực tiếp mật khẩu SIP xuống trình duyệt.
- [x] **P3-3:** Chiến dịch gọi ra tự động (Outbound Campaign): nhập danh sách khách hàng, phân bổ cho Agent, theo dõi tiến độ, tỉ lệ kết nối và hẹn gọi lại. → `internal/campaign` gọi nhân viên rảnh trước, nhấc máy mới quay khách (`[campaign-dial]`), giới hạn ngày/giờ, thử lại, hẹn gọi lại, danh sách không gọi; trang `/app/campaigns`; `node scripts/verify-campaign.mjs` đạt. *(Còn chờ trunk để gọi số thật.)*

## Phase 4 — Hạ tầng HTTPS/WSS & Chất lượng cuộc gọi ngoài đời (cần tên miền + VPS)
- [x] **P4-1:** Chuyển `ws://localhost` sang `wss://` và `https://` với tên miền & chứng chỉ TLS thật (Nginx/Caddy + Let's Encrypt) để Safari và điện thoại di động cấp quyền micro. *(Đã có Caddy `--profile prod`: `/api`, `/ws`, `wss /sip`, HSTS; đạt trên `call-staging.ommicom.com`: chứng chỉ Let's Encrypt, `wss /sip` 101.)*
- [ ] **P4-2:** Cấu hình Coturn với `external-ip` công khai chuẩn trên VPS, mở đúng dải cổng UDP/TLS. *(Đã có `TURN_EXTERNAL_IP`, `TURN_URLS` trả kèm voice-token, tường lửa; đã chạy trên VPS `turn-staging.ommicom.com`, gọi thực tế ổn; còn chờ đo `relay` ép buộc từ mạng ngoài.)*
- [ ] **P4-3:** Kiểm thử thực chiến ngoài đời: mạng yếu, mất gói (packet loss), chuyển mạng Wi-Fi ↔ 4G giữa cuộc gọi, tai nghe Bluetooth và mở nhiều tab song song.

## Phase 5 — Đường dây thật (SIP Trunk), Kiểm thử tải & Tối ưu chi phí AI
- [ ] **P5-1:** Đấu nối SIP Trunk thật (Viettel / VNPT / FPT) cho đầu số 1900 / 024 / 028 gọi vào & gọi ra số điện thoại thật theo kiến trúc cắm-rút trong `pjsip.conf`.
- [ ] **P5-2:** Rà soát tuân thủ quy định pháp lý hiện hành về VoIP, đầu số và thông báo ghi âm cuộc gọi.
- [ ] **P5-3:** Kiểm thử tải (Load Test bằng `sipp` / kịch bản đồng thời) xác định ngưỡng cuộc gọi đồng thời thực tế của 1 node Asterisk + Backend. *(Đã có `make load-test`; máy dev: trần 51 cuộc do dải RTP 10000–10100, nới dải thì 800 cuộc ghi âm vẫn đạt ~1,9 lõi; còn chờ đo WebRTC/SRTP + CDR trên VPS, xem `docs/ARCHITECTURE.md`.)*
- [ ] **P5-4:** Đo độ chính xác STT tiếng Việt trên ghi âm điện thoại PSTN thật (8 kHz) và tính toán chi phí AI thực tế trên mỗi phút / cuộc gọi.

---

## INT — Tích hợp CRM (Omnicom)
- [x] **INT-1:** API key máy-với-máy theo tenant (`kallo_sk_…`, chỉ lưu SHA-256) và `GET /integration/verify` → khóa đúng 200, sai/thu hồi 401, không vào được API Dashboard.
- [x] **INT-2:** Webhook gửi đi `call.ended` (CDR + `recording_url`) và `call.ai_done`, ký HMAC `X-Kallo-Signature`, thử lại theo backoff, xoay vòng secret (secret cũ còn 24 giờ) → CRM mô phỏng nhận đúng chữ ký.
- [x] **INT-3:** Đối soát `GET /calls?since=&until=` và `GET /calls/lookup?linked_id=` → khớp CDR vừa cúp máy.
- [x] **INT-4:** `recording_url` ký tạm thời (`/recordings/{id}?exp=&sig=`), không cần JWT → sửa chữ ký 403, hết hạn 410.
- [x] **INT-5:** API máy nhánh cho CRM: tạo extension gắn user CRM, thời gian đổ chuông (AstDB `kallo/ring`), voice-token và trạng thái cho máy nhánh cụ thể → tạo lại cùng user không trùng, xóa thì thu hồi token.
- [x] **INT-6:** Ring group 7XX (`PUT/DELETE /api/v1/pbx/ring-groups/{số}`, ringall/hunt, DID định tuyến `ringgroup`) và tải lời chào IVR theo tenant (`PUT /api/v1/pbx/greeting`) → `node scripts/verify-callctl.mjs`. *(Chưa có TTS.)*
- [x] **INT-7:** Hàng đợi webhook bền vững: bảng `webhook_deliveries`, nạp lại lần gửi đang chờ khi khởi động (giữ nguyên delivery id).

## VID — Gọi video 1-1 (nhân viên và khách)
Phạm vi, quyết định và quy tắc: phần "Gọi video 1-1" trong [PBX_CALL_CONTROLS](docs/PBX_CALL_CONTROLS.md). Làm đúng thứ tự; mục trước chưa đạt thì chưa làm mục sau.
- [x] **VID-1:** `[thử]` LiveKit trong Compose (`--profile video`, 7880 chỉ ở `127.0.0.1`, `NODE_IP`, `auto_create: false`), khóa sinh bằng `make secrets` → hai tab Chrome trên một máy thấy và nghe nhau ở 720p bằng token tạo tay; tắt UDP vẫn chạy qua 7881/tcp; không bật profile thì hệ thống chạy như cũ. *(Kiểm tra: `node scripts/verify-video.mjs`, thêm `--tcp` để chặn UDP; máy dev đạt 1280×720 ~30 hình/giây ở cả hai đường bằng camera giả.)*
- [x] **VID-2:** Hợp đồng: API `/api/v1/video/*` trong `openapi.yaml`, sự kiện `video.updated` trong `events.schema.json` → `make gen` chạy lại không có thay đổi lạ.
- [x] **VID-3:** Migration `video_calls` (có `tenant_id`), repository và logic chuyển trạng thái → test đủ mọi chuyển trạng thái, webhook trùng và sai thứ tự, tách tenant.
- [x] **VID-4:** Gói Go `internal/video`: ký token, gọi RoomService, kiểm chữ ký webhook, không thêm thư viện → test với server giả; LiveKit thật nhận token, tạo và xóa phòng được *(rủi ro cao)*.
- [x] **VID-5:** API tạo, danh sách, vào phòng, kết thúc, khách vào bằng mã mời, webhook; giới hạn tần suất và số phòng → test quyền từng vai trò, khác tenant bị từ chối, mã sai 404, hết hạn 410, vượt số phòng 429, thiếu cấu hình 503.
- [x] **VID-6:** Tác vụ nền: hết hạn link, giới hạn 120 phút, đối chiếu `ListRooms`; tạm dừng và mở lại queue/chiến dịch cho nhân viên → tắt LiveKit giữa cuộc thì cuộc được đóng trong 2 phút và nhân viên nhận lại cuộc gọi; người đã tự nghỉ vẫn giữ trạng thái nghỉ. *(Kiểm tra: `node scripts/verify-video.mjs --outage`; tắt đột ngột LiveKit thì sau 62 giây cuộc được đóng và queue mở lại.)*
- [x] **VID-7:** Dashboard: trang danh sách, nút tạo cuộc gọi và sao chép link, phòng gọi (camera, micro, đổi thiết bị, kết thúc), báo khi khách đang chờ → dùng component `ui/` có sẵn; lỗi quyền, thiếu hoặc bận camera có thông báo riêng; `typecheck` và `build` đạt; các trang khác không tải `livekit-client`.
- [x] **VID-8:** Trang khách `/v` (không đăng nhập): nhập tên, xem trước camera, vào phòng; giao diện điện thoại → vào được chỉ với link; từ chối camera vẫn gọi được bằng tiếng; link hỏng hoặc hết hạn có thông báo rõ.
- [x] **VID-9:** Mở rộng `scripts/verify-video.mjs` qua API thật, chạy trọn luồng tạo, hai bên vào, kết thúc, có lịch sử → đạt; `verify-e2e.mjs` vẫn đạt khi LiveKit bật và khi LiveKit tắt. *(Đạt cả UDP và `--tcp` trên máy dev, camera giả; chưa thử điện thoại thật, xem VID-10.)*
- [ ] **VID-10:** Triển khai staging: Caddy `/rtc*`, tường lửa 7881/tcp và 7882/udp, `NODE_IP` công khai → từ ngoài không vào được 7880 và `/twirp`; nhân viên trên máy tính gọi khách trên Android Chrome và iPhone Safari, qua Wi-Fi và 4G, mỗi tổ hợp 3 cuộc 10 phút có hình và tiếng hai chiều. *(Cấu hình Caddy và tường lửa đã có, cách bật ở `docs/DEMO_RUNBOOK.md` mục 5; còn chạy trên máy chủ và điện thoại thật.)*
- [ ] **VID-11:** Đo chất lượng và tải trên staging → mạng tải lên từ 3 Mbps nhận 1280×720 và ≥ 24 hình/giây (theo `getStats`); 10 phòng video cùng 5 cuộc thoại mà thoại không mất tiếng; ghi CPU, băng thông và ngưỡng vào `docs/ARCHITECTURE.md`, chỉnh `VIDEO_MAX_ACTIVE` theo số đo. *(Máy dev đã đo đạt 10 phòng + 5 cuộc thoại bằng `node scripts/load-test-video.mjs`; còn chạy lại trên staging và đo với mạng thật.)*
- [x] **VID-12:** TURN/TLS qua Coturn (`rtc.turn_servers`, overlay `docker-compose.network.yml`) cho mạng chặn cả 7882/udp lẫn 7881/tcp → chặn hai cổng đó ở máy khách mà cuộc gọi vẫn có hình và tiếng. *(Kiểm tra: `node scripts/verify-video.mjs --turn`; máy dev đạt 1280×720 ~30 hình/giây qua `turns:…:5349` với chứng chỉ tự ký.)*

## Thứ tự gợi ý (nhiều làn chạy song song)
- **Làn viễn thông:** `INF-1..3` → `TEL-1..9`. Đây là nền, vì `TEL-9` tạo dữ liệu mẫu cho khối adapter.
- **Làn hợp đồng:** `CON-1..4`, làm song song ngay từ đầu vì không phụ thuộc Asterisk.
- **Làn backend:** `API-1..3`, rồi `ADP-1` trở đi (cần `TEL-9`), rồi `API-4` trở đi, rồi `RT` và `AI`.
- **Làn SDK:** bắt đầu sau `TEL-4` (đăng ký được).
- **Làn Dashboard:** bắt đầu sau `CON-2`, chạy với dữ liệu giả.
- **Thử nghiệm AI độc lập:** `AI-2` và `AI-4` làm được bất kỳ lúc nào khi có vài file ghi âm thật.
- **Làn video:** `VID-1` trước để chứng minh đường truyền, rồi `VID-2..12` theo thứ tự.
