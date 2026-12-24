#!/usr/bin/env sh
# Phát hành SDK để cài từ GitHub: build, đóng gói rồi commit thư mục .pack lên nhánh sdk-dist
# và gắn tag sdk-v<version>. CRM cài bằng: npm install "github:phucnad9121/Kallo#sdk-v<version>"
# Dùng: packages/sdk/scripts/release-sdk.sh [--push]   (không có --push thì chỉ tạo commit/tag ở máy)
set -eu
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
TAG="sdk-v$VERSION"
REPO_ROOT=$(git rev-parse --show-toplevel)
SRC_SHA=$(git rev-parse --short HEAD)

if git -C "$REPO_ROOT" rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  echo "Tag $TAG đã có: tăng version trong packages/sdk/package.json trước khi phát hành." >&2
  exit 1
fi

npm run typecheck
npm run build
npm test
npm run pack

WORK=$(mktemp -d)
trap 'git -C "$REPO_ROOT" worktree remove --force "$WORK" >/dev/null 2>&1 || true' EXIT
if git -C "$REPO_ROOT" rev-parse -q --verify refs/heads/sdk-dist >/dev/null || \
   git -C "$REPO_ROOT" fetch -q origin sdk-dist:sdk-dist 2>/dev/null; then
  git -C "$REPO_ROOT" worktree add -q "$WORK" sdk-dist
else
  # Lần đầu: nhánh mồ côi chỉ chứa bản build, không kéo theo lịch sử mã nguồn.
  git -C "$REPO_ROOT" worktree add -q --detach "$WORK"
  git -C "$WORK" checkout -q --orphan sdk-dist
fi
git -C "$WORK" rm -rqf --ignore-unmatch . >/dev/null
git -C "$WORK" clean -fdxq
cp -R .pack/. "$WORK"/
git -C "$WORK" add -A
git -C "$WORK" commit -q -m "chore(sdk): phát hành @kallo/voice-sdk $VERSION từ $SRC_SHA"
git -C "$WORK" tag "$TAG"
echo "Đã tạo tag $TAG trên nhánh sdk-dist."

if [ "${1:-}" = "--push" ]; then
  git -C "$REPO_ROOT" push origin sdk-dist "$TAG"
  echo "Đã đẩy. Cài trong CRM: npm install \"github:phucnad9121/Kallo#$TAG\""
else
  echo "Chưa đẩy lên GitHub. Kiểm tra rồi chạy: git push origin sdk-dist $TAG"
fi
