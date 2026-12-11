#!/usr/bin/env bash
# Kiểm tra ngân sách dòng của các file tài liệu, in bảng PASS/FAIL.
# Thoát mã 0 nếu tất cả PASS, mã 1 nếu có mục vượt ngân sách.
set -u
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 2

FAILS=0

# Ngân sách dòng cho từng tài liệu chính và thư mục docs/
MAX_README=150
MAX_CLAUDE=80
MAX_ROADMAP=350
MAX_DOC_FILE=120
MAX_DOCS_COUNT=5

row() { # row <tên> <PASS|FAIL> <chi tiết>
  printf '%-30s | %-4s | %s\n' "$1" "$2" "$3"
  [ "$2" = PASS ] || FAILS=$((FAILS + 1))
}

count_lines() {
  # Đếm dòng (kể cả dòng cuối không có newline)
  awk 'END { print NR }' "$1"
}

check_file_budget() {
  local file=$1 max=$2 n
  if [ ! -f "$file" ]; then
    row "$file" FAIL "không tìm thấy file"
    return
  fi
  n=$(count_lines "$file")
  if [ "$n" -le "$max" ]; then
    row "$file" PASS "$n / $max dòng"
  else
    row "$file" FAIL "$n / $max dòng (vượt $((n - max)))"
  fi
}

echo
echo "Tài liệu                       | KQ   | Dòng / Ngân sách"
echo "-------------------------------+------+-------------------------"

check_file_budget "README.md"  "$MAX_README"
check_file_budget "CLAUDE.md"  "$MAX_CLAUDE"
check_file_budget "ROADMAP.md" "$MAX_ROADMAP"

# Kiểm tra số lượng và độ dài các file trong docs/ (nếu có)
doc_files=()
if [ -d docs ]; then
  while IFS= read -r f; do
    [ -n "$f" ] && doc_files+=("$f")
  done < <(find docs -maxdepth 2 -type f -name '*.md' 2>/dev/null | sort)
fi

doc_count=${#doc_files[@]}
if [ "$doc_count" -le "$MAX_DOCS_COUNT" ]; then
  row "docs/ (số file .md)" PASS "$doc_count / $MAX_DOCS_COUNT file"
else
  row "docs/ (số file .md)" FAIL "$doc_count / $MAX_DOCS_COUNT file (vượt $((doc_count - MAX_DOCS_COUNT)))"
fi

for f in "${doc_files[@]}"; do
  check_file_budget "$f" "$MAX_DOC_FILE"
done

echo
if [ "$FAILS" -eq 0 ]; then
  echo "KẾT QUẢ DOCS-LINT: TẤT CẢ PASS"
  exit 0
fi
echo "KẾT QUẢ DOCS-LINT: $FAILS mục FAIL"
exit 1
