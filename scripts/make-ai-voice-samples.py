#!/usr/bin/env python3
"""Ghép giọng đọc của người thật (bộ FLEURS, CC-BY-4.0) thành cuộc gọi hai chiều để đo tỷ lệ sai từ.

    python scripts/make-ai-voice-samples.py <thư mục có dev.tsv và dev.tar.gz> samples/private/voice
    make ai-eval ARGS="-dir ../samples/private/voice -vocab off -llm none"

Đây là câu đọc tin tức được hạ xuống chất lượng điện thoại (8 kHz, G.711 mu-law), KHÔNG phải hội thoại
tự nhiên: dùng để so các model với nhau, không thay được cuộc gọi thật. Cần numpy.
"""
import csv
import json
import struct
import sys
import tarfile
import wave
from pathlib import Path

import numpy as np

CALLS, TURNS, RATE, GAP = 20, 7, 8000, 0.6


def read_wav(raw: bytes) -> np.ndarray:
    """FLEURS lưu WAV 16 kHz một kênh kiểu số thực, module wave không đọc được."""
    pos, fmt = 12, None
    while pos + 8 <= len(raw):
        kind, size = raw[pos : pos + 4], struct.unpack_from("<I", raw, pos + 4)[0]
        if kind == b"fmt ":
            fmt = struct.unpack_from("<HHI", raw, pos + 8)
        elif kind == b"data":
            assert fmt == (3, 1, 16000), fmt
            return np.frombuffer(raw[pos + 8 : pos + 8 + size // 4 * 4], "<f4").astype(np.float64)
        pos += 8 + size + size % 2
    raise ValueError("không có dữ liệu âm thanh")


def telephone(x: np.ndarray) -> np.ndarray:
    """Lọc dưới 3400 Hz, hạ còn 8 kHz, đưa về cùng âm lượng rồi nén và giải nén mu-law như đường điện thoại."""
    n = np.arange(-64, 65)
    taps = 2 * 3400 / 16000 * np.sinc(2 * 3400 / 16000 * n) * np.hamming(len(n))
    y = np.convolve(x, taps / taps.sum(), "same")[::2]
    y = np.clip(y * 0.08 / max(np.sqrt(np.mean(y**2)), 1e-6), -0.99, 0.99)
    code = np.round(np.sign(y) * np.log1p(255 * np.abs(y)) / np.log(256) * 127) / 127
    return np.sign(code) * (256 ** np.abs(code) - 1) / 255


def save(path: Path, x: np.ndarray) -> None:
    with wave.open(str(path), "wb") as w:
        w.setparams((1, 2, RATE, 0, "NONE", ""))
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def main() -> None:
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    dst.mkdir(parents=True, exist_ok=True)
    rows, seen = {}, set()
    with open(src / "dev.tsv", encoding="utf-8", newline="") as f:
        for r in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            if r[0] not in seen:  # một câu có nhiều người đọc, chỉ lấy một lần
                seen.add(r[0])
                rows[r[1]] = r[2]
    names = sorted(rows)[: CALLS * TURNS]
    if len(names) < CALLS * TURNS:
        sys.exit(f"chỉ có {len(names)} câu, cần {CALLS * TURNS}")
    audio = {}
    with tarfile.open(src / "dev.tar.gz") as tar:  # chỉ đọc trong bộ nhớ, không giải nén ra đĩa
        wanted = set(names)
        for m in tar:
            name = Path(m.name).name
            if m.isfile() and name in wanted:
                audio[name] = telephone(read_wav(tar.extractfile(m).read()))
    rng, total = np.random.default_rng(0), 0.0
    for c in range(CALLS):
        turns, sides = [], ([], [])
        for t, name in enumerate(names[c * TURNS : (c + 1) * TURNS]):
            clip = np.concatenate([audio[name], np.zeros(int(GAP * RATE))])
            who = t % 2  # cuộc gọi vào: kênh in là khách, kênh out là nhân viên
            sides[who].append(clip)
            sides[1 - who].append(np.zeros(len(clip)))
            turns.append({"speaker": ("customer", "agent")[who], "text": rows[name]})
        caller, callee = (np.concatenate(s) + rng.normal(0, 0.0008, sum(map(len, s))) for s in sides)
        base = dst / f"voice-{c + 1:02d}"
        save(Path(f"{base}-in.wav"), caller)
        save(Path(f"{base}-out.wav"), callee)
        save(Path(f"{base}.wav"), caller + callee)
        base.with_suffix(".json").write_text(json.dumps({"direction": "inbound", "occurred_at": "2026-12-26T09:00:00+07:00", "vocabulary": [], "turns": turns, "values": [], "expect": {}}, ensure_ascii=False, indent=1), encoding="utf-8")
        total += len(caller) / RATE
    print(f"{CALLS} cuộc, {total / 60:.1f} phút, ở {dst}")


if __name__ == "__main__":
    main()
