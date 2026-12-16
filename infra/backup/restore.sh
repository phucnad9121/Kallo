#!/bin/sh
# Khôi phục một bản sao lưu: restore.sh <YYYYmmdd-HHMMSS>
# Ghi đè dữ liệu database hiện tại; file ghi âm được giải nén chồng lên (không xóa file mới hơn).
set -eu
NAME="${1:?cần tên bản sao lưu, ví dụ 20261214-020000 (xem thư mục backups/)}"
DIR="/backups/$NAME"
[ -f "$DIR/db.dump" ] || { echo "không thấy $DIR/db.dump"; exit 1; }

# --clean --if-exists: xóa bảng hiện có rồi tạo lại từ bản sao lưu.
# --no-owner: không đổi chủ sở hữu (tên user có thể khác giữa các máy).
# Lỗi pg_restore không dừng script: vẫn khôi phục ghi âm, rồi báo lỗi ở cuối.
rc=0
pg_restore --clean --if-exists --no-owner -d "$PGDATABASE" "$DIR/db.dump" || rc=$?
tar -xzf "$DIR/recordings.tar.gz" -C /recordings
if [ "$rc" -ne 0 ]; then
  echo "[restore] CẢNH BÁO: pg_restore báo lỗi (xem phía trên); ghi âm đã khôi phục xong"
  exit "$rc"
fi
echo "[restore] đã khôi phục $NAME"
