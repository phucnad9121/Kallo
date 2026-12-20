#!/usr/bin/env bash
# Tường lửa cho máy chủ Linux chạy Kallo (make firewall, cần sudo).
# Chỉ mở đúng cổng cần cho người dùng ngoài; AMI 5038, Postgres 5432, Redis 6380,
# Asterisk HTTP 8088 và API 8081 vẫn chỉ ở 127.0.0.1 (docker-compose.yml).
#   sudo scripts/firewall-setup.sh            áp dụng
#   scripts/firewall-setup.sh --dry-run       in lệnh, không chạy
# Lưu ý: cổng Docker publish đi qua chain DOCKER-USER, không qua ufw; vì vậy script
# còn thêm luật DOCKER-USER chặn mọi cổng publish ngoài danh sách dưới đây.
# Chạy TRƯỚC khi bật fail2ban (script xóa sạch DOCKER-USER rồi dựng lại).
set -eu

# Cổng mở ra internet: SSH, HTTPS (reverse proxy wss/https), SIP trunk, TURN, dải relay TURN.
TCP_PORTS="22 443 3478"
UDP_PORTS="3478 49160:49200"
# Chỉ mở 5060/udp khi đã đấu SIP Trunk; giới hạn theo IP nhà mạng (VIETTEL_TRUNK_MATCH).
TRUNK_IPS=$(sed -n 's/^VIETTEL_TRUNK_MATCH=//p' "$(dirname "$0")/../.env" 2>/dev/null | tr -d '\r' | tr ',' ' ')

run() { if [ "${1:-}" = "--dry-run" ]; then shift; echo "+ $*"; else shift; "$@"; fi; }
MODE=${1:-apply}
R() { run "$MODE" "$@"; }

command -v ufw >/dev/null || [ "$MODE" = --dry-run ] || { echo "Cần cài ufw (apt install ufw)"; exit 2; }

R ufw default deny incoming
R ufw default allow outgoing
for p in $TCP_PORTS; do R ufw allow "$p/tcp"; done
for p in $UDP_PORTS; do R ufw allow "$p/udp"; done
# ufw limit: chặn IP mở quá 6 kết nối SSH trong 30 giây.
R ufw limit 22/tcp
for ip in $TRUNK_IPS; do R ufw allow from "$ip" to any port 5060 proto udp; done

# DOCKER-USER: chỉ cho phép cổng publish nằm trong danh sách, phần còn lại từ ngoài bị DROP.
EXT=$(ip route show default 2>/dev/null | awk '{print $5; exit}')
EXT=${EXT:-eth0}
R iptables -F DOCKER-USER
R iptables -A DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN
R iptables -A DOCKER-USER ! -i "$EXT" -j RETURN
R iptables -A DOCKER-USER -i "$EXT" -p tcp -m multiport --dports 443,3478 -j RETURN
R iptables -A DOCKER-USER -i "$EXT" -p udp -m multiport --dports 3478,49160:49200 -j RETURN
for ip in $TRUNK_IPS; do R iptables -A DOCKER-USER -i "$EXT" -s "$ip" -p udp --dport 5060 -j RETURN; done
R iptables -A DOCKER-USER -i "$EXT" -j DROP
R ufw --force enable
echo "Tường lửa đã áp dụng. Kèm fail2ban: docker compose --profile security up -d fail2ban"
