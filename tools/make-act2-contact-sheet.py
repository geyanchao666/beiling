"""把第 6–8 天 13 张像素样片拼成一张联系表，供人工审查。

用法（项目根目录）：
    python tools/make-act2-contact-sheet.py
输出：evidence/act2-contact-sheet.png
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "cinematic" / "pixel"
OUT = ROOT / "evidence" / "act2-contact-sheet.png"

NAMES = [
    "white-flag",
    "day6-relief", "day6-negotiate", "day6-han", "day6-both",
    "two-headlines",
    "day7-truth", "day7-iron", "day7-fold",
    "safe-conditions",
    "day8-negotiate", "day8-refuse", "day8-pressure",
]

CELL_W, CELL_H = 240, 135
LABEL_H = 18
COLS, ROWS = 4, 4
PAD = 8
BG = (24, 26, 28)


def main() -> None:
    font = ImageFont.load_default()
    width = COLS * CELL_W + (COLS + 1) * PAD
    height = ROWS * (CELL_H + LABEL_H) + (ROWS + 1) * PAD
    sheet = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(sheet)

    missing = []
    for index, name in enumerate(NAMES):
        path = PIX / f"{name}.png"
        if not path.exists():
            missing.append(name)
            continue
        col, row = index % COLS, index // COLS
        x = PAD + col * (CELL_W + PAD)
        y = PAD + row * (CELL_H + LABEL_H + PAD)
        im = Image.open(path).convert("RGB").resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        draw.rectangle([x, y, x + CELL_W - 1, y + CELL_H - 1], outline=(70, 66, 58))
        draw.text((x + 2, y + CELL_H + 3), name, fill=(210, 200, 180), font=font)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    print(f"contact sheet: {OUT} ({len(NAMES) - len(missing)}/{len(NAMES)})")
    if missing:
        print("missing:", ", ".join(missing))
        raise SystemExit(1)


if __name__ == "__main__":
    main()
