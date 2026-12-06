"""把选择后果的 AI 静帧压成 480×270、32 色的像素画。

用法（项目根目录）：
    python tools/pixelate-consequences.py

只处理 assets/cinematic/ 下存在的后果图；缺图跳过。
产物：assets/cinematic/pixel/<name>.png
和 intro 一样用自适应 32 色 + Floyd–Steinberg，避免暗部噪点。
"""
from PIL import Image, ImageDraw, ImageEnhance, ImageOps

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, 'assets', 'cinematic')
OUT_DIR = os.path.join(SRC_DIR, 'pixel')

# 每张单独调光：夜战最暗，医院/守军有暖灯。
GRADE = {
    'opening-hope': (1.10, 1.05, 0.98),
    'opening-partial': (1.08, 1.05, 0.97),
    'opening-silent': (1.18, 1.06, 0.95),
    'ration-truth': (1.08, 1.04, 0.98),
    'ration-adjust': (1.06, 1.03, 0.97),
    'ration-old': (1.12, 1.05, 0.95),
    'coal-hospital': (1.18, 1.06, 1.02),
    'coal-garrison': (1.10, 1.05, 1.00),
    'coal-workers': (1.08, 1.05, 0.98),
    'coal-split': (1.20, 1.06, 0.98),
    'defense-south': (1.16, 1.08, 0.98),
    'defense-hold': (1.16, 1.06, 0.98),
    'defense-counter-win': (1.12, 1.07, 1.00),
    'defense-counter-lose': (1.18, 1.07, 0.96),
    'crowd-leaflet': (1.16, 1.06, 0.98),
    # 第二幕第 6–8 天：3 张关键静帧 + 10 张主选择后果图。
    'white-flag': (1.12, 1.07, 0.98),
    'day6-relief': (1.10, 1.06, 0.98),
    'day6-negotiate': (1.18, 1.06, 0.96),
    'day6-han': (1.12, 1.05, 0.97),
    'day6-both': (1.16, 1.06, 0.97),
    'two-headlines': (1.14, 1.07, 1.00),
    'day7-truth': (1.10, 1.06, 0.98),
    'day7-iron': (1.12, 1.06, 0.98),
    'day7-fold': (1.14, 1.06, 0.99),
    'safe-conditions': (1.20, 1.07, 0.95),
    'day8-negotiate': (1.20, 1.06, 0.95),
    'day8-refuse': (1.12, 1.06, 0.97),
    'day8-pressure': (1.18, 1.06, 0.96),
    # 第三幕第 9–14 天：关键画面。
    'day9-public': (1.10, 1.06, 0.98),
    'day9-deny': (1.18, 1.06, 0.95),
    'day9-sacrifice': (1.12, 1.05, 0.96),
    'day10-medicine': (1.14, 1.06, 0.96),
    'day10-ceasefire': (1.10, 1.06, 0.98),
    'day10-evacuate': (1.16, 1.06, 0.97),
    'day11-hold': (1.12, 1.06, 0.98),
    'day11-autonomy': (1.18, 1.06, 0.95),
    'day11-evac': (1.14, 1.06, 0.97),
    'day11-truth': (1.14, 1.07, 1.00),
    'day12-tunnel': (1.20, 1.06, 0.94),
    'day12-broadcast': (1.16, 1.06, 0.97),
    'day13-lastnight': (1.18, 1.06, 0.96),
    'day14-dawn': (1.08, 1.05, 1.02),
    # 主页与七个结局：结局图各自压成不同色温，沉默刻意去饱和。
    'title-bg': (1.10, 1.06, 0.98),
    'ending-mutiny': (1.16, 1.07, 0.90),
    'ending-truth': (1.06, 1.05, 1.04),
    'ending-autonomy': (1.10, 1.06, 1.00),
    'ending-evac': (1.14, 1.06, 0.90),
    'ending-hold': (1.06, 1.05, 1.04),
    'ending-east': (1.16, 1.06, 0.92),
    'ending-silence': (1.20, 1.05, 0.68),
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


def add_white_flag(im: Image.Image) -> Image.Image:
    """模型一直拒画白旗；在 480×270 的静帧上补一块明确的白布。

    只给 white-flag 用：远处的人影和雪地保留，前景加一根木杆和一块被风吹起的白布。
    像素化后再量化，布纹会并进 32 色里，不会出现照片拼贴的硬边。
    """
    draw = ImageDraw.Draw(im)
    # 木杆：贴着人影右手，斜插进雪地
    draw.line([(250, 196), (256, 54)], fill=(39, 31, 24), width=3)
    draw.line([(252, 196), (258, 56)], fill=(83, 62, 40), width=1)
    # 手/手臂：让杆子看起来是他在举，而不是路边立着的牌子
    draw.line([(245, 151), (253, 146)], fill=(21, 24, 26), width=3)

    # 白布：大块、被风鼓起，边缘留一点灰
    cloth = [(258, 58), (322, 50), (331, 66), (320, 88), (257, 86)]
    draw.polygon(cloth, fill=(226, 226, 214))
    draw.line(cloth + [cloth[0]], fill=(154, 158, 150), width=2)

    # 折痕与暗面，让白布不是一块纯白色
    for x, y0, y1 in [(270, 60, 85), (286, 57, 86), (302, 54, 86), (314, 53, 84)]:
        draw.line([(x, y0), (x + 2, y1)], fill=(188, 192, 184), width=1)
    draw.line([(259, 82), (319, 84)], fill=(172, 176, 168), width=2)

    # 杆顶的绳结
    draw.line([(255, 58), (261, 62)], fill=(54, 43, 31), width=2)
    draw.line([(255, 58), (260, 54)], fill=(54, 43, 31), width=2)
    return im


def add_ceasefire_flag(im: Image.Image) -> Image.Image:
    """模型把医疗停火画成两名士兵；在右侧雪地补一面白旗，点明停火。"""
    draw = ImageDraw.Draw(im)
    draw.line([(330, 216), (333, 92)], fill=(48, 40, 30), width=3)
    draw.line([(332, 216), (335, 94)], fill=(96, 78, 52), width=1)
    cloth = [(335, 96), (392, 90), (398, 112), (389, 132), (335, 128)]
    draw.polygon(cloth, fill=(228, 228, 216))
    draw.line(cloth + [cloth[0]], fill=(160, 164, 156), width=2)
    for x, y0, y1 in [(350, 94, 128), (366, 92, 130), (380, 91, 131)]:
        draw.line([(x, y0), (x + 2, y1)], fill=(190, 194, 186), width=1)
    draw.line([(336, 124), (390, 128)], fill=(176, 180, 172), width=2)
    return im


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, (brightness, contrast, color) in GRADE.items():
        src = os.path.join(SRC_DIR, f'{name}.jpg')
        if not os.path.exists(src):
            print(f'skip {name}: missing {src}')
            continue
        im = cover(Image.open(src))
        if name == 'white-flag':
            im = add_white_flag(im)
        if name == 'day10-ceasefire':
            im = add_ceasefire_flag(im)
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


if __name__ == '__main__':
    main()
