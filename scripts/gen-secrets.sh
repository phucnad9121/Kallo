#!/usr/bin/env bash
# Sinh bí mật cho .env (make secrets): tạo .env từ .env.example nếu chưa có, rồi thay
# mọi bí mật trống / quá ngắn / còn giá trị mẫu bằng chuỗi hex ngẫu nhiên.
# Bí mật đã mạnh thì GIỮ NGUYÊN (không xoay vòng ngoài ý muốn).
#   scripts/gen-secrets.sh          sinh bí mật còn thiếu
#   scripts/gen-secrets.sh --check  chỉ kiểm tra, thoát 1 nếu còn bí mật yếu
set -u
cd "$(dirname "$0")/.." || exit 2

ENV=.env
# Tên biến và độ dài tối thiểu, khớp backend/internal/config (Validate).
SECRETS="POSTGRES_PASSWORD:16 AMI_SECRET:16 TURN_PASSWORD:16 JWT_SECRET:32 REDIS_PASSWORD:16 ADMIN_PASSWORD:12 LIVEKIT_API_SECRET:32"
WEAK='doi_|change|dev-only|admin123|password|secret|123456'

[ -f "$ENV" ] || { [ "${1:-}" = --check ] && { echo "Thiếu $ENV"; exit 1; }; cp .env.example "$ENV"; echo "Đã tạo $ENV từ .env.example"; }

rand_hex() { od -An -tx1 -N"$1" /dev/urandom | tr -d ' \n'; }
get() { sed -n "s/^$1=//p" "$ENV" | tail -1 | tr -d '\r'; }
weak() { local v=$1 min=$2; [ ${#v} -lt "$min" ] || printf '%s' "$v" | grep -Eqi "$WEAK"; }

bad=0
for item in $SECRETS; do
  key=${item%%:*}; min=${item##*:}
  val=$(get "$key")
  weak "$val" "$min" || continue
  if [ "${1:-}" = --check ]; then
    echo "YẾU  $key (trống, ngắn hơn $min ký tự hoặc còn giá trị mẫu)"; bad=1; continue
  fi
  new=$(rand_hex 24)
  if grep -q "^$key=" "$ENV"; then
    sed -i "s|^$key=.*|$key=$new|" "$ENV"
  else
    printf '%s=%s\n' "$key" "$new" >>"$ENV"
  fi
  echo "Đã sinh $key"
  case $key in
    POSTGRES_PASSWORD) echo "  Lưu ý: database đã khởi tạo vẫn giữ mật khẩu cũ; đổi bằng" \
      "ALTER USER trong psql, hoặc xóa volume postgres_data nếu là máy dev mới." ;;
    ADMIN_PASSWORD) echo "  Mật khẩu đăng nhập Dashboard nằm trong .env (ADMIN_PASSWORD)." ;;
  esac
done

if [ "${1:-}" = --check ]; then
  [ "$bad" -eq 0 ] && echo "Mọi bí mật trong $ENV đều đạt yêu cầu."
  exit "$bad"
fi
echo "Xong. Chạy make up (hoặc docker compose up -d) để nạp bí mật mới."
