# Thao tác tổng đài, SIP Trunk và gọi video 1-1

Nhánh triển khai: `feat/pbx-call-controls`. Phần nghe thử thực tế chưa được thay thế bằng unit test.

## Hành vi đã bổ sung

- Hold/unhold chỉ cập nhật trạng thái sau SIP 200; từ chối/timeout không báo đã hold thành công.
- Chờ xác nhận hold tối đa 15 giây; chặn thao tác giữ máy/chuyển máy chồng nhau.
- Unmute trong lúc hold vẫn không mở track gửi; unhold giữ nguyên lựa chọn mute trước đó.
- DTMF: một phím 0–9, *, #, A–D; ưu tiên RTP, fallback SIP INFO khi RTP không dùng được.
- Chuyển máy: REFER 202 chỉ là tiếp nhận yêu cầu; NOTIFY `message/sipfrag` 2xx mới báo thành công.
- Busy/không nghe/chưa đăng ký báo thất bại; không tự cúp cuộc gọi gốc vì một kết quả lỗi.
- Không có kết quả cuối sau 45 giây hoặc mất phiên thì báo chưa xác định, không báo thành công giả.
- Dashboard/widget hiển thị tiến trình chuyển; dashboard giữ số đích khi thao tác thất bại.
- Dialplan trả nguyên nhân bận/không nghe/không có contact, thay vì kết thúc bình thường cho mọi trường hợp.

## Kiểm tra tự động

```sh
npm --prefix packages/sdk run build
npm --prefix packages/sdk test
node scripts/verify-pbx-signaling.mjs
node scripts/verify-e2e.mjs
```

- 71 test SDK, gồm 10 vòng hold/unhold kết hợp mute, re-INVITE bị từ chối, hủy pending khi cúp,
  DTMF fallback và REFER/NOTIFY thành công/thất bại/timeout.
- Script SIP dùng 102/103, không mở micro: 103 chưa đăng ký trả 480, Busy trả 486,
  có đăng ký nhưng không nghe trả 480 nếu ring timeout không quá 30 giây.
- Script không chạy nếu 103 đã có contact; không dùng lúc các máy nhánh này đang phục vụ người dùng.
- E2E tạo cuộc gọi Local/600, đối chiếu CDR đúng Linkedid và tải WAV từ đúng CDR qua API.
- Những kiểm tra này không chứng minh âm thanh hai chiều hoặc chuyển REFER qua ba máy thật đã đạt.

## Checklist thiết bị thật — còn chờ

1. Đăng ký 101, 102, 103 trên ba trình duyệt/thiết bị riêng; cấp quyền micro, ưu tiên tai nghe.
2. Gọi 101 tới 102; mute/unmute tối thiểu 10 lần. Mỗi lần xác nhận phía kia mất/có tiếng đúng.
3. Hold/unhold tối thiểu 10 lần, nói thử cả hai chiều sau mỗi lần; thử cả khi đang mute.
4. Gọi IVR 1900 trong giờ mở cửa, bấm 1 lúc lời chào đang phát và sau lời chào; phải vào sales.
   Ngoài giờ sẽ vào voicemail: kiểm tra cấu hình giờ làm việc, không coi đây là lỗi DTMF.
5. Khi 101 nói với 102, thực hiện chuyển từ phía cần chuyển tới 103. Xác nhận hai bên còn lại nói được;
   giao diện phải nhận kết quả chuyển cuối, không chỉ thông báo tổng đài đã nhận yêu cầu.
6. Lặp bước 5 khi 103 bận, không nhấc máy và chưa đăng ký; ghi SIP/status, tình trạng cuộc gọi gốc.
   Khả năng giữ cầu gọi gốc sau chuyển thất bại còn phụ thuộc cách Asterisk thực hiện blind transfer.
7. Nếu dùng queue: agent sẵn sàng nhận được cuộc gọi; tạm nghỉ không nhận; mất kết nối không bị chọn mãi.
8. Với từng cuộc: ghi thời điểm, Linkedid, các máy tham gia, kết quả, CDR/disposition và nội dung ghi âm.

## SIP Trunk — chưa đấu số thật trong lượt triển khai này

- Cấu hình hiện có dành cho Viettel xác thực IP; không mặc định tương thích nhà cung cấp yêu cầu REGISTER.
- Chưa kích hoạt/gọi ra số thật; cần xác nhận IP/cổng nhà mạng, IP public/NAT, hotline và quyền gọi ra.
- Chốt kế hoạch số với nhà mạng trước khi chuẩn hóa 0/+84/0084; hiện route cũ chỉ định hướng số bắt đầu 0.
- Rà soát lại pattern số 8–12 chữ số trong outbound context trước khi dùng trunk thực tế.
- Kiểm tra caller ID được nhà mạng cho phép; phản hồi 403/404/480/486/503 phải được ghi nhận theo cuộc gọi.
- Kiểm tra định tuyến DID vào đúng tenant/IVR/queue/máy nhánh và tenant nào được phép gọi ra.
- Mở SIP/UDP chỉ theo IP nhà mạng, không mở rộng ACL để chữa lỗi kết nối.
- Nghiệm thu riêng tối thiểu 10 cuộc vào và 10 cuộc ra; đối chiếu số hiển thị, CDR, WAV và nghe hai chiều.

Tham chiếu: [PJSIP DTMF](https://docs.asterisk.org/Latest_API/API_Documentation/Module_Configuration/res_pjsip/),
[hangup causes](https://docs.asterisk.org/Configuration/Miscellaneous/Hangup-Cause-Mappings/).

## Gọi video 1-1 — thiết kế

Phần này là căn cứ để làm các hạng mục `VID` trong [ROADMAP](../ROADMAP.md). Muốn làm khác thì sửa ở đây trước, rồi mới sửa code.

### Phạm vi bản đầu
- **Có:** nhân viên tạo cuộc gọi trên Dashboard, gửi link cho khách; khách mở link trên trình duyệt, không cần tài khoản; hai bên thấy và nghe nhau, bật/tắt camera và micro, đổi thiết bị; lưu lịch sử.
- **Không có:** ghi hình, AI phân tích, chia sẻ màn hình, quá 2 người, chuyển cuộc thoại đang diễn ra thành video, video trong `<voice-widget>`.

### Quyết định kỹ thuật
| Quyết định | Lý do |
| --- | --- |
| Video đi qua LiveKit tự cài (`livekit/livekit-server:v1.14.1`, Apache-2.0); Asterisk giữ nguyên, chỉ lo thoại | Video hỏng không kéo theo thoại; sau này thêm người không phải đổi nền tảng |
| Frontend dùng `livekit-client` 2.26.3 (Apache-2.0), chỉ tải khi mở trang video | Không làm nặng các trang khác và file SDK nhúng |
| Backend **không** dùng `server-sdk-go`: tự ký JWT HS256 và gọi RoomService qua HTTP JSON (`/twirp/livekit.RoomService/<hàm>`) | SDK đó yêu cầu Go 1.26, backend đang giữ Go 1.23; chỉ cần 3 hàm `CreateRoom`, `DeleteRoom`, `ListRooms` |
| Lưu bảng riêng `video_calls`, không ghi vào `call_logs` | `call_logs` gắn với `linked_id` của Asterisk và là nguồn của SLA, thống kê, AI |
| Phòng chỉ do backend tạo (`room.auto_create: false`), `max_participants: 2` | Token còn hạn cũng không tự mở lại được phòng đã kết thúc |
| Chạy 1 node, không nối LiveKit vào Redis | Redis chỉ cần khi nhiều node; đổi lại, LiveKit khởi động lại thì cuộc gọi đang diễn ra bị ngắt |

### Mạng
| Cổng | Dùng cho | Mở ra ngoài |
| --- | --- | --- |
| 7880/tcp | API và WebSocket báo hiệu | Không, bind `127.0.0.1`. Caddy chỉ chuyển `/rtc*` tới đây, tuyệt đối không chuyển `/twirp` |
| 7882/udp | Hình và tiếng (đường chính, `rtc.udp_port`) | Có: compose, `ufw` và `DOCKER-USER` trong `scripts/firewall-setup.sh` |
| 7881/tcp | Hình và tiếng khi mạng khách chặn UDP | Có, như trên |
| 5349/tcp | TURN/TLS qua Coturn khi hai cổng trên đều bị chặn; cần `docker-compose.network.yml` | Có, dùng chung với thoại |
- `NODE_IP`: IP công khai của máy chủ khi chạy thật, `127.0.0.1` khi thử trên một máy. Sai giá trị này thì vào được phòng nhưng không có hình và tiếng.
- Trình duyệt chỉ cấp camera trên HTTPS hoặc `localhost`; thử bằng điện thoại phải dùng tên miền có chứng chỉ.

### Luồng và trạng thái
1. Nhân viên tạo cuộc gọi: lưu `waiting`, trả link `https://<tên miền>/v#<mã mời>` đúng một lần.
2. Mỗi bên xin vào: backend kiểm tra quyền, gọi `CreateRoom` (phòng đã có thì dùng lại), trả địa chỉ LiveKit và token.
3. LiveKit báo `participant_joined`/`participant_left`/`room_finished` qua webhook; backend cập nhật DB và phát sự kiện `video.updated` lên `/ws`.

| Chuyển trạng thái | Điều kiện |
| --- | --- |
| `waiting` → `active` | Lần đầu có đủ hai bên trong phòng; ghi `started_at`. Một bên rớt vẫn là `active` để vào lại |
| `active` → `ended` | Nhân viên/quản lý bấm kết thúc, phòng đóng sau 60 giây không còn ai, hoặc quá 120 phút |
| `waiting` → `ended` / `expired` | Nhân viên hủy / quá 24 giờ. Phòng trống tự đóng khi đang `waiting` không làm hỏng link |
- Mỗi 30 giây backend đối chiếu `ListRooms`, đóng cuộc `active` không còn phòng để bù webhook bị mất; hai lần liên tiếp không gọi được LiveKit thì coi như mất máy chủ. Cập nhật trạng thái phải an toàn khi webhook tới trùng hoặc sai thứ tự.

### API (`/api/v1/video`)
| Endpoint | Ai gọi | Kết quả |
| --- | --- | --- |
| `POST /calls`, `GET /calls`, `GET /calls/{id}` | Đã đăng nhập; `agent` chỉ thấy cuộc của mình, `admin`/`supervisor` thấy cả tenant | Tạo, danh sách phân trang, chi tiết |
| `POST /calls/{id}/join` | Người tạo | `{url, token}`; đang ở phòng khác 409 |
| `POST /calls/{id}/end` | Người tạo, `admin`, `supervisor` | Chuyển `ended`, gọi `DeleteRoom`; LiveKit lỗi thì vẫn kết thúc và xóa phòng ở lần đối chiếu sau |
| `POST /guest/join` `{invite, name}` | Khách, không đăng nhập | `{url, token}`; mã sai 404, đã kết thúc hoặc hết hạn 410 |
| `POST /webhook` | LiveKit | Chữ ký hoặc checksum sai 401 |

### Bảo mật và bảo vệ phần thoại
- Mã mời ngẫu nhiên 32 byte, DB chỉ lưu SHA-256; đặt sau dấu `#` để không lọt vào log máy chủ. Token LiveKit sống 10 phút, chỉ vào đúng một phòng, chỉ phát camera và micro; định danh cố định theo vai (`agent`, `guest`) nên mở tab thứ hai sẽ thay tab cũ.
- Webhook: kiểm JWT trong `Authorization` bằng `LIVEKIT_API_SECRET` và so SHA-256 của body. Giới hạn tần suất `guest/join` theo IP thật do Caddy chuyển tới; `loginLimiter` hiện đọc `RemoteAddr`, sau proxy là IP của Caddy nên không dùng nguyên được.
- Tối đa `VIDEO_MAX_ACTIVE` phòng cùng lúc (mặc định 10, vượt trả 429). `/ready` không phụ thuộc LiveKit; chưa cấu hình LiveKit thì API video trả 503, phần còn lại chạy bình thường.
- Nhân viên vào phòng thì tạm dừng nhận cuộc từ queue và chiến dịch theo cùng cách với `POST /agents/status`; ra khỏi phòng thì mở lại, trừ khi họ đã tự nghỉ từ trước. Đang nghe thoại thì không vào được phòng video.

### Chất lượng hình
- Thu 1280×720, 30 hình/giây; VP8 tối đa 1,7 Mbps; bật simulcast, `adaptiveStream`, `dynacast` để tự giảm nét khi mạng yếu. Tiếng Opus, bật khử vọng và khử ồn.
- Máy chủ gửi ra khoảng 3,4 Mbps mỗi cuộc, 34 Mbps khi đủ 10 cuộc. Mỗi người dùng cần tải lên từ 3 Mbps để giữ 720p.
