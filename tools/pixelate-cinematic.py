"""把 AI 电影静帧压成 480×270 的像素画底片。

用法（项目根目录）：
    python tools/pixelate-cinematic.py

产物：assets/cinematic/pixel/<name>.png
和浏览器里逐像素 Bayer 抖动不同，这里用自适应 32 色 + Floyd–Steinberg，
在 480×270 上保留可读的细节，同时消掉照片噪声。
"""
from PIL import Image, ImageEnhance, ImageOps

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, 'assets', 'cinematic')
OUT_DIR = os.path.join(SRC_DIR, 'pixel')

# 每张底片单独调光：城市夜景最暗，印刷车间本身偏暖。
GRADE = {
    'city': (1.22, 1.06, 1.00),
    'street': (1.10, 1.05, 0.96),
    'rail': (1.06, 1.04, 0.95),
    'rail-bomb': (1.04, 1.10, 1.02),
    'trench': (1.24, 1.08, 0.94),
    'press': (1.06, 1.04, 0.96),
    'office': (1.06, 1.04, 0.95),
    'ration': (1.08, 1.04, 0.98),
    'hospital': (1.18, 1.06, 1.02),
}

COLORS = 32
W, H = 480, 270
# Pollinations 免费接口在右下角压了水印；先裁掉底部一条，再按 16:9 重新构图。
WATERMARK_CROP = 0.06


def cover(im: Image.Image) -> Image.Image:
    im = ImageOps.exif_transpose(im).convert('RGB')
    sw, sh = im.size
    cut = int(sh * WATERMARK_CROP)
    if cut > 0:
        im = im.crop((0, 0, sw, sh - cut))
        sw, sh = im.size
    target = W / H
    source = sw / sh
    if source > target:
        nw = int(round(sh * target))
        left = (sw - nw) // 2
        im = im.crop((left, 0, left + nw, sh))
    else:
        nh = int(round(sw / target))
        top = (sh - nh) // 2
        im = im.crop((0, top, sw, top + nh))
    return im.resize((W, H), Image.Resampling.LANCZOS)


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, (brightness, contrast, color) in GRADE.items():
        src = os.path.join(SRC_DIR, f'{name}.jpg')
        if not os.path.exists(src):
            print(f'skip {name}: missing {src}')
            continue
        im = cover(Image.open(src))
        im = ImageEnhance.Brightness(im).enhance(brightness)
        im = ImageEnhance.Contrast(im).enhance(contrast)
        im = ImageEnhance.Color(im).enhance(color)
        quant = im.quantize(
            colors=COLORS,
            method=Image.Quantize.MEDIANCUT,
            dither=Image.Dither.FLOYDSTEINBERG,
        )
        out = os.path.join(OUT_DIR, f'{name}.png')
        quant.convert('RGB').save(out, optimize=True)
        print(f'{name}: {os.path.getsize(out) // 1024} KB')

    # 两张旧底片没有源 JPG，直接从像素图裁掉底部水印，再压回 480×270。
    for name in ('guns-night', 'trench-battle'):
        path = os.path.join(OUT_DIR, f'{name}.png')
        if not os.path.exists(path):
            print(f'skip {name}: missing {path}')
            continue
        im = Image.open(path).convert('RGB')
        w, h = im.size
        cut = int(h * WATERMARK_CROP)
        im = im.crop((0, 0, w, h - cut)).resize((W, H), Image.Resampling.LANCZOS)
        quant = im.quantize(
            colors=COLORS,
            method=Image.Quantize.MEDIANCUT,
            dither=Image.Dither.FLOYDSTEINBERG,
        )
        quant.convert('RGB').save(path, optimize=True)
        print(f'{name}: {os.path.getsize(path) // 1024} KB (cropped in place)')


if __name__ == '__main__':
    main()
