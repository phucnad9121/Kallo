#!/usr/bin/env sh
# Chạy trong Linux/container; không ghi vào cấu hình Asterisk đang hoạt động.
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export ASTERISK_CONFIG_DIR=$work
ASTERISK_PUBLIC_IP= ASTERISK_ICE_LOCAL_IP= sh "$root/infra/asterisk/gen-network.sh"
! grep -q 'ice_host_candidates' "$work/rtp_network.conf"
ASTERISK_PUBLIC_IP=203.0.113.10 ASTERISK_ICE_LOCAL_IP=172.18.0.2 sh "$root/infra/asterisk/gen-network.sh"
grep -q '^172.18.0.2 => 203.0.113.10,include_local_address$' "$work/rtp_network.conf"
grep -q '^external_media_address=203.0.113.10$' "$work/pjsip_network.conf"
grep -q '^local_net=172.16.0.0/12$' "$work/pjsip_network.conf"
for ip in 127.0.0.1 192.168.1.2 100.64.1.2 224.1.2.3 '203.0.113.10;bad' 999.0.0.1; do
  if ASTERISK_PUBLIC_IP="$ip" ASTERISK_ICE_LOCAL_IP=172.18.0.2 sh "$root/infra/asterisk/gen-network.sh" 2>/dev/null; then
    echo 'FAIL: NAT chấp nhận địa chỉ không hợp lệ' >&2; exit 1
  fi
done
echo 'PASS: NAT local/public, từ chối cấu hình sai và không chèn dòng cấu hình.'
