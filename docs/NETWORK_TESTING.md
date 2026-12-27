# Kiểm thử nghe gọi qua nhiều mạng

Trạng thái: đã chuẩn bị cấu hình; chưa nghiệm thu internet khi chưa có IP public/tên miền.
Không dùng số echo 600 để thay thế cuộc gọi giữa hai thiết bị thật.
Local đã cập nhật stack: infra/telephony, Redis AUTH, relay UDP/TCP, SIP reconnect, API/WS/CDR đạt.
Admin local dùng `ADMIN_PASSWORD` trong `.env`; không đưa mật khẩu vào báo cáo/PR.

## Chuẩn bị máy chủ

1. Cần IPv4 public tĩnh, DNS `pbx.example.org` và `turn.example.org` trỏ về IP đó.
   Nếu sau router, forward giữ nguyên cổng; CGNAT cần VPS/IP public khác.
2. Giữ secrets hiện tại trong `.env`; không chạy lại `make secrets` trên hệ thống đang dùng.
   Đặt các biến sau bằng giá trị thật, không dùng địa chỉ mẫu:

```dotenv
KALLO_DOMAIN=pbx.example.org
ACME_EMAIL=ops@example.org
PUBLIC_BASE_URL=https://pbx.example.org
VOICE_WS_URL=wss://pbx.example.org/sip
CORS_ORIGIN=https://pbx.example.org
PUBLIC_API_BASE=
PUBLIC_WS_BASE=
ASTERISK_PUBLIC_IP=<IPv4-public>
TURN_EXTERNAL_IP=<IPv4-public>
TURN_URLS=stun:turn.example.org:3478,turn:turn.example.org:3478?transport=udp,turn:turn.example.org:3478?transport=tcp,turns:turn.example.org:5349?transport=tcp
TURN_TLS_DIR=/đường/dẫn/chứng-chỉ-turn
```

3. `TURN_USER`/`TURN_PASSWORD` cần khớp backend và Coturn; không chia sẻ voice-token/log secrets.
   `TURN_TLS_DIR` chứa `fullchain.pem`, `privkey.pem` đọc được bởi Coturn, chứng chỉ còn hạn
   và đúng hostname `turn.example.org`. Mount cả thư mục thật; khi gia hạn cần restart Coturn.
   Caddy tự cấp/gia hạn chứng chỉ HTTPS của dashboard; chứng chỉ TURN quản lý riêng.
4. NAT Asterisk được sinh lúc container khởi động: ánh xạ IP container sang public IPv4,
   giữ candidate LAN để thử đường nội bộ. Máy nhiều interface cần `ASTERISK_ICE_LOCAL_IP`.
   Không bật STUN ngoài cho Asterisk khi đã dùng ánh xạ NAT tĩnh này.
5. Mở các cổng sau trên firewall máy chủ, security group và router:

| Cổng | Giao thức | Vai trò |
| --- | --- | --- |
| 80, 443 | TCP | Caddy cấp chứng chỉ, HTTPS/WSS |
| 3478 | TCP, UDP | STUN/TURN |
| 5349 | TCP | TURN qua TLS |
| 10000–10100 | UDP | RTP Asterisk |
| 49160–49200 | UDP | Relay Coturn |
| 7882, 7881 | UDP, TCP | Hình và tiếng của gọi video, chỉ khi bật LiveKit |

Coturn chạy bằng user 65534: `privkey.pem` quyền `0600` của root thì nó tắt TLS mà vẫn báo healthy. Cấp quyền đọc cho user đó và
kiểm tra `docker logs kallo-coturn` không có dòng `cannot find private key file`.

AMI/DB/Redis/Asterisk HTTP giữ loopback; SIP/UDP 5060 chỉ mở theo IP nhà mạng nếu dùng trunk.
Xem trước `bash scripts/firewall-setup.sh --dry-run`; chỉ áp dụng trên máy chủ Linux đúng mục tiêu.
TURN/TCP/TLS là đoạn trình duyệt tới Coturn; Coturn tới Asterisk vẫn cần UDP.
Nếu mạng chỉ cho TCP 443 ra ngoài, cần TURN/TLS trên IP khác cổng 443 hoặc proxy TURN phù hợp;
HTTPS Caddy hiện có không tự chuyển tiếp TURN. Chưa coi trường hợp này là đã hỗ trợ/đã đạt.

## Kiểm tra và triển khai

```sh
node scripts/verify-network.mjs
node scripts/verify-network-live.mjs
node scripts/verify-https-wss.mjs
bash scripts/test-turn-network.sh
docker compose -f docker-compose.yml -f docker-compose.network.yml --profile prod config --quiet
docker compose -f docker-compose.yml -f docker-compose.network.yml --profile prod up -d --build
bash scripts/verify-turn-relay.sh
```

Lệnh `up` có thể khởi động lại dịch vụ: thực hiện lúc không còn cuộc gọi.
`verify-network-live.mjs` chỉ thử local, không mở media; đã đạt API/event WS/token/SIP.
`verify-https-wss.mjs` thử Caddy tạm, chỉ tiến trình con tin CA test; lượt đầu chưa đạt.
Script HTTPS chỉ đổi SIP URL trong bộ thử, không chứng minh backend đã cấp WSS public đúng.
`test-turn-network.sh` kiểm chứng cấu hình local trong container tạm, không thay Coturn đang chạy.
Script thử UDP/TCP/TLS qua UDP echo peer riêng; chứng chỉ TLS test chỉ được tin bằng CA tạm.
TLS client-to-client của uclient từng hụt 1–2/10 gói; peer riêng đạt ba lượt liên tiếp.
Kết quả này chưa giải thích hết khác biệt của bộ thử và không thay nghiệm thu trên trình duyệt.
Local không quảng bá relay `127.0.0.1`; dùng IP interface Coturn để Asterisk cùng Docker truy cập.
Truy cập `https://pbx.example.org` trên thiết bị khác; không bỏ qua lỗi chứng chỉ.
Kiểm tra Network của trình duyệt: API và event WS cùng origin, SIP dùng `wss://.../sip`.
Không có URL `localhost`/`127.0.0.1` trong token cho thiết bị ở xa; SIP domain tenant nội bộ
khác với địa chỉ mạng WebSocket, không bắt buộc là DNS public.
Dashboard/SDK ưu tiên `iceServers` do ứng dụng cấp, sau đó `ice_servers` trong voice-token.
SDK: `new VoiceSDK({ tokenProvider, iceTransportPolicy: 'relay', turnTransport: 'tcp' })` để ép TCP.
Dashboard: ngắt máy nhánh, mở “Kiểm tra đường mạng”, bật relay, chọn UDP/TCP/TLS rồi kết nối lại.
Mở “Chẩn đoán âm thanh”: phải có `Đường kết nối = relay`, gói gửi/nhận tăng ở cả hai máy.
`Trình duyệt tới TURN` cho biết udp/tcp/tls nếu trình duyệt cung cấp; thiếu là chưa xác định.
Không kết luận từ danh sách candidate đơn thuần: chỉ đọc cặp đã được ICE chọn.

## UDP bị hạn chế và ghi nhận kết quả

- Máy chủ cần cấp đủ URL UDP/TCP/TLS trong `TURN_URLS`; dashboard chọn “Chỉ TURN/TCP”.
- Ép relay; chặn UDP **ở thiết bị thử** và xác nhận vẫn nghe hai chiều.
- Ngắt máy nhánh, chọn “Chỉ TURN/TLS”, kết nối lại và gọi để xác nhận TLS.
- Khôi phục đầy đủ URL sau thử. Không chặn UDP của máy chủ vì sẽ ngắt đoạn relay/RTP.
- Mỗi lỗi ghi thời gian, callId, mạng hai bên, trình duyệt, SIP/media state, cặp candidate,
  giao thức, packet counters, loss/jitter/RTT trước/sau; không xuất SDP, IP hay credentials.
- Khoảng lặng không chứng minh mất tiếng. So sánh hai đầu khi nói thử, trạng thái media
  và counters; SIP vẫn Online không có nghĩa RTP hoạt động.

## Ma trận nghiệm thu — chưa thực hiện

| Bên A | Bên B | Số cuộc đạt/tổng | Kết quả |
| --- | --- | --- | --- |
| Wi-Fi A | Wi-Fi A | 0/5 | Chờ kiểm thử |
| Wi-Fi A | Wi-Fi B | 0/5 | Chờ kiểm thử |
| Wi-Fi | 4G | 0/5 | Chờ kiểm thử |
| 4G | Wi-Fi | 0/5 | Chờ kiểm thử |
| Ép TURN relay | Mạng khác | 0/5 | Chờ kiểm thử |

Mỗi cuộc phải nói/nghe hai chiều, mute/unmute và cúp đúng; ghi callId và đường đã chọn.
Chỉ nghiệm thu khi đủ tối thiểu 25 cuộc và không còn lỗi mất tiếng/một chiều chưa rõ nguyên nhân.
Kiểm tra uclient trong container chỉ xác nhận Coturn cục bộ, không thay thế ma trận này.

Tham khảo: [Asterisk ICE](https://docs.asterisk.org/Configuration/Miscellaneous/Interactive-Connectivity-Establishment-ICE-in-Asterisk/),
[ánh xạ ICE](https://github.com/asterisk/asterisk/blob/22/configs/samples/rtp.conf.sample),
[Coturn NAT/TLS](https://github.com/coturn/coturn/blob/master/README.turnserver).
