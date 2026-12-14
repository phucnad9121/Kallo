#!/bin/sh
# Chạy backup.sh mỗi ngày lúc BACKUP_HOUR giờ (giờ theo TZ). Lỗi một lần không dừng lịch.
set -u
HOUR="${BACKUP_HOUR:-2}"
while true; do
  now=$(date +%H:%M:%S)
  h=${now%%:*}; rest=${now#*:}; m=${rest%%:*}; s=${rest#*:}
  # Bỏ số 0 đứng đầu ("08") để shell không hiểu nhầm thành hệ bát phân.
  h=${h#0}; m=${m#0}; s=${s#0}
  wait=$(( ((HOUR - ${h:-0} + 24) % 24) * 3600 - ${m:-0} * 60 - ${s:-0} ))
  [ "$wait" -le 0 ] && wait=$((wait + 86400))
  echo "[backup] lần sao lưu tiếp theo sau $((wait / 60)) phút"
  sleep "$wait"
  sh /opt/backup/backup.sh || echo "[backup] LỖI: sao lưu thất bại, thử lại vào ngày mai"
done
