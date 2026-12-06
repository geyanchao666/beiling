// @ts-check

/**
 * 位图字体运行时。
 *
 * 浏览器 Canvas 2D 的 fillText 永远带灰度抗锯齿，没有可靠的关闭开关；
 * 480×270 的画面放大 3~4 倍后，字形边缘的灰边会被一起放大，看起来就是糊的。
 * 这里改为加载离线烘好的 1-bit 图集（见 tools/build-font-atlas.py），
 * 用 drawImage + imageSmoothingEnabled=false 逐字贴图，保证每个字都是硬边。
 *
 * installBitmapText() 会接管一个 CanvasRenderingContext2D 的 fillText /
 * measureText；场景代码不用改，仍然写 ctx.fillText(...)。
 */

const ASSET_ROOT = new URL('../../assets/fonts/', import.meta.url);

/** @typedef {{ x: number, y: number, w: number, h: number, ox: number, oy: number, adv: number }} Glyph */
/** @typedef {{ size: number, ascent: number, descent: number, glyphs: Record<string, number[]>, atlas: { width: number, height: number } }} AtlasMeta */

class BitmapFace {
  /**
   * @param {AtlasMeta} meta
   * @param {HTMLImageElement} image
   */
  constructor(meta, image) {
    this.meta = meta;
    this.image = image;
    this.size = meta.size;
    this.ascent = meta.ascent;
    this.descent = meta.descent;
    // 这套中文字形的墨迹占满整个字宽，1-bit 后相邻字会粘在一起。
    // 统一加 1 个逻辑像素的字距，放大后就是清楚的缝。
    this.tracking = 1;
    /** @type {Map<string, HTMLCanvasElement>} */
    this.tints = new Map();
  }

  /**
   * @param {string} ch
   * @returns {Glyph | null}
   */
  glyph(ch) {
    const raw = this.meta.glyphs[ch] || this.meta.glyphs['□'];
    if (!raw) return null;
    return { x: raw[0], y: raw[1], w: raw[2], h: raw[3], ox: raw[4], oy: raw[5], adv: raw[6] };
  }

  /** @param {string} ch */
  has(ch) {
    return Boolean(this.meta.glyphs[ch]);
  }

  /**
   * @param {string} text
   * @param {number} scale
   */
  measure(text, scale = 1, tracking = this.tracking) {
    const chars = Array.from(text);
    let width = 0;
    for (let i = 0; i < chars.length; i += 1) {
      const g = this.glyph(chars[i]);
      if (g) width += g.adv;
      if (i < chars.length - 1) width += tracking;
    }
    return width * scale;
  }

  /**
   * 把一个纯色图集缓存成可画的画布。文字颜色种类很少，按颜色缓存足够快。
   * @param {string} color
   * @returns {HTMLCanvasElement | null}
   */
  tint(color) {
    const cached = this.tints.get(color);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = this.image.width;
    canvas.height = this.image.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(this.image, 0, 0);
    this.tints.set(color, canvas);
    return canvas;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} text 所有字符都必须在图集里
   * @param {number} x
   * @param {number} y
   * @param {string} color
   * @param {{ align?: string, baseline?: string, scale?: number, bold?: boolean, tracking?: number }} opts
   */
  draw(ctx, text, x, y, color, opts = {}) {
    const align = opts.align || 'left';
    const baseline = opts.baseline || 'alphabetic';
    const scale = opts.scale || 1;
    const tracking = opts.tracking ?? this.tracking;
    const tint = this.tint(color);
    if (!tint) return;

    const chars = Array.from(text);
    let width = 0;
    for (let i = 0; i < chars.length; i += 1) {
      const g = this.glyph(chars[i]);
      if (g) width += g.adv;
      if (i < chars.length - 1) width += tracking;
    }
    width *= scale;

    let startX = x;
    if (align === 'center') startX -= width / 2;
    else if (align === 'right' || align === 'end') startX -= width;
    startX = Math.round(startX);

    let top = y;
    if (baseline === 'middle') top -= (this.ascent + this.descent) / 2;
    else if (baseline === 'bottom') top -= this.ascent + this.descent;
    else if (baseline === 'alphabetic' || baseline === 'ideographic') top -= this.ascent;
    top = Math.round(top);

    ctx.imageSmoothingEnabled = false;
    let pen = 0;
    for (let i = 0; i < chars.length; i += 1) {
      const g = this.glyph(chars[i]);
      if (g) {
        if (g.w > 0 && g.h > 0) {
          const dx = startX + Math.round(pen + g.ox * scale);
          const dy = top + Math.round(g.oy * scale);
          const dw = g.w * scale;
          const dh = g.h * scale;
          ctx.drawImage(tint, g.x, g.y, g.w, g.h, dx, dy, dw, dh);
        }
        pen += g.adv * scale;
        if (i < chars.length - 1) pen += tracking * scale;
      }
    }
  }
}

/**
 * 按字号挑图集：12/24 用 12px 字，8/16 用 8px 字。
 * 16px 是 8px 的 2 倍，24px 是 12px 的 2 倍，都是整数放大，不会糊。
 * @param {{ main: BitmapFace, small: BitmapFace }} fonts
 * @param {number} size
 */
function pickFace(fonts, size) {
  if (size === 12) return { face: fonts.main, scale: 1 };
  if (size === 24) return { face: fonts.main, scale: 2 };
  if (size === 8) return { face: fonts.small, scale: 1 };
  if (size === 16) return { face: fonts.small, scale: 2 };
  if (size === 32) return { face: fonts.small, scale: 4 };
  // 大标题也走 12px 图集的整数倍放大，避免原生 fillText 的灰度抗锯齿。
  if (size === 36) return { face: fonts.main, scale: 3 };
  if (size === 48) return { face: fonts.main, scale: 4 };
  if (size === 60) return { face: fonts.main, scale: 5 };
  if (size === 72) return { face: fonts.main, scale: 6 };
  return null;
}

/**
 * @param {string} font CSS font 字符串
 */
function parseFont(font) {
  if (!/Fusion Pixel/i.test(font)) return null;
  const sizeMatch = /([\d.]+)px/.exec(font);
  if (!sizeMatch) return null;
  return {
    size: Number(sizeMatch[1]),
    bold: /\bbold\b/i.test(font),
  };
}

/** @param {string} url */
async function loadImage(url) {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  return image;
}

/**
 * @param {string} key
 * @returns {Promise<BitmapFace>}
 */
async function loadFace(key) {
  const metaUrl = new URL(`fusion-${key}-atlas.json`, ASSET_ROOT);
  const imageUrl = new URL(`fusion-${key}-atlas.png`, ASSET_ROOT);
  const response = await fetch(metaUrl);
  if (!response.ok) throw new Error(`font atlas ${key}: HTTP ${response.status}`);
  const meta = /** @type {AtlasMeta} */ (await response.json());
  const image = await loadImage(imageUrl.href);
  return new BitmapFace(meta, image);
}

/**
 * @returns {Promise<{ main: BitmapFace, small: BitmapFace }>}
 */
export async function loadBitmapFonts() {
  const [main, small] = await Promise.all([loadFace('12'), loadFace('8')]);
  return { main, small };
}

/**
 * 接管目标 context 的文字绘制。只影响这个 480×270 的离屏 context。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ main: BitmapFace, small: BitmapFace }} fonts
 */
export function installBitmapText(ctx, fonts) {
  const nativeFill = ctx.fillText.bind(ctx);
  const nativeMeasure = ctx.measureText.bind(ctx);
  /** @type {Set<string>} */
  const missing = new Set();
  // 字号不在 8/12/16/24/32/36/48/60/72 时只能退回原生 fillText，会糊。
  // 记录这些字号，驱动测试直接断言为空。
  /** @type {Set<string>} */
  const fallbackFonts = new Set();

  // @ts-expect-error 只覆盖实例，不改原型
  ctx.measureText = function measureText(text) {
    const spec = parseFont(this.font);
    const picked = spec ? pickFace(fonts, spec.size) : null;
    if (!picked) return nativeMeasure(text);
    const source = String(text);
    for (const ch of source) {
      if (!picked.face.has(ch)) missing.add(ch);
    }
    const custom = /** @type {{ bitmapTracking?: number }} */ (this);
    const tracking = typeof custom.bitmapTracking === 'number'
      ? custom.bitmapTracking
      : picked.face.tracking;
    const width = picked.face.measure(source, picked.scale, tracking);
    return {
      width,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: width,
      actualBoundingBoxAscent: picked.face.ascent * picked.scale,
      actualBoundingBoxDescent: picked.face.descent * picked.scale,
    };
  };

  // @ts-expect-error 只覆盖实例，不改原型
  ctx.fillText = function fillText(text, x, y, maxWidth) {
    const spec = parseFont(this.font);
    const picked = spec ? pickFace(fonts, spec.size) : null;
    if (!picked || maxWidth !== undefined || typeof this.fillStyle !== 'string') {
      if (spec && !picked) fallbackFonts.add(this.font);
      return nativeFill(text, x, y, maxWidth);
    }

    const source = String(text);
    let drawText = source;
    let replaced = false;
    for (const ch of source) {
      if (!picked.face.has(ch)) {
        missing.add(ch);
        replaced = true;
      }
    }
    if (replaced) {
      drawText = Array.from(source, (ch) => (picked.face.has(ch) ? ch : '□')).join('');
    }

    const custom = /** @type {{ bitmapTracking?: number }} */ (this);
    picked.face.draw(this, drawText, x, y, this.fillStyle, {
      align: this.textAlign,
      baseline: this.textBaseline,
      scale: picked.scale,
      tracking: typeof custom.bitmapTracking === 'number'
        ? custom.bitmapTracking
        : picked.face.tracking,
    });
  };

  return {
    /** @returns {string[]} */
    missing: () => [...missing],
    /** @returns {string[]} */
    fallbackFonts: () => [...fallbackFonts],
  };
}
