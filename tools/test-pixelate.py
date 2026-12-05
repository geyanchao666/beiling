from PIL import Image, ImageEnhance
import os

OUT = 'assets/cinematic/test'
SRC = {
    'city': 'assets/cinematic/city.jpg',
    'street': 'assets/cinematic/street.jpg',
    'rail': 'assets/cinematic/rail.jpg',
    'office': 'assets/cinematic/office.jpg',
    'press': 'assets/cinematic/press.jpg',
}

def cover(im, w=480, h=270):
    im = im.convert('RGB')
    sw, sh = im.size
    ta = w / h
    sa = sw / sh
    if sa > ta:
        nw = int(sh * ta)
        left = (sw - nw) // 2
        im = im.crop((left, 0, left + nw, sh))
    else:
        nh = int(sw / ta)
        top = (sh - nh) // 2
        im = im.crop((0, top, sw, top + nh))
    return im.resize((w, h), Image.LANCZOS)

def grade(im):
    im = ImageEnhance.Brightness(im).enhance(1.10)
    im = ImageEnhance.Contrast(im).enhance(1.04)
    im = ImageEnhance.Color(im).enhance(0.95)
    return im

for name, path in SRC.items():
    base = grade(cover(Image.open(path)))
    base.save(os.path.join(OUT, f'{name}-base.png'))
    for colors in (16, 24, 32, 40):
        q = base.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
        q.convert('RGB').resize((480*4, 270*4), Image.NEAREST).save(os.path.join(OUT, f'{name}-{colors}-fs.png'))
        q2 = base.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
        q2.convert('RGB').resize((480*4, 270*4), Image.NEAREST).save(os.path.join(OUT, f'{name}-{colors}-none.png'))
print('done')
