"""Sinh mọi biến thể logo Kallo từ một ảnh gốc (PNG nền trong suốt).

Chạy: python scripts/gen-brand-assets.py   (cần Pillow: pip install pillow)
Đổi logo: thay file SOURCE rồi chạy lại; không sửa tay các file sinh ra.
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DASH = ROOT / "packages" / "dashboard"
SOURCE = DASH / "src" / "assets" / "brand" / "source" / "kallo-logo-source.png"
OUT = DASH / "src" / "assets" / "brand"  # ảnh dùng trong component (Vite gắn hash khi build)
PUBLIC = DASH / "public"  # favicon/icon cần đường dẫn cố định

ALPHA_MIN = 8  # điểm ảnh mờ hơn ngưỡng này coi như nền trong suốt
LOGO_WIDTH = 960  # đủ nét cho màn hình retina ở chiều cao hiển thị ~40px


def trim(im: Image.Image) -> Image.Image:
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > ALPHA_MIN else 0).getbbox())


def split_x(im: Image.Image) -> int:
    """Cột trống đầu tiên giữa biểu tượng (trái) và chữ "kallo" (phải)."""
    a = im.getchannel("A").load()
    w, h = im.size
    for x in range(w // 4, w * 3 // 4):
        if all(a[x, y] <= ALPHA_MIN for y in range(h)):
            return x
    raise SystemExit("Không tìm thấy khoảng trống giữa biểu tượng và chữ")


def to_white(im: Image.Image) -> Image.Image:
    """Giữ độ trong suốt, đổi mọi điểm ảnh sang trắng (chữ trên nền tối)."""
    white = Image.new("RGBA", im.size, (255, 255, 255, 0))
    white.putalpha(im.getchannel("A"))
    return white


def square(im: Image.Image, size: int, pad: float, bg=(0, 0, 0, 0)) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), bg)
    inner = int(size * (1 - 2 * pad))
    m = im.copy()
    m.thumbnail((inner, inner), Image.LANCZOS)
    canvas.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return canvas


def save(im: Image.Image, path: Path, **kw) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True, **kw)
    print(f"  {path.relative_to(ROOT)}  {im.width}x{im.height}")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # console Windows mặc định cp1252
    src = trim(Image.open(SOURCE).convert("RGBA"))
    x = split_x(src)
    mark = trim(src.crop((0, 0, x, src.height)))
    scale = LOGO_WIDTH / src.width
    fit = lambda im: im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)

    # Logo đầy đủ: nền sáng (chữ xanh than) và nền tối (chữ trắng, biểu tượng giữ màu).
    light_bg = fit(src)
    dark_bg = src.copy()
    dark_bg.paste(to_white(src.crop((x, 0, src.width, src.height))), (x, 0))

    print("Sinh logo:")
    save(light_bg, OUT / "kallo-logo.png")
    save(fit(dark_bg), OUT / "kallo-logo-on-dark.png")
    save(square(mark, 512, 0.04), OUT / "kallo-mark.png")

    print("Sinh favicon / icon ứng dụng:")
    save(square(mark, 512, 0.06), PUBLIC / "icons" / "icon-512.png")
    save(square(mark, 192, 0.06), PUBLIC / "icons" / "icon-192.png")
    # iOS không hỗ trợ nền trong suốt cho icon màn hình chính: đặt nền trắng.
    save(square(mark, 180, 0.12, (255, 255, 255, 255)), PUBLIC / "icons" / "apple-touch-icon.png")
    save(square(mark, 32, 0.0), PUBLIC / "favicon-32.png")
    square(mark, 256, 0.0).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print(f"  {(PUBLIC / 'favicon.ico').relative_to(ROOT)}  16/32/48")


if __name__ == "__main__":
    main()
