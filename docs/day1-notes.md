# Ngày 1: Ghi chú

## Phiên bản image thực tế

| Service | Tag | Phiên bản | Digest |
|---|---|---|---|
| asterisk | `andrius/asterisk:22.10.1_debian-trixie` | 22.10.1 | `sha256:fa1d49e3826d…` |
| coturn | `coturn/coturn:4.19.2-r0` | 4.19.2 | `sha256:ccdbc51e6f07…` |
| postgres | `postgres:16-alpine` | 16.16 | `sha256:a0aa83bb6b60…` |
| redis | `redis:7-alpine` | 7.4.12 | `sha256:7f7d30b7fdd0…` |

Tag của postgres và redis chỉ cố định phiên bản chính, bản vá có thể đổi khi pull lại.

## Lỗi đã gặp (lỗi → nguyên nhân → cách sửa)

1. A10 FAIL, log Coturn không có dòng listener → Coturn 4.19 chỉ in dòng này ở mức log chi
   tiết → thêm `verbose` vào `turnserver.conf`.
2. Log Coturn báo `Bad configuration format: no-dtls` và `no-cli option is deprecated` → bản
   4.19 đã tắt sẵn DTLS và CLI, bỏ hai tùy chọn này → xóa hai dòng khỏi `turnserver.conf`.
3. Log Asterisk lệch 7 tiếng dù đã đặt `TZ` → Asterisk đọc `/etc/localtime`, không đọc `TZ` →
   bọc entrypoint trong `docker-compose.yml` để trỏ `/etc/localtime` theo `TZ`. Vì đổi
   entrypoint nên phải ghi lại CMD gốc; khi nâng cấp image cần so lại CMD này.

## Khác với đề bài

- Thêm healthcheck cho Coturn vì image có sẵn `turnutils_stunclient`.
- Thêm `.gitattributes` để script và file cấu hình luôn dùng xuống dòng LF trên Windows.
- Thêm `make smoke-restart` cho A11. `make smoke` thường không tắt hệ thống nên không có A11.
- Máy không có `nc`, smoke test dùng `/dev/tcp` của bash để thay thế.
- Smoke test kiểm tra thêm: đăng nhập AMI thật, và 4 cổng nhạy cảm chỉ mở ở `127.0.0.1`.

## Điểm bất thường nhưng chấp nhận được

- Log Asterisk có một số ERROR/WARNING lúc khởi động (`cdr_pgsql`, `res_config_ldap`,
  `res_hep_*`, `format_ogg_vorbis`...). Đó là các module chưa cấu hình mà `autoload=yes` vẫn
  thử nạp. Không ảnh hưởng phần đang dùng.
- File mẫu `extensions.ael` của image tạo các context `ael-*`. Chưa có gì trỏ tới chúng.
- Log Coturn cảnh báo thiếu chứng chỉ: đúng dự kiến vì chưa bật TLS.
- Image Asterisk khai báo 6 volume ẩn danh. Mỗi lần `down` rồi `up` sẽ để lại bộ volume ẩn
  danh cũ không dùng nữa; log Asterisk cũ nằm trong đó.
- Có volume `kallo_kallo_mongo_data` từ trước, không do compose này tạo, không đụng tới.

## Để dành cho Ngày 2

- Transport `wss`, chứng chỉ TLS, cổng 8089, endpoint 101/102, dialplan gọi nội bộ.
- **Âm thanh trên Docker Desktop:** Asterisk sẽ quảng bá IP nội bộ của container (172.x) mà
  trình duyệt không tới được. Dự kiến phải cấu hình `external_media_address` hoặc
  `ice_host_candidates`.
- **UDP 10010/10011 bị NVIDIA giữ ở 127.0.0.1:** nếu trình duyệt gửi âm thanh tới
  `127.0.0.1`, cuộc gọi trúng hai cổng này có thể mất tiếng ngẫu nhiên. Cách tránh: dùng IP
  LAN của máy, tắt NVIDIA Overlay, hoặc dời dải RTP.
- **Chưa có file âm thanh:** `Playback(demo-congrats)`, tiếng bíp... chưa chạy được. Cần tải
  bộ âm thanh của Asterisk hoặc tự thu vào `infra/asterisk/sounds`.
- Cân nhắc `noload => pbx_ael.so` và các module không dùng để log gọn hơn.
