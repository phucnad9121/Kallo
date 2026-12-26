#!/bin/sh
# Dùng khi bật docker-compose.network.yml: thêm Coturn (TURN/TLS) vào cấu hình LiveKit, để mạng
# chặn cả 7882/udp lẫn 7881/tcp vẫn gọi video được. Bí mật chỉ nằm trong container, không vào file gốc.
set -eu
quote() { printf "'%s'" "$(printf %s "$1" | sed "s/'/''/g")"; }
{
  sed '/^rtc:/q' /etc/livekit.yaml
  echo "  turn_servers:"
  echo "    - host: $(quote "${LIVEKIT_TURN_HOST:?thiếu tên miền TURN}")"
  echo "      port: 5349"
  echo "      protocol: tls"
  echo "      username: $(quote "${TURN_USER:?}")"
  echo "      credential: $(quote "${TURN_PASSWORD:?}")"
  sed '1,/^rtc:/d' /etc/livekit.yaml
} > /tmp/livekit.yaml
exec /livekit-server --config /tmp/livekit.yaml
