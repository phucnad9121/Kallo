#!/usr/bin/env bash
# Triển khai lặp lại trên máy chủ production (Linux, đã clone repo và có .env):
#   scripts/deploy.sh            kéo code mới, sao lưu, build, khởi động profile prod, kiểm tra /ready
#   scripts/deploy.sh --no-pull  dùng code đang có (deploy lại cùng phiên bản)
# Dừng ngay ở bước lỗi; in commit trước đó để quay lại bằng: git checkout <commit> && scripts/deploy.sh --no-pull
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."

PULL=1
[ "${1:-}" = "--no-pull" ] && PULL=0
step() { printf '\n==> %s\n' "$1"; }

[ -f .env ] || { echo "Thiếu .env: chạy make secrets và điền tên miền/TURN trước." >&2; exit 2; }
PREV=$(git rev-parse --short HEAD)

if [ "$PULL" = 1 ]; then
  step "Kéo code mới (fast-forward)"
  git pull --ff-only
fi
NEW=$(git rev-parse --short HEAD)
echo "Phiên bản: $PREV -> $NEW"

step "Kiểm tra cấu hình compose"
docker compose --profile prod config -q

step "Sao lưu PostgreSQL + ghi âm trước khi cập nhật"
if docker compose ps --status running postgres | grep -q postgres; then
  docker compose run --rm backup sh /opt/backup/backup.sh
else
  echo "postgres chưa chạy (lần deploy đầu), bỏ qua sao lưu."
fi

step "Build và khởi động profile prod"
bash scripts/gen-dev-extensions.sh
docker compose --profile prod up -d --build --remove-orphans --wait --wait-timeout 180

step "Kiểm tra sẵn sàng /ready"
for i in $(seq 1 20); do
  if OUT=$(docker compose exec -T backend wget -qO- http://127.0.0.1:8080/ready 2>/dev/null); then
    echo "$OUT"
    echo "DEPLOY THÀNH CÔNG ($NEW)."
    exit 0
  fi
  sleep 3
done
docker compose exec -T backend wget -qO- http://127.0.0.1:8080/ready || true
echo "DEPLOY LỖI: backend chưa ready. Xem: make alerts / docker compose logs backend" >&2
echo "Quay lại bản cũ: git checkout $PREV && scripts/deploy.sh --no-pull" >&2
exit 1
