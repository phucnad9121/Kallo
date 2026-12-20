#!/bin/sh
# Chỉ dùng public IPv4 tĩnh và NAT giữ nguyên cổng RTP; không bật STUN ngoài ở local.
set -eu
umask 0022
out=${ASTERISK_CONFIG_DIR:-/etc/asterisk}
ipv4() {
  printf '%s\n' "$1" | awk -F. 'NF!=4{exit 1} {for(i=1;i<=4;i++) if($i !~ /^[0-9]+$/ || $i>255) exit 1} END{if(NR!=1)exit 1}'
}
public=${ASTERISK_PUBLIC_IP:-}
local_ip=${ASTERISK_ICE_LOCAL_IP:-}
if [ -z "$public" ]; then
  printf '; Local: không ánh xạ NAT.\n' > "$out/rtp_network.conf"
  printf '; Local: không ánh xạ NAT.\n' > "$out/pjsip_network.conf"
  exit 0
fi
ipv4 "$public" || { echo 'ASTERISK_PUBLIC_IP phải là IPv4 tĩnh' >&2; exit 1; }
case "$public" in 127.*|0.*|10.*|192.168.*|169.254.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*) echo 'ASTERISK_PUBLIC_IP cần IP public' >&2; exit 1;; esac
first=${public%%.*}
[ "$first" -lt 224 ] || { echo 'ASTERISK_PUBLIC_IP không được là multicast/reserved' >&2; exit 1; }
case "$public" in 100.*) second=${public#*.}; second=${second%%.*};
  [ "$second" -lt 64 ] || [ "$second" -gt 127 ] || { echo 'ASTERISK_PUBLIC_IP không được là CGNAT' >&2; exit 1; };; esac
if [ -z "$local_ip" ]; then
  # Container một interface: tự lấy IP sau mỗi lần recreate, không ghi cứng subnet Docker.
  set -- $(hostname -i)
  [ "$#" -eq 1 ] || { echo 'Nhiều interface: hãy đặt ASTERISK_ICE_LOCAL_IP' >&2; exit 1; }
  local_ip=$1
fi
ipv4 "$local_ip" || { echo 'ASTERISK_ICE_LOCAL_IP phải là IPv4' >&2; exit 1; }
local_nets=$(printf '%s' "${ASTERISK_LOCAL_NETS:-10.0.0.0/8,172.16.0.0/12,192.168.0.0/16}" | tr ',' ' ')
for subnet in $local_nets; do
  ipv4 "${subnet%/*}" && printf '%s\n' "${subnet#*/}" | awk 'NR!=1 || $0 !~ /^[0-9]+$/ || $0>32 {exit 1}' || { echo 'ASTERISK_LOCAL_NETS cần danh sách IPv4/CIDR' >&2; exit 1; }
done
printf '[ice_host_candidates]\n%s => %s,include_local_address\n' "$local_ip" "$public" > "$out/rtp_network.conf"
# SIP/UDP trunk dùng external address; WebRTC lấy candidate từ rtp_network.conf.
printf '[transport-udp](+)\nexternal_media_address=%s\nexternal_signaling_address=%s\n' "$public" "$public" > "$out/pjsip_network.conf"
for subnet in $local_nets; do printf 'local_net=%s\n' "$subnet" >> "$out/pjsip_network.conf"; done
