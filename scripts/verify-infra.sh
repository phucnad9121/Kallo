#!/usr/bin/env bash
# Kiểm tra tầng hạ tầng (infra): Asterisk, Coturn, Postgres, Redis, cổng, volume.
#   scripts/verify-infra.sh            kiểm tra hệ thống đang chạy (A1-A10, A12)
#   scripts/verify-infra.sh --restart  thêm A11: ghi dữ liệu mẫu, down/up, rồi kiểm tra lại
# Thoát mã 0 nếu tất cả PASS (chính là A13), khác 0 nếu có FAIL.
set -u
# Git Bash trên Windows hay tự đổi /var/... thành C:\...; dòng này tắt việc đó.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 2

FAILS=0
REC=/var/spool/asterisk/recordings

row() { # row <mã> <PASS|FAIL> <bằng chứng>
  printf '%-4s | %-4s | %s\n' "$1" "$2" "$3"
  [ "$2" = PASS ] || FAILS=$((FAILS + 1))
}
check() { # check <mã> <bằng chứng> <mã thoát của điều kiện>
  # Nếu bằng chứng có $(...) thì phải lưu rc=$? TRƯỚC, vì $(...) ghi đè $?.
  if [ "$3" -eq 0 ]; then row "$1" PASS "$2"; else row "$1" FAIL "$2"; fi
}
dc()  { docker compose "$@" </dev/null 2>&1 | tr -d '\r'; return "${PIPESTATUS[0]}"; }
ast() { dc exec -T asterisk asterisk -rx "$1"; }
psql_() { dc exec -T postgres sh -c "psql -qtA -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -c \"$1\""; }
env_val() { sed -n "s/^$1=//p" .env 2>/dev/null | tr -d '\r'; }
# Thay cho "nc -z" (Git Bash không có nc): mở thử kết nối TCP bằng bash.
port_open() { timeout 5 bash -c "exec 3<>/dev/tcp/127.0.0.1/$1" 2>/dev/null; }
state() { docker inspect "kallo-$1" --format '{{.State.Status}}/{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' 2>/dev/null; }

wait_healthy() { # đợi tối đa 120 giây
  local end=$((SECONDS + 120)) s ok
  while [ $SECONDS -lt $end ]; do
    ok=1
    for s in asterisk coturn postgres redis; do
      [ "$(state $s)" = running/healthy ] || ok=0
    done
    [ $ok = 1 ] && return 0
    sleep 2
  done
  return 1
}

A11_RESULT=""
if [ "${1:-}" = --restart ]; then
  mark="smoke-$(date +%s)-$$"
  echo "Ghi dữ liệu mẫu, rồi docker compose down / up -d ..."
  wait_healthy
  psql_ "CREATE TABLE IF NOT EXISTS _smoke_marker(v text); INSERT INTO _smoke_marker VALUES ('$mark')" >/dev/null
  dc exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli "$@"' _ set _smoke_marker "$mark" >/dev/null
  dc exec -T asterisk runuser -u asterisk -- sh -c "echo $mark > $REC/.smoke-marker" >/dev/null
  docker compose down </dev/null && docker compose up -d </dev/null || A11_RESULT="down/up lỗi; "
  wait_healthy
  p=$(psql_ "SELECT v FROM _smoke_marker WHERE v='$mark'")
  r=$(dc exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli "$@"' _ get _smoke_marker)
  f=$(dc exec -T asterisk cat $REC/.smoke-marker)
  for pair in "postgres_data:$p" "redisdata:$r" "recordings:$f"; do
    [ "${pair#*:}" = "$mark" ] || A11_RESULT+="mất dữ liệu ${pair%%:*}; "
  done
  # Dọn dữ liệu mẫu
  psql_ "DROP TABLE IF EXISTS _smoke_marker" >/dev/null
  dc exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli "$@"' _ del _smoke_marker >/dev/null
  dc exec -T asterisk rm -f $REC/.smoke-marker >/dev/null
else
  wait_healthy
fi

echo
echo "Mã   | KQ   | Bằng chứng"
echo "-----+------+-------------------------------------------------------------"

# A1: cú pháp compose
out=$(dc config -q); rc=$?
check A1 "docker compose config -q: mã thoát $rc ${out:0:80}" $rc

# A2: 4 service chạy và healthy
ev=""; ok=0
for s in asterisk coturn postgres redis; do
  st=$(state $s); ev+="$s=${st:-không có} "
  [ "$st" = running/healthy ] || ok=1
done
check A2 "$ev" $ok

# A3: phiên bản
out=$(ast "core show version" | grep -m1 '^Asterisk')
[[ "$out" == "Asterisk 22."* ]]; check A3 "${out%% built*}" $?

# A4: có PJSIP, không có chan_sip
p=$(ast "module show like res_pjsip.so"); c=$(ast "module show like chan_sip")
grep -Eq '^res_pjsip\.so .*Running' <<<"$p" && grep -q '0 modules loaded' <<<"$c"
rc=$?; check A4 "res_pjsip: $(grep -Eo '(Not )?Running' <<<"$p" | head -1); chan_sip: $(grep -o '[0-9]* modules loaded' <<<"$c")" $rc

# A5: HTTP + WebSocket
m=$(ast "module show like res_http_websocket"); h=$(ast "http show status")
grep -Eq '^res_http_websocket\.so .*Running' <<<"$m" && grep -q 'Server Enabled and Bound to 0.0.0.0:8088' <<<"$h"
rc=$?; check A5 "websocket: $(grep -Eo '(Not )?Running' <<<"$m" | head -1); $(grep -m1 Bound <<<"$h")" $rc

# A6: AMI bật và đăng nhập thật được từ máy chủ
s=$(ast "manager show settings")
secret=$(sed -n 's/^AMI_SECRET=//p' .env | tr -d '\r')
login=$(timeout 10 bash -c '
  exec 3<>/dev/tcp/127.0.0.1/5038 || exit 1
  printf "Action: Login\r\nUsername: kallo\r\nSecret: %s\r\n\r\nAction: Logoff\r\n\r\n" "$1" >&3
  cat <&3' _ "$secret" 2>/dev/null | grep -m1 -o 'Authentication accepted')
grep -Eq 'Manager \(AMI\): +Yes' <<<"$s" && grep -Eq '0\.0\.0\.0:5038' <<<"$s" && port_open 5038 && [ -n "$login" ]
check A6 "AMI 0.0.0.0:5038, kết nối từ máy chủ: ${login:-đăng nhập thất bại}" $?

# A7: HTTP phản hồi (mã nào cũng được, 000 = không kết nối được)
code=$(curl -s -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:8088/)
[[ "$code" =~ ^[1-5][0-9][0-9]$ ]]; check A7 "http://127.0.0.1:8088/ trả về $code" $?

# A8: Asterisk ghi được file trong volume recordings và container khác (non-root) đọc được
u=$(dc exec -T asterisk sh -c 'ps -o user= -C asterisk 2>/dev/null | head -1 || true' | tr -d ' ')
[ -n "$u" ] || u=$(dc exec -T asterisk sh -c 'stat -c %U /proc/1' | tr -d ' ')
mark="rec-$$-$(date +%s)"
vol=$(docker inspect kallo-asterisk --format '{{range .Mounts}}{{if eq .Destination "/var/spool/asterisk/recordings"}}{{.Name}}{{end}}{{end}}' 2>/dev/null | tr -d '\r')
w_ok=$(dc exec -T asterisk runuser -u "$u" -- sh -c "printf '%s' '$mark' > $REC/.smoke && echo OK")
r_val=""
if [ "$w_ok" = OK ] && [ -n "$vol" ]; then
  r_val=$(docker run --rm --user 65534:65534 --entrypoint cat -v "${vol}:/recordings:ro" redis:7-alpine /recordings/.smoke 2>/dev/null | tr -d '\r')
fi
dc exec -T asterisk runuser -u "$u" -- rm -f "$REC/.smoke" >/dev/null 2>&1 || true
[ "$u" = asterisk ] && [ "$w_ok" = OK ] && [ -n "$vol" ] && [ "$r_val" = "$mark" ]
rc=$?
if [ $rc -eq 0 ]; then
  check A8 "user=$u ghi/xóa OK; container khác (uid=65534) đọc được từ volume $vol" 0
else
  check A8 "user=$u ghi=$w_ok; volume=${vol:-không thấy}; container khác đọc=${r_val:-thất bại}" 1
fi

# A9: Postgres + Redis
p=$(dc exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'); r=$(dc exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" exec redis-cli "$@"' _ ping)
[[ "$p" == *"accepting connections"* ]] && [ "$r" = PONG ]; check A9 "$p; redis: $r" $?

# A10: Coturn nghe cổng
l=$(dc logs --no-log-prefix coturn | grep -Ei 'listener opened on' | grep -v '127.0.0.1' | grep -m1 ':3478')
[ -n "$l" ] && port_open 3478; check A10 "3478/tcp mở; log: ${l:-không thấy listener}" $?

# A11: chỉ có khi chạy --restart
if [ "${1:-}" = --restart ]; then
  [ -z "$A11_RESULT" ]; check A11 "${A11_RESULT:-down/up xong, dữ liệu postgres_data/redisdata/recordings còn nguyên}" $?
fi

# A12: không lộ bí mật; cổng nhạy cảm chỉ mở ở 127.0.0.1
ok=0; ev=""
git check-ignore -q .env && ev+=".env bị git ignore; " || { ok=1; ev+=".env KHÔNG bị ignore; "; }
[ -z "$(git ls-files .env)" ] || { ok=1; ev+=".env đang bị git theo dõi; "; }
leak=0
for k in POSTGRES_PASSWORD TURN_PASSWORD; do
  v=$(env_val $k)
  if [ -z "$v" ] || grep -qF -- "$v" docker-compose.yml; then leak=1; fi
done
[ $leak = 0 ] && ev+="compose không chứa mật khẩu; " || { ok=1; ev+="mật khẩu trống hoặc lộ trong compose; "; }
bad=""
for sp in asterisk:5038 asterisk:8088 postgres:5432 redis:6379; do
  b=$(docker port "kallo-${sp%:*}" "${sp#*:}/tcp" 2>/dev/null | tr -d '\r')
  # Cổng host có thể khác cổng container (Redis local dùng 6380 -> 6379).
  # Kiểm tra từng binding để không bỏ sót một binding public bổ sung.
  if [ -z "$b" ]; then
    bad+="$sp (chưa publish) "
  else
    while IFS= read -r binding; do
      [[ "$binding" =~ ^127\.0\.0\.1:[0-9]+$ ]] || bad+="$sp ($binding) "
    done <<<"$b"
  fi
done
[ -z "$bad" ] && ev+="4 cổng nhạy cảm chỉ ở 127.0.0.1" || { ok=1; ev+="cổng publish sai: $bad"; }
check A12 "$ev" $ok

echo
[ "${1:-}" = --restart ] || echo "A11 (chịu khởi động lại) không chạy ở chế độ này; dùng: make smoke-restart"
if [ $FAILS -eq 0 ]; then echo "KẾT QUẢ INFRA: TẤT CẢ PASS"; exit 0; fi
echo "KẾT QUẢ INFRA: $FAILS tiêu chí FAIL"; exit 1
