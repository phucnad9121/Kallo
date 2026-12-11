#!/usr/bin/env bash
# Khung kiểm tra theo tầng (make verify): chạy lần lượt các tầng và in bảng PASS/FAIL.
#   scripts/verify.sh                     chạy tất cả các tầng
#   scripts/verify.sh docs                chỉ chạy tầng docs (không cần Docker)
#   scripts/verify.sh infra telephony     chạy các tầng chỉ định
#   scripts/verify.sh --list              liệt kê các tầng hỗ trợ
# Thoát mã 0 nếu không có tầng nào FAIL (SKIP không tính là FAIL).
set -u
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 2

ALL_LAYERS=(docs infra telephony backend frontend)

if [ "${1:-}" = "--list" ]; then
  echo "Các tầng hỗ trợ: ${ALL_LAYERS[*]}"
  exit 0
fi

LAYERS=()
if [ $# -eq 0 ]; then
  LAYERS=("${ALL_LAYERS[@]}")
else
  for arg in "$@"; do
    valid=0
    for l in "${ALL_LAYERS[@]}"; do
      [ "$arg" = "$l" ] && valid=1
    done
    if [ "$valid" -eq 0 ]; then
      echo "Tầng không hợp lệ: '$arg' (hỗ trợ: ${ALL_LAYERS[*]})" >&2
      exit 2
    fi
    LAYERS+=("$arg")
  done
fi

RESULTS_LAYER=()
RESULTS_STATUS=()
RESULTS_NOTE=()
FAILS=0

record() {
  RESULTS_LAYER+=("$1")
  RESULTS_STATUS+=("$2")
  RESULTS_NOTE+=("$3")
  [ "$2" = FAIL ] && FAILS=$((FAILS + 1))
}

run_layer() {
  local layer=$1
  echo
  echo "==================== [TẦNG: $layer] ===================="
  case "$layer" in
    docs)
      if "${BASH:-bash}" scripts/docs-lint.sh; then
        record "$layer" PASS "ngân sách dòng tài liệu đạt chuẩn"
      else
        record "$layer" FAIL "docs-lint.sh có mục vượt ngân sách"
      fi
      ;;
    infra)
      if "${BASH:-bash}" scripts/verify-infra.sh; then
        record "$layer" PASS "4 dịch vụ, cổng 127.0.0.1, volume (verify-infra.sh)"
      else
        record "$layer" FAIL "verify-infra.sh có tiêu chí FAIL"
      fi
      ;;
    telephony)
      if "${BASH:-bash}" scripts/verify-telephony.sh; then
        record "$layer" PASS "PJSIP, WebSocket, máy nhánh, dialplan (verify-telephony.sh)"
      else
        record "$layer" FAIL "verify-telephony.sh có tiêu chí FAIL"
      fi
      ;;
    backend)
      if [ ! -f backend/go.mod ]; then
        echo "(Bỏ qua: chưa khởi tạo backend/go.mod)"
        record "$layer" SKIP "chưa khởi tạo (chưa có backend/go.mod)"
      elif (cd backend && go test ./...); then
        record "$layer" PASS "go test ./..."
      else
        record "$layer" FAIL "go test ./... thất bại"
      fi
      ;;
    frontend)
      if [ ! -f packages/sdk/package.json ] && [ ! -f packages/dashboard/package.json ]; then
        echo "(Bỏ qua: chưa khởi tạo packages/sdk và packages/dashboard)"
        record "$layer" SKIP "chưa khởi tạo (chưa có packages/*/package.json)"
      else
        local ok=0
        for pkg in packages/sdk packages/dashboard; do
          if [ -f "$pkg/package.json" ]; then
            (cd "$pkg" && npm test --if-present) || ok=1
          fi
        done
        if [ "$ok" -eq 0 ]; then
          record "$layer" PASS "packages test đạt"
        else
          record "$layer" FAIL "packages test thất bại"
        fi
      fi
      ;;
  esac
}

for l in "${LAYERS[@]}"; do
  run_layer "$l"
done

echo
echo "==================== TỔNG KẾT VERIFY ===================="
echo "Tầng       | KQ   | Ghi chú"
echo "-----------+------+---------------------------------------------------------"
for i in "${!RESULTS_LAYER[@]}"; do
  printf '%-10s | %-4s | %s\n' "${RESULTS_LAYER[$i]}" "${RESULTS_STATUS[$i]}" "${RESULTS_NOTE[$i]}"
done

echo
if [ "$FAILS" -eq 0 ]; then
  echo "KẾT QUẢ VERIFY: TẤT CẢ PASS"
  exit 0
fi
echo "KẾT QUẢ VERIFY: $FAILS tầng FAIL"
exit 1
