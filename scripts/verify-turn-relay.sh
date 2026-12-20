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

# 3. Phải nhận được gói thật trong chính lượt thử; không dùng log của phiên khác.
target=$(docker exec kallo-coturn hostname -i 2>/dev/null | awk '{print $1}')
for protocol in udp tcp; do
  flags=()
  [ "$protocol" = udp ] || flags=(-t)
  out=$(docker exec kallo-coturn timeout 15 turnutils_uclient -y -c -n 5 -m 1 -l 160 -u "$TURN_USER" -w "$TURN_PASSWORD" "${flags[@]}" -p 3478 "$target" 2>&1)
  rc=$?
  if [ "$rc" = 0 ] && echo "$out" | grep -q 'tot_send_msgs=10, tot_recv_msgs=10'; then
    row "TURN-3/$protocol" PASS "gửi 10/nhận 10 gói relay local"
  else
    row "TURN-3/$protocol" FAIL "relay local chưa nhận đủ gói; kiểm tra external-ip/NAT (public NAT có thể không hỗ trợ hairpin)"
  fi
done

# 4. Từ chối mật khẩu sai
bad_out=$(docker exec kallo-coturn timeout 8 turnutils_uclient -v -y -c -n 1 -m 1 -u "$TURN_USER" -w "sai-mat-khau-123" -p 3478 127.0.0.1 2>&1 || true)
# uclient lặp challenge mà không in mã 401. Cần có nhiều phản hồi thật và không
# được cấp relay; timeout/im lặng đơn thuần không được tính PASS.
bad_responses=$(printf '%s\n' "$bad_out" | grep -c 'allocate response received' || true)
if [ "$bad_responses" -ge 3 ] && \
   ! echo "$bad_out" | grep -qiE 'Received relay addr|INFO success|unknown allocate response|tot_recv_msgs=[1-9]'; then
  row "TURN-4" PASS "mật khẩu sai nhận challenge lặp, không được cấp relay"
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
