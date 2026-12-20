# Quy tắc tầng Hạ tầng & Viễn thông (`infra/`)

## Thành phần
- `infra/asterisk/conf/`: cấu hình Asterisk 20 (`pjsip.conf`, `extensions.conf`, `queues.conf`, `manager.conf`, `rtp.conf`, `http.conf`, `modules.conf`).
- `infra/asterisk/sounds/`: file âm thanh IVR (`ivr-greeting.wav`, 8 kHz mono PCM).
- `infra/backup/`: sao lưu PostgreSQL + ghi âm hằng ngày vào `backups/` (service `backup`), khôi phục bằng `mingw32-make restore NAME=...`.
- `infra/fail2ban/jail.d/asterisk.local`: jail chặn IP dò mật khẩu SIP (profile `security`, chỉ bật trên máy chủ Linux).
- `infra/coturn/turnserver.conf`: cấu hình Coturn STUN/TURN (không chứa mật khẩu; truyền qua `.env` trong `docker-compose.yml`).

## Quy tắc bắt buộc
1. **Không sửa tay `pjsip_dev_extensions.conf` và không commit file này** — sinh tự động bằng `mingw32-make ext-gen`.
2. **Đổ chuông nhiều tab/thiết bị:** trong `extensions.conf` luôn dùng `${PJSIP_DIAL_CONTACTS(${EXTEN}@${TDOMAIN})}` thay vì `Dial(PJSIP/${EXTEN})`.
3. **Hostname cố định:** giữ `hostname: kallo-asterisk` trong `docker-compose.yml` để header SIP `Contact` hợp lệ với `sip.js`.
4. **Bảo mật cổng:** AMI (`5038`), Postgres (`5432`), Redis (`6379`) chỉ bind `127.0.0.1`; `manager.conf` luôn có `deny=0.0.0.0/0.0.0.0`.
5. **Kiểm tra sau khi sửa:** chạy `mingw32-make reload`, `mingw32-make verify LAYER="infra telephony"` và `scripts/verify-turn-relay.sh`.
6. **Tách tenant:** endpoint/aor tên `<số>@<tenant>.<SIP_DOMAIN_SUFFIX>`, auth `<tenant>-<số>` và `tok-<tenant>-<số>`, `set_var=TENANT=<tenant>`. Mọi khóa AstDB và tên queue theo tenant; context mới phải gọi `Gosub(sub-tenant,s,1)` trước khi tra cứu. Kiểm tra bằng `node scripts/verify-tenancy.mjs`.
