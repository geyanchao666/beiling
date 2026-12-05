// @ts-check

/**
 * 电影感过场的底层工具。
 *
 * 底片是 AI 生成的电影静帧，离线压成 480×270、32 色的像素画
 * （tools/pixelate-cinematic.py）。运行时只负责加载和推镜，
 * 不再做逐像素抖动，避免暗部被噪声糊住。
 */

export const CINEMATIC_IMAGES = {
  city: 'assets/cinematic/pixel/city.png',
  street: 'assets/cinematic/pixel/street.png',
  railBomb: 'assets/cinematic/pixel/rail-bomb.png',
  trench: 'assets/cinematic/pixel/trench.png',
  office: 'assets/cinematic/pixel/office.png',
  press: 'assets/cinematic/pixel/press.png',
  ration: 'assets/cinematic/pixel/ration.png',
  hospital: 'assets/cinematic/pixel/hospital.png',
};

/**
 * 预加载所有过场底图。任何一张失败都返回失败，让调用方回退到旧过场。
 * @returns {Promise<Record<string, HTMLImageElement>>}
 */
export async function loadCinematicImages() {
  const entries = Object.entries(CINEMATIC_IMAGES);
  const loaded = await Promise.all(entries.map(async ([key, src]) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    await img.decode();
    return [key, img];
  }));
  return Object.fromEntries(loaded);
}

/**
 * 把一张图按 cover 方式铺满 480×270，并允许推镜/平移。
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 * @param {{ zoom?: number, panX?: number, panY?: number, alpha?: number }} [opts]
 */
export function drawCover(ctx, img, opts = {}) {
  const zoom = opts.zoom ?? 1;
  const panX = opts.panX ?? 0;
  const panY = opts.panY ?? 0;
  const alpha = opts.alpha ?? 1;
  const iw = img?.naturalWidth || img?.width || 0;
  const ih = img?.naturalHeight || img?.height || 0;
  if (!img || !iw || !ih) return false;

  const targetAspect = 480 / 270;
  const sourceAspect = iw / ih;
  let sw = iw;
  let sh = ih;
  if (sourceAspect > targetAspect) sw = sh * targetAspect;
  else sh = sw / targetAspect;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;

  ctx.save();
  ctx.globalAlpha *= alpha;
  // 底图已经是 480×270 的像素画；推镜时保持硬边像素。
  ctx.imageSmoothingEnabled = false;
  ctx.translate(240 + panX, 135 + panY);
  ctx.scale(zoom, zoom);
  ctx.drawImage(img, sx, sy, sw, sh, -240, -135, 480, 270);
  ctx.restore();
  return true;
}

/**
 * 电影黑边。bar 可以随着镜头缓慢收拢。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} [bar]
 */
export function drawLetterbox(ctx, bar = 25) {
  ctx.fillStyle = '#020304';
  ctx.fillRect(0, 0, 480, bar);
  ctx.fillRect(0, 270 - bar, 480, bar);
  ctx.fillStyle = 'rgba(220, 180, 100, 0.14)';
  ctx.fillRect(0, bar, 480, 1);
  ctx.fillRect(0, 269 - bar, 480, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
export function drawVignette(ctx, alpha = 0.55) {
  const g = ctx.createRadialGradient(240, 132, 64, 240, 132, 300);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.68, `rgba(0,0,0,${alpha * 0.24})`);
  g.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 270);
}

/**
 * 胶片颗粒 + 轻微划痕。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawFilmGrain(ctx, t) {
  const frame = Math.floor(t * 12);
  for (let i = 0; i < 80; i += 1) {
    const x = Math.floor(rand(i * 3 + frame * 7) * 480);
    const y = Math.floor(rand(i * 5 + frame * 11) * 270);
    ctx.fillStyle = rand(i + frame) > 0.55 ? 'rgba(240,230,205,0.028)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 1, 1);
  }
  // 偶尔一条很淡的竖向划痕
  const scratch = Math.floor(rand(frame * 17) * 480);
  ctx.fillStyle = 'rgba(235, 225, 200, 0.035)';
  ctx.fillRect(scratch, 0, 1, 270);
}

/**
 * 雪：前景快、远景慢，给静帧一点空气流动。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} [amount]
 */
export function drawSnow(ctx, t, amount = 1) {
  for (let i = 0; i < 92 * amount; i += 1) {
    const depth = rand(i + 700);
    const speed = 5 + depth * 18;
    const x = (rand(i + 300) * 480 + Math.sin(t * 0.8 + i) * (2 + depth * 4) + t * 5) % 480;
    const y = (rand(i + 400) * 270 + t * speed) % 270;
    const size = depth > 0.78 ? 2 : 1;
    ctx.fillStyle = `rgba(228, 238, 235, ${0.12 + depth * 0.30})`;
    ctx.fillRect(x, y, size, size);
  }
}

/**
 * 火星/烟尘：给炮击和废墟一点上升的运动。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} x
 * @param {number} y
 */
export function drawEmbers(ctx, t, x, y) {
  for (let i = 0; i < 22; i += 1) {
    const phase = (t * (0.25 + rand(i + 80) * 0.35) + rand(i + 90)) % 1;
    const ex = x + Math.sin(t * 1.4 + i) * (3 + rand(i) * 14);
    const ey = y - phase * 70;
    ctx.fillStyle = `rgba(255, 143, 58, ${(1 - phase) * 0.46})`;
    ctx.fillRect(ex, ey, 1, 1);
  }
}

/**
 * 探照灯/炮火光：只做光学层，不画实体。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} rgb
 * @param {number} alpha
 */
export function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.34})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/**
 * 闪烁的远处炮火。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 */
export function drawDistantFlash(ctx, t, x, y, seed) {
  const pulse = Math.max(0, Math.sin(t * 0.55 + seed) - 0.72) / 0.28;
  if (pulse <= 0) return;
  glow(ctx, x, y, 90, '255, 145, 62', 0.09 * pulse);
  ctx.fillStyle = `rgba(255, 176, 92, ${0.06 * pulse})`;
  ctx.fillRect(0, 0, 480, 270);
}

/**
 * 把一张图做成逐级像素化版本，用于 AI 电影画面切回游戏像素画。
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 * @param {number} p 0 = 原图，1 = 最粗的像素块
 * @param {{zoom?:number, panX?:number, panY?:number, alpha?:number, pixels?:number}} [opts]
 */
export function drawPixelated(ctx, img, p, opts = {}) {
  const zoom = opts.zoom ?? 1;
  const panX = opts.panX ?? 0;
  const panY = opts.panY ?? 0;
  const alpha = opts.alpha ?? 1;
  const maxPixels = opts.pixels ?? 28;
  const iw = img?.naturalWidth || img?.width || 0;
  const ih = img?.naturalHeight || img?.height || 0;
  if (!img || !iw || !ih) return false;

  const amount = Math.max(0, Math.min(1, p));
  const cells = Math.max(1, Math.round(lerp(240, maxPixels, amount)));
  const w = cells;
  const h = Math.max(1, Math.round(cells * (270 / 480)));
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return false;
  octx.imageSmoothingEnabled = true;
  // 先按 cover 画进很小的画布，再最近邻放大
  const targetAspect = 480 / 270;
  const sourceAspect = iw / ih;
  let sw = iw;
  let sh = ih;
  if (sourceAspect > targetAspect) sw = sh * targetAspect;
  else sh = sw / targetAspect;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(240 + panX, 135 + panY);
  ctx.scale(zoom, zoom);
  ctx.drawImage(off, -240, -135, 480, 270);
  ctx.restore();
  return true;
}

/** @param {number} a @param {number} b @param {number} p */
function lerp(a, b, p) { return a + (b - a) * p; }

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
