#!/bin/sh
# Sinh /etc/asterisk/pjsip_trunk.conf từ biến môi trường (.env) lúc container khởi động.
# Chưa khai VIETTEL_TRUNK_HOST -> ghi file rỗng, Asterisk chạy như chưa có trunk.
set -eu
OUT=/etc/asterisk/pjsip_trunk.conf
HOST="${VIETTEL_TRUNK_HOST:-}"

if [ -z "$HOST" ]; then
  echo "; Chưa cấu hình SIP Trunk Viettel (VIETTEL_TRUNK_HOST trống)" > "$OUT"
  chown asterisk "$OUT"
  exit 0
fi

OUT_PORT="${VIETTEL_TRUNK_OUT_PORT:?thiếu VIETTEL_TRUNK_OUT_PORT}"
# Dải IP Viettel được phép gửi SIP vào (mặc định chỉ IP báo hiệu), cách nhau bởi dấu phẩy.
MATCH="${VIETTEL_TRUNK_MATCH:-$HOST}"

cat > "$OUT" <<EOF
; File sinh tự động bởi gen-trunk.sh, không sửa tay.
[viettel-trunk](viettel-trunk-template)
type=endpoint
aors=viettel-trunk
; Trunk không có mật khẩu nên chỉ nhận SIP từ IP Viettel, mọi IP khác bị từ chối.
deny=0.0.0.0/0.0.0.0
permit=${MATCH}

[viettel-trunk]
type=aor
; Gọi ra (hotline -> phone): gửi INVITE tới IP:cổng gọi ra của Viettel.
contact=sip:${HOST}:${OUT_PORT}
; Gửi OPTIONS mỗi 60 giây để biết trunk còn sống ("pjsip show aors" thấy Avail).
qualify_frequency=60

[viettel-trunk]
type=identify
endpoint=viettel-trunk
; Gọi vào (phone -> hotline): SIP đến từ các IP này được coi là của trunk Viettel.
match=${MATCH}
EOF

# Asterisk chạy bằng user asterisk (-U) nên phải đọc được file này.
chown asterisk "$OUT"
