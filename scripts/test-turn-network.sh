#!/usr/bin/env bash
# Kiểm tra bản cấu hình mới trong Coturn tạm, không restart dịch vụ/cuộc gọi hiện tại.
set -eu
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."
set -a
source .env
set +a
name="kallo-turn-check-$$"
certs="$name-certs"
peer="$name-peer"
trap 'docker rm -f "$name" "$peer" >/dev/null 2>&1 || true; docker volume rm "$certs" >/dev/null 2>&1 || true' EXIT
docker volume create "$certs" >/dev/null
# Chứng chỉ tự ký chỉ cho test cô lập, uclient tin CA này bằng -E; không dùng trên trình duyệt thật.
docker run --rm -v "$certs:/certs" -e TEST_HOST="$name" --entrypoint sh andrius/asterisk:22.10.1_debian-trixie \
  -c 'openssl req -x509 -newkey rsa:2048 -nodes -keyout /certs/privkey.pem -out /certs/fullchain.pem -days 1 -subj "/CN=$TEST_HOST" -addext "subjectAltName=DNS:$TEST_HOST" >/dev/null 2>&1 && chmod 644 /certs/*.pem'
docker run -d --name "$name" --network "${TURN_TEST_NETWORK:-kallo-net}" \
  -e TURN_USER -e TURN_PASSWORD -e TURN_EXTERNAL_IP= -e TEST_HOST="$name" \
  -v "$(pwd)/infra/coturn/turnserver.conf:/etc/coturn/turnserver.conf:ro" \
  -v "$(pwd)/infra/coturn/start.sh:/usr/local/bin/kallo-turn.sh:ro" \
  -v "$certs:/etc/coturn/tls:ro" \
  --entrypoint /bin/sh coturn/coturn:4.19.2-r0 /usr/local/bin/kallo-turn.sh \
  --tls-listening-port=5349 --cert=/etc/coturn/tls/fullchain.pem --pkey=/etc/coturn/tls/privkey.pem >/dev/null
for i in {1..20}; do
  docker exec "$name" turnutils_stunclient 127.0.0.1 >/dev/null 2>&1 && break
  sleep 1
done
docker run -d --name "$peer" --network "${TURN_TEST_NETWORK:-kallo-net}" \
  --entrypoint turnutils_peer coturn/coturn:4.19.2-r0 -L 0.0.0.0 -p 3480 >/dev/null
peer_ip=$(docker inspect "$peer" --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}')
sleep 1
for protocol in udp tcp tls; do
  flags=()
  case "$protocol" in tcp) flags=(-t);; tls) flags=(-t -S -E /etc/coturn/tls/fullchain.pem -p 5349);; esac
  # Mật khẩu chỉ được đọc trong container, không in command/log chứa secret.
  out=$(docker exec "$name" sh -c 'exec timeout 15 turnutils_uclient -K 0 -c -n 10 -m 1 -l 160 -u "$TURN_USER" -w "$TURN_PASSWORD" "$@" "$TEST_HOST"' _ -e "$peer_ip" -r 3480 "${flags[@]}" 2>&1) || { echo "FAIL: TURN/$protocol không hoàn tất"; exit 1; }
  echo "$out" | grep -Eq 'tot_recv_msgs=[1-9][0-9]*' || { echo "FAIL: TURN/$protocol không nhận được gói"; exit 1; }
  echo "$out" | grep -Eq 'tot_send_msgs=10, tot_recv_msgs=10' || { echo "$out" | grep -E 'tot_send_msgs=|Total lost packets' | tail -4; echo "FAIL: TURN/$protocol mất gói trong test local"; exit 1; }
  echo "PASS: TURN/$protocol local gửi 10, nhận 10 gói qua relay."
done
