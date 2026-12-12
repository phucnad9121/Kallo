# Lộ trình phát triển Kallo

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
- [ ] **TEL-6:** Coturn thật: `turnserver.conf`, thông tin đăng nhập, `external-ip`, khai báo trong `rtp.conf` → ép `relay` vẫn nghe được tiếng *(rủi ro cao)*.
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
- [x] **AI-1:** Hàng đợi `asynq`: đưa việc khi có `CallEnded` đủ dài, trạng thái `pending/processing/done/failed`, có retry → worker nhận được việc (chưa gọi AI).
- [x] **AI-2:** `[thử]` STT với Groq Whisper trên 3–5 file thật (tiếng Việt, 8 kHz) → ghi lại chất lượng, giới hạn dung lượng, định dạng cần.
- [x] **AI-3:** STT thật: đổi định dạng nếu cần, lưu transcript có mốc thời gian → một cuộc gọi thật ra transcript đọc được.
- [x] **AI-4:** `[thử]` Soạn prompt và schema JSON cho phân tích, chạy trên 5 transcript → chọn được prompt ổn định.
- [x] **AI-5:** LLM thật: kiểm tra JSON, thử lại một lần, lưu `call_ai_insights` → mỗi cuộc gọi có hàng kết quả đúng schema.
- [x] **AI-6:** Sự kiện `call.ai_done` và API "phân tích lại" → bấm lại thì chạy lại.
- [x] **AI-7:** *(nên có)* Ghép transcript hai chiều theo mốc thời gian, gắn nhãn Agent/Khách → đọc đúng người nói.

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
- [ ] **CRM-1:** Trang demo và danh sách khách mẫu, nhúng SDK bằng một thẻ `<script>` → widget hiện lên.
- [ ] **CRM-2:** Popup thông tin khách theo số gọi đến → đúng hồ sơ.
- [ ] **CRM-3:** Nút gọi nhanh cạnh mỗi khách → bấm thì gọi đi.

## Xuyên suốt
- [ ] **E2E-1:** Bài kiểm tra xuyên suốt: đăng ký, gọi nhau, rồi có CDR, có sự kiện WebSocket, có file ghi âm.
- [ ] **E2E-2:** Kịch bản demo trên thiết bị thật (Wi-Fi và 4G) và video quay dự phòng.
- [ ] **SEC-1:** Bảo mật cơ bản: AMI chỉ trong mạng nội bộ, không bí mật trong repo, CORS, giới hạn thử đăng nhập.
- [ ] **DOC-1:** `ARCHITECTURE.md` (≤ 120 dòng) và `CLAUDE.md` của từng tầng.

---

## Thứ tự gợi ý (nhiều làn chạy song song)
- **Làn viễn thông:** `INF-1..3` → `TEL-1..9`. Đây là nền, vì `TEL-9` tạo dữ liệu mẫu cho khối adapter.
- **Làn hợp đồng:** `CON-1..4`, làm song song ngay từ đầu vì không phụ thuộc Asterisk.
- **Làn backend:** `API-1..3`, rồi `ADP-1` trở đi (cần `TEL-9`), rồi `API-4` trở đi, rồi `RT` và `AI`.
- **Làn SDK:** bắt đầu sau `TEL-4` (đăng ký được).
- **Làn Dashboard:** bắt đầu sau `CON-2`, chạy với dữ liệu giả.
- **Thử nghiệm AI độc lập:** `AI-2` và `AI-4` làm được bất kỳ lúc nào khi có vài file ghi âm thật.
