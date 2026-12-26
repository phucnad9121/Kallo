# Kịch bản Demo thiết bị thật (Wi-Fi / 4G) & Video dự phòng

## Kiểm tra Phase 3 — âm thanh hai chiều

Các tính năng đã có trong mã; các bước thiết bị thật sau đây CHƯA được nghiệm thu tự động.

1. Cập nhật trang local, bấm **Kiểm tra micro**: cấp quyền, phải báo dùng được và tắt thu thử ngay sau đó.
2. Chặn quyền micro rồi gọi/nghe máy: hiện lỗi quyền; cấp lại quyền rồi thử lại được, không cần đăng ký lại SIP.
3. Thử máy không có micro hoặc micro bị ứng dụng khác giữ: phân biệt thiếu thiết bị và thiết bị không dùng được.
4. Dùng hai thiết bị thật, kết nối 101/102, gọi cả hai chiều; nghe rõ hai phía, mute/unmute đúng.
5. Khi trình duyệt chặn audio: có nút **Bật âm thanh**; bấm nút phải phát lại được.
6. Rút micro/tai nghe trong cuộc gọi: kiểm tra thông báo; kết nối lại rồi bấm **Thử lại micro**; trạng thái mute phải được giữ.
7. Trong **Chẩn đoán âm thanh**, kiểm tra gói gửi/nhận, mất gói, jitter, RTT và codec gửi/nhận. Dấu — là chưa có số liệu.
8. Im lặng hoặc giữ máy không được tự báo mất tiếng chỉ vì không có mức âm thanh/gói mới.
9. Cúp/hủy khi đang xin quyền: biểu tượng micro phải tắt sau khi stream được trả về; cuộc gọi kế tiếp không bị tác động.
10. Thực hiện **3 cuộc gọi, mỗi cuộc 15–30 phút**, ghi giờ bắt đầu/kết thúc, thiết bị, trình duyệt và các lần giật/mất tiếng.
11. Sau mỗi cuộc: micro được giải phóng nếu không có tab/ứng dụng khác sử dụng; không còn audio phát nền.

Kiểm tra tự động: SDK typecheck/build/test, dashboard typecheck/build; chạy script REGISTER như Phase 1.
Test dùng media/thiết bị giả lập và factory SIP.js thật, không thay thế nghe thử trên thiết bị thật.
RTT là độ trễ mạng đi/về; thống kê RTP không chứng minh chắc chắn người dùng nghe được tiếng.
Với loa ngoài, giảm âm lượng; số 600 là echo có chủ đích, không dùng nó để kết luận chất lượng thoại hai bên.

## Kiểm tra Phase 1 — ổn định kết nối local

Đây là Phase 1 của kế hoạch ổn định nghe gọi, khác nhóm tính năng P1 trong roadmap production.

1. SDK: chạy `npm run typecheck`, `npm run build`, `npm test` trong `packages/sdk`.
2. Dashboard: chạy `npm run typecheck`, `npm run build` trong `packages/dashboard`.
3. Từ gốc repo: `node scripts/verify-sdk-connection.mjs` kiểm tra REGISTER thật bằng máy nhánh 102.
4. Mở Bàn làm việc: kết nối 101; bấm kết nối lặp không được sinh phiên trùng.
5. Ngắt chủ động: phải Offline ngay; bật/tắt mạng sau đó không được tự Online lại.
6. Kết nối rồi ngắt mạng: chuyển sang mất kết nối/đang thử lại, chặn gọi mới; có mạng lại phải được tổng đài chấp nhận trước khi Online.
7. Bấm Hủy khi đang kết nối/thử lại: phản hồi muộn không được làm Online lại.
8. Kết nối máy nhánh khác sau khi ngắt: không còn listener/timer/phiên của máy cũ.
9. Đăng xuất trong lúc chờ token hoặc thử lại: không tự đăng ký lại khi đã về trang đăng nhập.
10. Hai hồ sơ trình duyệt cùng máy nhánh: kiểm tra thời điểm làm mới token và nhận cuộc gọi mới sau phục hồi.

Tự động đã kiểm tra SDK với SIP giả lập và REGISTER thật trên Asterisk local.
Các bước trình duyệt, mất mạng thiết bị thật và hai tab vẫn cần nghiệm thu thủ công.
Script REGISTER không xác nhận được micro, loa hoặc âm thanh hai chiều.

Ưu tiên hiện tại: [kiểm thử local và kết quả Phase 0](LOCAL_BASELINE.md).
Các bước CRM demo bên dưới là kịch bản cũ, chưa được xác nhận trong Phase 0.

Tài liệu hướng dẫn trình diễn hệ thống Kallo từ đầu đến cuối trên máy thật, mạng Wi-Fi / 4G (qua Coturn TURN relay) và chuẩn bị video dự phòng trước buổi bảo vệ.

## 1. Chuẩn bị trước khi demo (5 phút)

1. Khởi động toàn bộ hạ tầng:
   ```bash
   mingw32-make up
   mingw32-make verify
   node scripts/verify-e2e.mjs
   ```
2. Dashboard hiện chạy qua Docker tại http://localhost:5173; không cần chạy thêm Vite dev.
   - Dùng trang Bàn làm việc để kết nối máy nhánh bằng voice-token.
   - Repo hiện không có `demo/crm-demo.html`; không dùng đường dẫn CRM cũ để nghiệm thu.
3. Xem mật khẩu máy nhánh `101`, `102`: `mingw32-make creds`.

## 2. Kịch bản chạy demo chính (7 bước — khoảng 5 phút)

1. **Đăng nhập Dashboard (http://localhost:5173):** dùng `admin@kallo.local`, cho xem trang Tổng quan (tổng CDR, máy nhánh, hàng đợi, trạng thái Realtime Gateway).
2. **Cấp phát máy nhánh nóng (Provisioning):** vào mục **Máy nhánh** → tạo máy nhánh mới (ví dụ `105`) → mở tab CRM mới đăng nhập `105` ngay lập tức (không cần khởi động lại Asterisk).
3. **Nhúng Webphone SDK & Screen Pop (CRM Demo):**
   - Mở 2 tab http://localhost:3000/demo/crm-demo.html: Tab A đăng nhập `101`, Tab B đăng nhập `102`.
   - Từ Tab A bấm nút **Gọi nhanh** sang `102`.
   - Tab B lập tức đổ chuông + bật **Screen Pop** hiển thị hồ sơ khách (thêm trước khách có số trùng máy gọi ở **Bàn làm việc > Thêm khách hàng**).
   - Nhấc máy, nói 10–15 giây tiếng Việt (có thể thử Giữ máy / Tắt mic), sau đó cúp máy.
4. **IVR & Hàng đợi (Queue):** gọi `1900` → nghe lời chào → bấm phím `1` để rẽ vào hàng đợi `sales`.
5. **Giám sát Realtime:** mở mục **Giám sát** trên Dashboard, đổi trạng thái agent (`Sẵn sàng` / `Nghỉ`), thấy cập nhật tức thì qua WebSocket + đồng bộ `QueuePause` trên Asterisk.
6. **Lịch sử, Ghi âm & AI phân tích:** mở **Lịch sử cuộc gọi** → chọn cuộc gọi vừa thực hiện → nghe lại audio (tua thanh thời gian bằng HTTP `Range`) → bấm **Phân tích AI** → xem Transcript tiếng Việt có mốc thời gian, tóm tắt, cảm xúc và điểm chấm.
7. **Thống kê:** mở mục **Thống kê** xem biểu đồ theo ngày và hiệu suất theo agent.

## 3. Kiểm thử trên thiết bị thật (Wi-Fi ↔ 4G qua Coturn)

- **Điều kiện mạng:** cần IP công khai / VPS chạy HTTPS + WSS (trình duyệt di động chỉ cấp quyền Micro trên HTTPS) và mở cổng UDP `3478`, `49160-49200` cho Coturn.
- **Cấu hình `.env`:** đặt `TURN_EXTERNAL_IP=<IP_PUBLIC>` và khởi động lại `coturn`.
- **Thử nghiệm:**
  1. Thiết bị 1 dùng Wi-Fi đăng nhập `101`; thiết bị 2 dùng 4G đăng nhập `102`.
  2. Khởi tạo `VoiceSDK` với `iceTransportPolicy: 'relay'` và `iceServers` trỏ tới `turn:<IP_PUBLIC>:3478`.
  3. Gọi giữa `101` và `102`, xác nhận nghe rõ 2 chiều và log `docker logs kallo-coturn` ghi nhận phiên `CHANNEL_BIND`.

## 4. Checklist quay video dự phòng (OBS / Win+G)

- Độ phân giải `1920x1080`, 30fps, bật thu âm micro + âm thanh hệ thống để nghe rõ giọng gọi 2 chiều.
- Quay đủ 7 bước ở Mục 2 trong 1 clip liền mạch 3–5 phút, xuất file `.mp4` lưu cục bộ ngoài repo (không commit video nặng vào git).
- Kiểm tra lại video trước buổi trình bày: âm thanh rõ, không lộ `.env` hay `GROQ_API_KEY` trên màn hình.

## 5. Triển khai lên VPS có tên miền (HTTPS/WSS)
1. Trỏ DNS `A` của tên miền về IP VPS; chạy `sudo mingw32-make firewall` (Linux: `make firewall`) để mở 22/80/443/3478 và dải relay.
2. Trong `.env` đặt `KALLO_DOMAIN`, `ACME_EMAIL`, `PUBLIC_BASE_URL=https://<domain>`, `PUBLIC_API_BASE=https://<domain>/api/v1`,
   `PUBLIC_WS_BASE=wss://<domain>/ws`, `VOICE_WS_URL=wss://<domain>/sip`, `CORS_ORIGIN=https://<domain>,https://<crm>`,
   `TURN_EXTERNAL_IP=<IP công khai>`, `TURN_URLS=turn:<domain>:3478?transport=udp,turn:<domain>:3478?transport=tcp`, `WEBHOOK_ALLOW_HTTP=false`.
3. `make secrets && docker compose --profile prod up -d --build`, sau đó bật fail2ban (`--profile security`).
4. Kiểm tra: `https://<domain>/api/v1/health` trả 200; widget đăng ký qua `wss://<domain>/sip`; ép `relay` vẫn có tiếng.
5. Gọi video: đặt `LIVEKIT_NODE_IP=<IP công khai>` rồi chạy lại `make firewall` (mở 7881/tcp, 7882/udp; security group cũng phải mở) và thêm
   `--profile video` vào lệnh ở bước 3. `https://<domain>/rtc/validate` trả 401 là đúng, 502 là LiveKit chưa chạy.
