# Kallo

Tổng đài ảo tích hợp AI: Asterisk (PJSIP, WebRTC) + backend Go + Vue 3 + SDK bọc SIP.js.
Hiện tại (Ngày 1) repo chỉ có phần hạ tầng.

## Chạy hạ tầng

### Yêu cầu

- Docker Desktop (hoặc Docker Engine) có Docker Compose v2, đang chạy.
- `make`. Trên Windows có thể dùng `mingw32-make` với cùng cú pháp (`mingw32-make up`).
- Git for Windows (nếu dùng Windows), vì smoke test là script bash.

### Các bước

```bash
cp .env.example .env   # rồi đổi các mật khẩu trong .env (nên dùng: openssl rand -hex 12)
make up                # bật 4 service
make smoke             # kiểm tra, mong đợi "TẤT CẢ PASS"
```

| Lệnh | Tác dụng |
|---|---|
| `make ps` / `make logs` | Xem trạng thái / xem log |
| `make cli` | Vào dòng lệnh Asterisk, gõ `exit` để thoát |
| `make restart` | Khởi động lại, cần làm sau khi sửa file cấu hình |
| `make smoke-restart` | Như `make smoke`, kèm tắt/bật lại để kiểm tra dữ liệu còn nguyên |
| `make down` | Tắt, giữ nguyên dữ liệu |

### Bảng cổng

| Cổng | Mở cho | Vai trò |
|---|---|---|
| 5038/tcp | chỉ máy này | AMI: backend Go điều khiển Asterisk và nhận sự kiện |
| 8088/tcp | chỉ máy này | HTTP/WebSocket của Asterisk, trình duyệt kết nối vào đây |
| 10000-10100/udp | mọi mạng | RTP: âm thanh cuộc gọi |
| 3478/tcp+udp | mọi mạng | Coturn: STUN/TURN |
| 49160-49200/udp | mọi mạng | Coturn: dải trung chuyển âm thanh |
| 5432/tcp | chỉ máy này | PostgreSQL |
| 6379/tcp | chỉ máy này | Redis |

### Mỗi file cấu hình làm gì

| File | Vai trò |
|---|---|
| `infra/asterisk/conf/modules.conf` | Chọn tính năng (module) Asterisk nạp khi khởi động |
| `infra/asterisk/conf/pjsip.conf` | Khai báo đường nghe SIP (transport) và máy nhánh |
| `infra/asterisk/conf/http.conf` | Máy chủ HTTP/WebSocket để trình duyệt kết nối |
| `infra/asterisk/conf/rtp.conf` | Dải cổng truyền âm thanh |
| `infra/asterisk/conf/manager.conf` | Cổng AMI để backend điều khiển và nghe sự kiện |
| `infra/asterisk/conf/extensions.conf` | Kịch bản xử lý cuộc gọi (dialplan) |
| `infra/coturn/turnserver.conf` | Coturn: giúp âm thanh đi xuyên NAT/4G |

### Lưu ý

- **Sửa cấu hình Asterisk xong phải `docker compose restart asterisk`.** Các file được mount
  riêng lẻ, mà nhiều trình soạn thảo lưu bằng cách "ghi file mới rồi đổi tên", nên container
  có thể vẫn giữ bản cũ.
- **Đừng chạy `docker compose down -v`, `docker volume prune -a` hay
  `docker system prune -a --volumes`** nếu còn cần dữ liệu: khi container đã tắt, chúng có thể
  xóa cả database và file ghi âm.
- Đổi `POSTGRES_PASSWORD` trong `.env` không làm đổi mật khẩu của database đã tạo.
- Mật khẩu AMI trong `manager.conf` chỉ dùng cho máy phát triển (DEV ONLY).
