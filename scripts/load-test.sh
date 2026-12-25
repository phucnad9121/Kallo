#!/usr/bin/env bash
# Kiểm thử tải 1 node Asterisk bằng SIPp: tăng dần số cuộc đồng thời, đo tỉ lệ thành công,
# CPU/RAM của Asterisk + backend và số kênh đỉnh. Dọn endpoint tạm khi thoát (kể cả Ctrl+C).
#   scripts/load-test.sh                     mặc định STEPS="10 25 40 50 60" DURATION=30 EXTEN=1001
#   STEPS="20 40" DURATION=60 EXTEN=1000 scripts/load-test.sh
# EXTEN: 1000 chỉ phát âm thanh, 1001 kèm ghi âm MixMonitor 2 chiều (sát thực tế hơn).
# Thoát 0 khi mọi bậc đạt >= 99% cuộc thành công, 1 nếu có bậc vượt ngưỡng.
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."

STEPS=${STEPS:-"10 25 40 50 60"}
DURATION=${DURATION:-30}  # giây giữ máy mỗi cuộc
RATE=${RATE:-10}          # cuộc gọi mới mỗi giây khi dồn tải
EXTEN=${EXTEN:-1001}
AST=kallo-asterisk
IMG=kallo-sipp
HERE=$(pwd -W 2>/dev/null || pwd)
OUT=$(mktemp -d)
OUT_W=$(cd "$OUT" && (pwd -W 2>/dev/null || pwd))
ax() { docker exec "$AST" asterisk -rx "$1"; }

cleanup() {
  docker exec "$AST" sh -c 'rm -f /etc/asterisk/pjsip_loadtest.conf; rm -rf /tmp/loadtest' || true
  ax "pjsip reload" >/dev/null 2>&1 || true
  rm -rf "$OUT"
}
trap cleanup EXIT

docker build -q -t "$IMG" scripts/loadtest >/dev/null
PW=$(head -c 18 /dev/urandom | od -An -tx1 | tr -d ' \n')
docker exec -i "$AST" sh -c 'umask 077; cat > /etc/asterisk/pjsip_loadtest.conf; chown asterisk /etc/asterisk/pjsip_loadtest.conf; mkdir -p /tmp/loadtest; chown asterisk /tmp/loadtest' <<CONF
[loadtest]
type=endpoint
context=loadtest
disallow=all
allow=ulaw
auth=loadtest-auth
aors=loadtest
direct_media=no
rtp_symmetric=yes

[loadtest-auth]
type=auth
auth_type=userpass
username=loadtest
password=$PW

[loadtest]
type=aor
max_contacts=1
CONF
ax "pjsip reload" >/dev/null
ax "pjsip show endpoint loadtest" | grep -q "Endpoint:  loadtest" || { echo "Không nạp được endpoint loadtest" >&2; exit 2; }

CPUS=$(docker exec "$AST" nproc)
echo "Asterisk: $CPUS vCPU | EXTEN=$EXTEN | giữ máy ${DURATION}s | nhịp ${RATE} cuộc/s"
printf '%-6s | %-8s | %-6s | %-9s | %-11s | %-11s | %-9s | %s\n' "Bậc" "Thành công" "Lỗi" "Kênh đỉnh" "CPU Ast đỉnh" "RAM Ast đỉnh" "CPU BE đỉnh" "Kết quả"
WORST=0
for N in $STEPS; do
  : > "$OUT/samples"
  ( while :; do
      ch=$(ax "core show channels count" | awk '/active channel/{print $1}')
      st=$(docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' "$AST" kallo-backend | tr '\n' ' ')
      echo "$ch $st" >> "$OUT/samples"; sleep 2
    done ) & SAMPLER=$!
  rm -f "$OUT/stat.csv"
  docker run --rm --network kallo-net -v "$HERE/scripts/loadtest:/scen:ro" -v "$OUT_W:/out" "$IMG" \
    "$AST" -sf /scen/uac-auth.xml -s "$EXTEN" -au loadtest -ap "$PW" \
    -m "$N" -l "$N" -r "$RATE" -d $((DURATION * 1000)) -recv_timeout 15000 -timeout $((DURATION + 90))s \
    -mp 16000 -trace_stat -stf /out/stat.csv -fd 5 -nostdin >/dev/null 2>&1 || true
  sleep 2; kill "$SAMPLER" 2>/dev/null || true; wait "$SAMPLER" 2>/dev/null || true
  read -r OK FAIL < <(awk -F';' 'NR==1{for(i=1;i<=NF;i++){if($i=="SuccessfulCall(C)")a=i;if($i=="FailedCall(C)")b=i}} END{print $a+0, $b+0}' "$OUT/stat.csv" 2>/dev/null || echo "0 0")
  PEAKS=$(awk '{ ch=$1+0; if(ch>c)c=ch; a=$3; sub(/%/,"",a); if(a+0>ca)ca=a+0; m=$4; if(m+0>mm+0)mm=m; b=$7; sub(/%/,"",b); if(b+0>cb)cb=b+0 }
    END { printf "%d %.0f%% %s %.0f%%", c, ca, mm, cb }' "$OUT/samples")
  read -r PCH PCA PMEM PCB <<<"$PEAKS"
  RES=ĐẠT
  if [ $((OK * 100)) -lt $((N * 99)) ]; then RES=LỖI; WORST=1; fi
  printf '%-6s | %-10s | %-6s | %-9s | %-12s | %-12s | %-11s | %s\n' "$N" "$OK/$N" "$FAIL" "$PCH" "$PCA" "$PMEM" "$PCB" "$RES"
  docker exec "$AST" sh -c 'rm -f /tmp/loadtest/*'
  sleep 3
done
exit $WORST
