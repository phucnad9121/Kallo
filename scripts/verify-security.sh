#!/usr/bin/env bash
# Kiểm tra bảo mật cơ bản: AMI nội bộ, không bí mật trong repo, CORS, rate-limit đăng nhập.
set -u
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 2

FAILS=0
row() {
  printf '%-10s | %-4s | %s\n' "$1" "$2" "$3"
  [ "$2" = PASS ] || FAILS=$((FAILS + 1))
}

echo
echo "Kiểm tra   | KQ   | Chi tiết"
echo "-----------+------+---------------------------------------------------------"

# 1. AMI chỉ trong mạng nội bộ / loopback (không mở 0.0.0.0)
ami_port=$(docker port kallo-asterisk 5038 2>/dev/null || echo "")
if echo "$ami_port" | grep -q '0\.0\.0\.0'; then
  row "SEC-1a" FAIL "cổng AMI 5038 đang mở ra 0.0.0.0 ($ami_port)"
elif grep -q '^deny=0\.0\.0\.0/0\.0\.0\.0' infra/asterisk/conf/manager.conf; then
  row "SEC-1a" PASS "AMI chỉ nghe nội bộ/loopback (${ami_port:-nội bộ}), manager.conf có deny=0.0.0.0"
else
  row "SEC-1a" FAIL "manager.conf thiếu deny=0.0.0.0/0.0.0.0"
fi

# 2. Không bí mật nào bị commit vào git
tracked_secrets=$(git ls-files .env infra/asterisk/conf/pjsip_dev_extensions.conf 2>/dev/null || true)
leaked_keys=$(git grep -E 'gsk_[A-Za-z0-9]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY' 2>/dev/null || true)
if [ -z "$tracked_secrets" ] && [ -z "$leaked_keys" ]; then
  row "SEC-1b" PASS "không có .env, pjsip_dev_extensions.conf hay API key/private key trong git"
else
  row "SEC-1b" FAIL "phát hiện bí mật trong git: $tracked_secrets $leaked_keys"
fi

# 3. Kiểm tra CORS preflight trên API đang chạy
cors_headers=$(curl -sS -i -X OPTIONS http://127.0.0.1:8081/api/v1/auth/login \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" 2>/dev/null || true)
if echo "$cors_headers" | grep -qi '204 No Content' && \
   echo "$cors_headers" | grep -qi 'Access-Control-Allow-Origin:' && \
   echo "$cors_headers" | grep -qi 'Access-Control-Allow-Headers:.*Authorization'; then
  row "SEC-1c" PASS "CORS preflight trả 204 kèm Allow-Origin và Allow-Headers"
else
  row "SEC-1c" FAIL "CORS preflight không đạt yêu cầu"
fi

# 4. Kiểm tra cơ chế giới hạn thử đăng nhập (rate-limit 429)
if grep -q 'newLoginLimiter' backend/internal/httpapi/server.go && \
   grep -q 'StatusTooManyRequests' backend/internal/httpapi/server.go; then
  row "SEC-1d" PASS "đã kích hoạt loginLimiter trả HTTP 429 chống brute-force"
else
  row "SEC-1d" FAIL "thiếu loginLimiter hoặc HTTP 429 trong httpapi/server.go"
fi

# 5. Chống dò mật khẩu SIP: log bảo mật, giới hạn yêu cầu lạ, ẩn phiên bản, jail fail2ban
settings=$(docker exec kallo-asterisk asterisk -rx "pjsip show settings" 2>/dev/null || true)
if grep -Eq 'unidentified_request_count +: +5' <<<"$settings" && grep -Eq 'user_agent +: +Kallo PBX' <<<"$settings"; then
  row "SEC-2a" PASS "PJSIP global: unidentified_request_count=5, user_agent ẩn phiên bản Asterisk"
else
  row "SEC-2a" FAIL "PJSIP chưa nạp [global] chống dò quét (pjsip.conf)"
fi
if docker exec kallo-asterisk test -f /var/log/asterisk/security 2>/dev/null; then
  row "SEC-2b" PASS "Asterisk ghi log bảo mật /var/log/asterisk/security (logger.conf)"
else
  row "SEC-2b" FAIL "thiếu log bảo mật /var/log/asterisk/security"
fi
if grep -q '^logpath = /var/log/asterisk/security' infra/fail2ban/jail.d/asterisk.local \
  && grep -q 'chain=DOCKER-USER' infra/fail2ban/jail.d/asterisk.local; then
  row "SEC-2c" PASS "jail fail2ban [asterisk] đọc log bảo mật, chặn qua chain DOCKER-USER"
else
  row "SEC-2c" FAIL "thiếu hoặc sai infra/fail2ban/jail.d/asterisk.local"
fi
if grep -q '^\[recidive\]' infra/fail2ban/jail.d/asterisk.local && bash -n scripts/firewall-setup.sh \
  && bash scripts/firewall-setup.sh --dry-run | grep -q 'DOCKER-USER -i .* -j DROP'; then
  row "SEC-2d" PASS "jail recidive + tường lửa chỉ mở 443/3478/relay, DOCKER-USER DROP phần còn lại"
else
  row "SEC-2d" FAIL "thiếu jail recidive hoặc scripts/firewall-setup.sh lỗi"
fi

# 6. Không còn mật khẩu dev cố định: .env đủ mạnh, mã nguồn/compose không có fallback
if bash scripts/gen-secrets.sh --check >/dev/null; then
  row "SEC-3a" PASS "mọi bí mật trong .env đủ dài, không còn giá trị mẫu"
else
  row "SEC-3a" FAIL "còn bí mật yếu: $(bash scripts/gen-secrets.sh --check | grep YẾU | awk '{print $2}' | xargs) (chạy make secrets)"
fi
fallback=$(git grep -nE '"admin123"\)|dev-only-jwt|(SECRET|PASSWORD):-[^}]' -- backend/cmd backend/internal/config docker-compose.yml scripts/*.mjs 2>/dev/null | grep -v _test.go || true)
if [ -z "$fallback" ] && grep -q 'cfg.Validate()' backend/cmd/api/main.go; then
  row "SEC-3b" PASS "không còn mật khẩu mặc định; backend tự dừng nếu bí mật yếu (config.Validate)"
else
  row "SEC-3b" FAIL "còn mật khẩu mặc định: ${fallback:-thiếu cfg.Validate trong main.go}"
fi
if docker compose logs backend 2>/dev/null | grep -q 'cấu hình bí mật không an toàn'; then
  row "SEC-3c" FAIL "backend đang từ chối khởi động vì bí mật yếu (xem docker compose logs backend)"
elif docker exec kallo-redis redis-cli ping 2>&1 | grep -q NOAUTH; then
  row "SEC-3c" PASS "Redis bắt buộc AUTH (redis-cli không mật khẩu bị NOAUTH)"
else
  row "SEC-3c" FAIL "Redis chưa bật requirepass hoặc container chưa chạy"
fi

echo
if [ "$FAILS" -eq 0 ]; then
  echo "KẾT QUẢ BẢO MẬT: TẤT CẢ PASS"
  exit 0
fi
echo "KẾT QUẢ BẢO MẬT: $FAILS mục FAIL"
exit 1
