#!/bin/sh
# Local Docker: không quảng bá loopback thành relay address cho container Asterisk.
set -eu
set -- turnserver -c /etc/coturn/turnserver.conf "--user=${TURN_USER:?}:${TURN_PASSWORD:?}" "$@"
case "${TURN_EXTERNAL_IP:-}" in
  ''|127.*|localhost) ;; # Dùng địa chỉ interface thực của Coturn, cùng mạng Docker với Asterisk.
  *) set -- "$@" "--external-ip=$TURN_EXTERNAL_IP" ;;
esac
exec "$@"
