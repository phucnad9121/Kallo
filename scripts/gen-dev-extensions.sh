#!/usr/bin/env bash
# Sinh các máy nhánh WebRTC dùng khi phát triển, mỗi số một mật khẩu ngẫu nhiên.
#   scripts/gen-dev-extensions.sh                      sinh 101 và 102 (đã có file thì bỏ qua)
#   scripts/gen-dev-extensions.sh --force 101 102 103  sinh lại TẤT CẢ, mật khẩu cũ mất hiệu lực
#   scripts/gen-dev-extensions.sh --show               in "số  mật khẩu" (dùng cho make creds)
# Sau khi sinh lại, chạy "make reload" để Asterisk nạp.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=infra/asterisk/conf/pjsip_dev_extensions.conf

force=0 show=0 exts=()
for a in "$@"; do
  case "$a" in
    --force) force=1 ;;
    --show)  show=1 ;;
    *) [[ "$a" =~ ^1[0-9][0-9]$ ]] || { echo "Số máy nhánh không hợp lệ: $a (dialplan chỉ nhận 100-199)" >&2; exit 2; }
       exts+=("$a") ;;
  esac
done
[ ${#exts[@]} -gt 0 ] || exts=(101 102)

if [ $show = 1 ]; then
  [ -f "$OUT" ] || { echo "Chưa có máy nhánh nào, hãy chạy: make ext-gen" >&2; exit 1; }
  # Bỏ qua khối dự phòng [tok-...]: mật khẩu của nó không dùng để đăng nhập.
  awk -F= '{ sub(/\r$/, "") } /^\[/ { skip = ($0 ~ /^\[tok-/) } !skip && $1=="username" { u=$2 } !skip && $1=="password" { print u "  " $2 }' "$OUT"
  exit 0
fi

# Nếu từng bật Docker khi chưa có file, Docker đã tạo một thư mục rỗng trùng tên: dọn đi.
# rmdir chỉ xóa được thư mục rỗng nên không thể xóa nhầm dữ liệu.
[ ! -d "$OUT" ] || rmdir "$OUT"

random_password() {
  if command -v openssl >/dev/null; then openssl rand -hex 10
  else od -An -N10 -tx1 /dev/urandom | tr -d ' \n'; fi
}

# Tenant và domain SIP của máy nhánh dev (khớp backend/internal/tenancy): endpoint "<số>@<domain>".
TENANT=default
SUFFIX=$(sed -n 's/^SIP_DOMAIN_SUFFIX=//p' .env 2>/dev/null | tr -d '\r')
DOMAIN="$TENANT.${SUFFIX:-kallo.local}"

# Một máy nhánh: endpoint/aor "<số>@<domain>", auth cố định "<tenant>-<số>" và auth dự phòng cho
# voice-token "tok-<tenant>-<số>". Asterisk tìm token trong AstDB trước (backend cấp, xem
# sorcery.conf); không có thì dùng khối dự phòng, mật khẩu ngẫu nhiên không ai biết, nên đăng nhập
# bằng token cũ/đã thu hồi luôn thất bại mà mật khẩu cố định vẫn dùng được.
ext_block() { # $1 = số, $2 = mật khẩu cố định
  cat <<CONF

[$1@$DOMAIN](webrtc-endpoint-template)
type=endpoint
aors=$1@$DOMAIN
auth=$TENANT-$1,tok-$TENANT-$1
callerid="Ext $1" <$1>
set_var=TENANT=$TENANT

[$1@$DOMAIN]
type=aor
max_contacts=5
remove_existing=yes

[$TENANT-$1]
type=auth
auth_type=digest
username=$1
password=$2

[tok-$TENANT-$1]
type=auth
auth_type=digest
username=$1
password=$(random_password)$(random_password)
CONF
}

declare -A keep=()
if [ -e "$OUT" ] && [ $force = 0 ]; then
  if grep -q "^\[[0-9]*@$DOMAIN\](webrtc-endpoint-template)" "$OUT"; then
    echo "$OUT: đã có, bỏ qua (dùng --force để sinh lại)"
    exit 0
  fi
  # File định dạng cũ ([101] không có domain): chuyển sang "<số>@<domain>", giữ nguyên mật khẩu.
  while read -r u pw; do keep[$u]=$pw; done < <(awk -F= '{ sub(/\r$/, "") } /^\[/ { skip = ($0 ~ /^\[tok-/) } !skip && $1=="username" { u=$2 } !skip && $1=="password" { print u " " $2 }' "$OUT")
  exts=("${!keep[@]}")
  echo "$OUT: chuyển sang endpoint theo tenant ($DOMAIN), giữ mật khẩu cho: ${exts[*]}"
fi

umask 077 # file tạo ra chỉ chủ sở hữu đọc được
{
  echo "; FILE TỰ SINH bởi scripts/gen-dev-extensions.sh. KHÔNG sửa tay, KHÔNG commit (có mật khẩu)."
  echo "; Giải thích từng tham số: xem pjsip_dev_extensions.conf.example"
  for e in $(printf '%s\n' "${exts[@]}" | sort); do
    pw=${keep[$e]:-$(random_password)}
    [ ${#pw} -ge 16 ] || { echo "Không sinh được mật khẩu ngẫu nhiên" >&2; exit 1; }
    ext_block "$e" "$pw"
  done
} > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
chmod 600 "$OUT"
echo "Đã sinh $OUT cho: ${exts[*]}. Xem mật khẩu: make creds"
