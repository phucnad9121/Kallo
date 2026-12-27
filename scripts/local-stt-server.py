#!/usr/bin/env python3
"""Máy chủ chép lời chạy tại máy, tương thích POST /v1/audio/transcriptions của OpenAI (phần Kallo AI dùng).

    pip install faster-whisper==1.2.1 "av<17"
    python scripts/local-stt-server.py --model <thư mục model CTranslate2> --name <tên model>

Rồi đặt trong .env: STT_BASE_URL=http://host.docker.internal:9100/v1, STT_API_KEY=local, STT_MODEL=<tên model>.
Không có xác thực nên mặc định chỉ nghe ở 127.0.0.1.
"""
import argparse
import io
import json
import threading
import time
from email.parser import BytesParser
from email.policy import HTTP
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from faster_whisper import BatchedInferencePipeline, WhisperModel

MAX_BODY = 26 << 20


def parse_form(content_type: str, body: bytes) -> dict:
    """Đọc multipart/form-data; trường lặp lại thì giữ giá trị cuối."""
    msg = BytesParser(policy=HTTP).parsebytes(b"Content-Type: " + content_type.encode() + b"\r\n\r\n" + body)
    return {part.get_param("name", header="content-disposition"): part.get_payload(decode=True) for part in msg.iter_parts()}


def transcribe(pipeline: BatchedInferencePipeline, form: dict) -> dict:
    """Cắt theo tiếng nói và tắt mốc giờ của model: PhoWhisper bật mốc giờ thì hay lặp chữ ở cuối đoạn.
    Mốc giờ từng từ vẫn có, tính bằng cách căn chữ với âm thanh."""
    text = lambda key: form.get(key, b"").decode("utf-8", "replace").strip() or None
    found, info = pipeline.transcribe(
        io.BytesIO(form["file"]), language=text("language"), initial_prompt=text("prompt"),
        temperature=0, beam_size=5, word_timestamps=True, without_timestamps=True, vad_filter=True, batch_size=2,
    )
    segments, words = [], []
    for s in found:
        segments.append({"id": s.id, "start": s.start, "end": s.end, "text": s.text, "avg_logprob": s.avg_logprob,
                         "no_speech_prob": s.no_speech_prob, "compression_ratio": s.compression_ratio})
        words += [{"word": w.word.strip(), "start": w.start, "end": w.end} for w in s.words or []]
    return {"task": "transcribe", "language": info.language, "duration": info.duration,
            "text": "".join(s["text"] for s in segments).strip(), "segments": segments, "words": words}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--model", required=True)
    ap.add_argument("--name", default="local-whisper")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=9100)
    ap.add_argument("--device", default="cpu", choices=["cpu", "cuda", "auto"])
    ap.add_argument("--compute-type", default="int8")
    ap.add_argument("--threads", type=int, default=0, help="0 = để thư viện tự chọn")
    args = ap.parse_args()
    model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type, cpu_threads=args.threads, local_files_only=True)
    pipeline = BatchedInferencePipeline(model)
    lock = threading.Lock()  # mỗi lúc một file, tránh tràn bộ nhớ

    class Handler(BaseHTTPRequestHandler):
        def reply(self, status: int, body: dict) -> None:
            raw = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:
            self.reply(200, {"data": [{"id": args.name, "object": "model"}]}) if self.path == "/v1/models" else self.reply(404, {"error": {"message": "not found"}})

        def do_POST(self) -> None:
            size = int(self.headers.get("Content-Length") or 0)
            if self.path != "/v1/audio/transcriptions":
                return self.reply(404, {"error": {"message": "not found"}})
            if not 0 < size <= MAX_BODY:
                return self.reply(413, {"error": {"message": "the audio file is missing or too large"}})
            try:
                form = parse_form(self.headers.get("Content-Type", ""), self.rfile.read(size))
                if not form.get("file"):
                    return self.reply(400, {"error": {"message": "file is required"}})
                begin = time.time()
                with lock:
                    out = transcribe(pipeline, form)
                print(f"{out['duration']:.1f}s âm thanh, xử lý {time.time() - begin:.1f}s", flush=True)
                self.reply(200, out)
            except Exception as e:  # lỗi giải mã hoặc model: báo 500 để worker thử lại
                print("lỗi:", repr(e), flush=True)
                self.reply(500, {"error": {"message": "transcription failed"}})

        def log_message(self, *_):
            pass

    print(f"{args.name}: http://{args.host}:{args.port}/v1", flush=True)
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
