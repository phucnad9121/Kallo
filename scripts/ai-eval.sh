#!/usr/bin/env bash
# Chấm Kallo AI trên bộ mẫu. Tham số chuyển thẳng cho ai-eval, ví dụ:
#   bash scripts/ai-eval.sh -stt whisper-large-v3-turbo,whisper-large-v3 -vocab both
#   bash scripts/ai-eval.sh -dir ../samples/private -v
#   bash scripts/ai-eval.sh -llm none -vocab both        (chỉ đo chép lời, không tốn LLM)
# Dùng khóa trong .env và có tính tiền. Mẫu là <tên>.json kèm <tên>.wav, <tên>-in.wav, <tên>-out.wav.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "Thiếu .env"; exit 1; }
root="$(pwd -W 2>/dev/null || pwd)"
MSYS_NO_PATHCONV=1 exec docker run --rm --env-file .env -v "$root:/src" \
  -v kallo-gomod:/go/pkg/mod -v kallo-gobuild:/root/.cache/go-build \
  -w /src/backend golang:1.23-alpine go run ./cmd/ai-eval "$@"
