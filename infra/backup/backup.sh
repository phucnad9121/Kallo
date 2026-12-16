#!/bin/sh
# Sao lưu PostgreSQL + file ghi âm vào /backups/<YYYYmmdd-HHMMSS>/, rồi áp chính sách lưu giữ.
# Chạy trong container "backup" (image postgres, cùng phiên bản với database).
set -eu
KEEP="${BACKUP_KEEP:-7}"
DAYS="${RECORDING_RETENTION_DAYS:-0}"

# 1. Retention: xóa file ghi âm cũ hơn DAYS ngày (0 = giữ mãi). Làm trước khi sao lưu
#    để bản sao lưu không chứa file sắp bị xóa.
if [ "$DAYS" -gt 0 ]; then
  n=$(find /recordings -type f -mtime +"$DAYS" | wc -l)
  find /recordings -type f -mtime +"$DAYS" -delete
  echo "[backup] đã xóa $n file ghi âm cũ hơn $DAYS ngày"
fi

# 2. Sao lưu vào thư mục tạm, xong hết mới đổi tên: bản dở dang không bao giờ được coi là hợp lệ.
TS=$(date +%Y%m%d-%H%M%S)
TMP="/backups/.$TS.tmp"
mkdir -p "$TMP"
# -Fc: định dạng nén của pg_dump, khôi phục bằng pg_restore (chọn lọc được từng bảng).
pg_dump -Fc -f "$TMP/db.dump"
tar -czf "$TMP/recordings.tar.gz" -C /recordings .
mv "$TMP" "/backups/$TS"
echo "[backup] xong /backups/$TS ($(du -sh "/backups/$TS" | cut -f1))"

# 3. Chỉ giữ KEEP bản mới nhất.
ls -1 /backups | grep -E '^[0-9]{8}-[0-9]{6}$' | sort -r | tail -n +"$((KEEP + 1))" \
  | while read -r old; do rm -rf "/backups/$old"; echo "[backup] xóa bản cũ $old"; done
