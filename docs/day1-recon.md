# Ngày 1: Kết quả khảo sát (Phase 0)

Ngày khảo sát: 2026-12-11.

## Máy chủ

| Mục | Kết quả |
|---|---|
| Hệ điều hành | Windows 11 (build 26300), Git Bash MINGW64, WSL2 |
| Docker | Desktop 4.62.0, engine 29.2.1 linux/amd64. Lúc đầu chưa chạy, đã bật lên |
| Docker Compose | v5.0.2 |
| Công cụ | Có `openssl`, `curl`, `git`, `mingw32-make`. Không có `make`, `nc` |

## Cổng

Đã chạy thử một container tạm publish toàn bộ các cổng cần dùng: thành công.

- TCP 5038, 8088, 3478, 5432, 6379: trống.
- UDP 10010 và 10011: ứng dụng NVIDIA (`NVIDIA Overlay`, `nvcontainer`) đang giữ ở
  `127.0.0.1`. Không cản Docker publish dải RTP, nhưng xem rủi ro trong `day1-notes.md`.
- UDP 3478, 49160-49200: trống.

## Image Asterisk `andrius/asterisk:22.10.1_debian-trixie`

| Mục | Kết quả |
|---|---|
| Phiên bản | Asterisk 22.10.1 |
| Entrypoint | `/usr/local/bin/entrypoint.sh` |
| Cmd | `/usr/sbin/asterisk -vvvdddf -T -W -U asterisk -p` |
| User | Khởi động bằng root, sau đó Asterisk tự hạ quyền xuống user `asterisk` |
| UID:GID | 1000:999 trong image; entrypoint đổi GID thành 1000 khi chạy |
| `/etc/asterisk` | Hơn 100 file mặc định |
| `/var/spool/asterisk/recordings` | Không có sẵn. Volume mới gắn vào thuộc root |
| File âm thanh | `/var/lib/asterisk/sounds` trống |
| `chan_sip` | Không có trong image |

**Cổng quyết định:** image có nhiều file cấu hình mặc định, nên **mount từng file**.

**Quyền ghi âm:** entrypoint chạy `chown -R` trên `/var/spool/asterisk`, nên volume
`recordings` chuyển sang user `asterisk`. Không cần xử lý thêm; tiêu chí A8 kiểm tra lại.

## Image Coturn `coturn/coturn:4.19.2-r0`

| Mục | Kết quả |
|---|---|
| Phiên bản | 4.19.2, cùng digest với `latest` lúc khảo sát |
| Entrypoint | `docker-entrypoint.sh`, tự thêm `turnserver` khi tham số đầu bắt đầu bằng `-` |
| Cmd | `--log-file=stdout --external-ip=$(detect-external-ip)` |
| User | `nobody:nogroup` |
| Công cụ | Có `turnutils_stunclient`, dùng được cho healthcheck |

Entrypoint chạy `eval` trên từng tham số, nên mật khẩu TURN chỉ nên gồm chữ và số.
