#!/usr/bin/env python3
"""把 Fusion Pixel 字体烘成 1-bit 位图图集。

Canvas 2D 的 fillText 在 Chrome 里始终有灰度抗锯齿，没有任何开关能关掉
（textRendering / filter 都试过，仍是 7 级 alpha）。像素游戏的标准做法是
离屏生成位图字体，运行时用 drawImage + imageSmoothingEnabled=false 画。

这个脚本：
  1. 扫描 src/**/*.js 和 index.html 里出现过的字符；
  2. 用 FreeType 的 1-bit 光栅器在每个字的原生尺寸（12px / 8px）上取位图；
  3. 打包成 PNG + JSON（每个字的位置、墨迹偏移、步进宽度）。

新增台词后重跑一次：
    python tools/build-font-atlas.py

依赖：pillow、fonttools、brotli（Anaconda 里都有）。
"""

from __future__ import annotations

import json
import math
import shutil
import sys
import tempfile
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "fonts"
PAD = 2
FONTS = [
    {
        "key": "12",
        "src": ROOT / "assets" / "fonts" / "fusion-pixel-12px-monospaced-sc.woff2",
        "size": 12,
    },
    {
        "key": "8",
        "src": ROOT / "assets" / "fonts" / "fusion-pixel-8px-monospaced-sc.woff2",
        "size": 8,
    },
]


def collect_chars() -> set[str]:
    chars: set[str] = {chr(i) for i in range(32, 127)}
    chars.add("□")
    paths = list((ROOT / "src").rglob("*.js")) + [ROOT / "index.html"]
    for path in paths:
        text = path.read_text(encoding="utf-8")
        chars.update(text)
    # 控制字符不参与排版；　（全角空格）保留，用来量宽度。
    return {
        ch for ch in chars
        if ord(ch) >= 32 and ch not in ("\n", "\r", "\t")
    }


def decompress(src: Path, tmp: Path) -> Path:
    font = TTFont(src)
    font.flavor = None
    out = tmp / (src.stem + ".otf")
    font.save(out)
    return out


def build(font_spec: dict, chars: set[str], tmp: Path) -> dict:
    otf = decompress(font_spec["src"], tmp)
    cmap = set(TTFont(otf).getBestCmap())
    pil_font = ImageFont.truetype(str(otf), font_spec["size"])
    ascent, descent = pil_font.getmetrics()

    glyphs: dict[str, dict] = {}
    missing: list[str] = []
    for ch in sorted(chars):
        if ord(ch) not in cmap:
            missing.append(ch)
            continue
        bbox = pil_font.getbbox(ch)
        adv = int(round(pil_font.getlength(ch)))
        if not bbox:
            glyphs[ch] = {"mask": None, "x0": 0, "y0": 0, "adv": adv}
            continue
        x0, y0, x1, y1 = (int(round(v)) for v in bbox)
        w, h = x1 - x0, y1 - y0
        if w <= 0 or h <= 0:
            glyphs[ch] = {"mask": None, "x0": x0, "y0": y0, "adv": adv}
            continue
        mask = pil_font.getmask(ch, mode="1")
        mw, mh = mask.size
        if (mw, mh) != (w, h):
            w, h = mw, mh
        data = bytes(255 if v else 0 for v in list(mask))
        glyphs[ch] = {
            "mask": Image.frombytes("L", (w, h), data),
            "x0": x0,
            "y0": y0,
            "adv": adv,
        }

    if "□" in missing:
        raise SystemExit("字体缺少兜底字符 □")

    width = max([g["mask"].size[0] for g in glyphs.values() if g["mask"]] + [font_spec["size"]])
    height = max([g["mask"].size[1] for g in glyphs.values() if g["mask"]] + [font_spec["size"]])
    cell = max(width, height) + PAD * 2
    cols = int(math.ceil(math.sqrt(len(glyphs))))
    rows = int(math.ceil(len(glyphs) / cols))
    atlas = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))

    meta: dict[str, list[int]] = {}
    for index, ch in enumerate(sorted(glyphs)):
        g = glyphs[ch]
        col, row = index % cols, index // cols
        cell_x, cell_y = col * cell, row * cell
        if g["mask"] is None:
            meta[ch] = [0, 0, 0, 0, g["x0"], g["y0"], g["adv"]]
            continue
        mask = g["mask"]
        w, h = mask.size
        ink = Image.new("RGBA", (w, h), (255, 255, 255, 0))
        ink.putalpha(mask)
        x, y = cell_x + PAD, cell_y + PAD
        atlas.alpha_composite(ink, (x, y))
        meta[ch] = [x, y, w, h, g["x0"], g["y0"], g["adv"]]

    png_path = OUT / f"fusion-{font_spec['key']}-atlas.png"
    json_path = OUT / f"fusion-{font_spec['key']}-atlas.json"
    atlas.save(png_path, optimize=True)
    json_path.write_text(
        json.dumps(
            {
                "font": f"Fusion Pixel {font_spec['size']}px Monospaced SC",
                "size": font_spec["size"],
                "cell": cell,
                "pad": PAD,
                "ascent": ascent,
                "descent": descent,
                "atlas": {"width": atlas.width, "height": atlas.height},
                "glyphs": meta,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    print(
        f"[{font_spec['size']}px] {len(meta)} glyphs, "
        f"{atlas.width}x{atlas.height}, "
        f"png={png_path.stat().st_size // 1024} KB, "
        f"json={json_path.stat().st_size // 1024} KB, "
        f"missing={len(missing)}"
    )
    if missing:
        print("  missing: " + " ".join(missing))
    return meta


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    chars = collect_chars()
    print(f"chars={len(chars)}")
    tmp_path = Path(tempfile.mkdtemp(prefix="beiling-font-"))
    try:
        for font_spec in FONTS:
            build(font_spec, chars, tmp_path)
    finally:
        # Windows 上字体文件可能还被 FreeType 占着，清理失败不报错。
        shutil.rmtree(tmp_path, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
