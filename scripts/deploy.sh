#!/usr/bin/env bash
# Triển khai lặp lại trên VPS: kéo code, sao lưu, build lại, đợi /ready, in trạng thái.
# Dùng: make deploy            (nhánh hiện tại)
#       BRANCH=main make deploy
#       SKIP_BACKUP=1 make deploy
#       SKIP_PULL=1 make deploy   (build lại code đang có, dùng khi quay lại bản cũ)
set -euo pipefail
cd "$(dirname "$0")/.."

BRANCH="${BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
PROFILES="${PROFILES:---profile prod}"
READY_URL="${READY_URL:-http://127.0.0.1:8081/ready}"
WAIT_SECONDS="${WAIT_SECONDS:-120}"

[ -f .env ] || { echo "Thiếu .env (chạy make secrets trước)"; exit 1; }
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Thư mục có thay đổi chưa commit, dừng để tránh ghi đè:"; git status --short; exit 1
fi

before="$(git rev-parse --short HEAD)"
if [ -z "${SKIP_PULL:-}" ]; then
  git fetch --quiet origin "$BRANCH"
  git checkout --quiet "$BRANCH"
  git merge --ff-only --quiet "origin/$BRANCH"
fi
after="$(git rev-parse --short HEAD)"
echo "Code: $before -> $after ($BRANCH)"

if [ -z "${SKIP_BACKUP:-}" ] && docker compose ps --status running --services | grep -qx postgres; then
  echo "Sao lưu trước khi triển khai..."
  docker compose run --rm backup sh /opt/backup/backup.sh
fi

# shellcheck disable=SC2086
docker compose $PROFILES up -d --build --remove-orphans

echo "Đợi backend sẵn sàng tại $READY_URL (tối đa ${WAIT_SECONDS}s)..."
deadline=$((SECONDS + WAIT_SECONDS))
until body="$(curl -fsS --max-time 3 "$READY_URL" 2>/dev/null)"; do
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "TRIỂN KHAI CHƯA ĐẠT: backend chưa ready."
    curl -sS --max-time 3 "$READY_URL" || true; echo
    docker compose ps
    docker compose logs --tail 50 backend
    echo "Quay lại bản trước: git reset --hard $before && SKIP_PULL=1 SKIP_BACKUP=1 make deploy"
    exit 1
  fi
  sleep 3
done
echo "$body"
docker image prune -f >/dev/null
docker compose ps
echo "TRIỂN KHAI ĐẠT: $after"
