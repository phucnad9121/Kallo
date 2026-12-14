#!/usr/bin/env bash
# Kiểm chứng Coturn TURN relay thật: cấu hình, xác thực, ALLOCATE/CREATE_PERMISSION/CHANNEL_BIND.
set -u
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 2

FAILS=0
row() {
  printf '%-10s | %-4s | %s\n' "$1" "$2" "$3"
  [ "$2" = PASS ] || FAILS=$((FAILS + 1))
}

if [ ! -f .env ]; then
  row "TURN-0" FAIL "thiếu file .env"
  exit 1
fi
set -a
# shellcheck disable=SC1091
source .env
set +a

echo
echo "Kiểm tra   | KQ   | Chi tiết"
echo "-----------+------+---------------------------------------------------------"

# 1. Container Coturn khỏe
status=$(docker inspect -f '{{.State.Health.Status}}' kallo-coturn 2>/dev/null || echo "missing")
if [ "$status" = "healthy" ]; then
  row "TURN-1" PASS "kallo-coturn healthy"
else
  row "TURN-1" FAIL "kallo-coturn=$status"
fi

# 2. Cấu hình turnserver.conf + rtp.conf
if grep -q '^lt-cred-mech' infra/coturn/turnserver.conf && \
   grep -q '^fingerprint' infra/coturn/turnserver.conf && \
   grep -q '^icesupport=yes' infra/asterisk/conf/rtp.conf; then
  row "TURN-2" PASS "turnserver.conf (lt-cred-mech, fingerprint) & rtp.conf (icesupport=yes)"
else
  row "TURN-2" FAIL "thiếu cấu hình bắt buộc trong turnserver.conf hoặc rtp.conf"
fi

# 3. Cấp phát phiên TURN thật (ALLOCATE + CREATE_PERMISSION + CHANNEL_BIND)
out=$(docker exec kallo-coturn timeout 4 turnutils_uclient -y -n 1 -m 1 -l 16 -u "$TURN_USER" -w "$TURN_PASSWORD" -p 3478 127.0.0.1 2>&1 || true)
logs=$(docker logs --since 15s kallo-coturn 2>&1 || true)
if echo "$logs" | grep -q "CREATE_PERMISSION processed, success" && \
   echo "$logs" | grep -q "CHANNEL_BIND processed, success"; then
  row "TURN-3" PASS "ALLOCATE + CREATE_PERMISSION + CHANNEL_BIND thành công với user=$TURN_USER"
else
  row "TURN-3" FAIL "không thấy CREATE_PERMISSION/CHANNEL_BIND thành công trong log Coturn"
fi

# 4. Từ chối mật khẩu sai
bad_out=$(docker exec kallo-coturn timeout 5 turnutils_uclient -y -n 1 -m 1 -u "$TURN_USER" -w "sai-mat-khau-123" -p 3478 127.0.0.1 2>&1 || true)
bad_logs=$(docker logs --since 10s kallo-coturn 2>&1 || true)
if echo "$bad_out$bad_logs" | grep -qiE "401|error|Unauthorized|Wrong|failed"; then
  row "TURN-4" PASS "mật khẩu TURN sai bị từ chối"
else
  row "TURN-4" FAIL "không thấy từ chối khi sai mật khẩu TURN"
fi

# 5. VoiceSDK hỗ trợ ép iceTransportPolicy='relay'
if grep -q 'iceTransportPolicy' packages/sdk/src/voice-sdk.ts && \
   grep -q 'iceServers' packages/sdk/src/voice-sdk.ts; then
  row "TURN-5" PASS "VoiceSDK hỗ trợ cấu hình iceServers và iceTransportPolicy='relay'"
else
  row "TURN-5" FAIL "VoiceSDK chưa hỗ trợ iceTransportPolicy"
fi

echo
if [ "$FAILS" -eq 0 ]; then
  echo "KẾT QUẢ TURN RELAY: TẤT CẢ PASS"
  exit 0
fi
echo "KẾT QUẢ TURN RELAY: $FAILS mục FAIL"
exit 1
