// @ts-check

/**
 * 第 2 天军情沙盘。480×270，木框桌面、微缩地形、黄铜尺和纸标签。
 * 目标不是“更细的平面地图”，而是把地图画成桌上真实存在的沙盘：
 * 城市是凸起的模型，城墙/屋顶/山头有厚度和投影，标签是插在沙盘上的纸签。
 */

const FONT_TITLE = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_TAG = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_SMALL = '8px "Fusion Pixel 8px Monospaced SC", monospace';
const FONT_DATE = FONT_SMALL;
const FONT_SCALE = FONT_SMALL;

const INK = '#2a2118';
const INK_SOFT = '#5a4a37';
const PAPER = '#d6c8a7';
const PAPER_LIGHT = '#e5d9b9';
const RED = '#8f2f27';
const RED_LIGHT = '#b54b3d';

const SAND_LIGHT = '#cbb994';
const SAND = '#ad9a77';
const SAND_DARK = '#796d56';
const SAND_SHADOW = 'rgba(45, 31, 18, 0.32)';

const WOOD_DARK = '#24150d';
const WOOD = '#4a2e1c';
const WOOD_LIGHT = '#754b2d';

const BRASS_DARK = '#6b4c23';
const BRASS = '#ad8748';
const BRASS_LIGHT = '#e0bf79';

const WATER_DEEP = '#263d42';
const WATER = '#466166';
const WATER_LIGHT = '#89a8a8';

const WALL_SIDE = '#4b4335';
const WALL_TOP = '#948872';
const WALL_LIGHT = '#c9bda3';

const MOSS = '#666c4b';
const MOSS_DARK = '#424a32';
const FIELD = '#7c7655';
const SNOW = '#ddd6c2';
const ROOF_TILE = '#8a4a34';
const ROOF_SLATE = '#504c43';
const ROOF_THATCH = '#6a5338';

/** 沙盘上的阵营色：蓝旗我方，红旗敌方。 */
const FRIENDLY_BLUE = 'rgba(70, 130, 180, 0.96)';
const ENEMY_RED = 'rgba(143, 47, 39, 0.96)';

export const MAP = { x: 32, y: 34, w: 416, h: 202 };

export const WALL = [
  { x: 176, y: 104 },
  { x: 194, y: 96 },
  { x: 214, y: 93 },
  { x: 234, y: 95 },
  { x: 252, y: 93 },
  { x: 272, y: 97 },
  { x: 290, y: 102 },
  { x: 306, y: 109 },
  { x: 315, y: 122 },
  { x: 317, y: 138 },
  { x: 311, y: 153 },
  { x: 299, y: 163 },
  { x: 284, y: 168 },
  { x: 268, y: 171 },
  { x: 251, y: 169 },
  { x: 234, y: 171 },
  { x: 216, y: 167 },
  { x: 199, y: 163 },
  { x: 184, y: 156 },
  { x: 172, y: 146 },
  { x: 164, y: 132 },
  { x: 167, y: 117 },
];

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** @param {CanvasRenderingContext2D} ctx */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** @param {CanvasRenderingContext2D} ctx */
function line(ctx, x1, y1, x2, y2, color, width = 1, dash = null) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash ?? []);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** @param {CanvasRenderingContext2D} ctx */
function poly(ctx, pts, fillStyle, strokeStyle, width = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** 深色地形上的浅色字：细黑边保证在暗处也能读清。 */
function lightText(ctx, value, x, y, color, font = FONT_TAG, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(19, 13, 8, 0.9)';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    ctx.fillText(value, Math.round(x + dx), Math.round(y + dy));
  }
  ctx.fillStyle = color;
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** 在沙子/黄铜上的小字，用一圈沙色让字离得开背景。 */
function sandText(ctx, value, x, y, color, font = FONT_SCALE, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(203, 183, 143, 0.94)';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    ctx.fillText(value, Math.round(x + dx), Math.round(y + dy));
  }
  ctx.fillStyle = color;
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/**
 * 2.5D 小房子：南面墙 + 向上抬起的屋顶 + 落在地上的影子。
 * @param {CanvasRenderingContext2D} ctx
 */
function building(ctx, x, y, w, h, height, roof, side, opts = {}) {
  ctx.fillStyle = 'rgba(24, 16, 10, 0.46)';
  ctx.fillRect(Math.round(x + 2), Math.round(y + 3), Math.round(w), Math.round(h));

  // 东侧墙，让屋顶不是一张平纸
  if (w >= 5) {
    ctx.fillStyle = opts.sideDark ?? 'rgba(43, 29, 18, 0.86)';
    ctx.beginPath();
    ctx.moveTo(x + w, y - height);
    ctx.lineTo(x + w + 2, y - height + 1);
    ctx.lineTo(x + w + 2, y + h - height + 1);
    ctx.lineTo(x + w, y + h - height);
    ctx.closePath();
    ctx.fill();
  }

  // 南面墙
  ctx.fillStyle = side;
  ctx.fillRect(Math.round(x), Math.round(y + h - height), Math.round(w), Math.round(height));
  // 墙脚阴影
  ctx.fillStyle = 'rgba(35, 23, 14, 0.58)';
  ctx.fillRect(Math.round(x), Math.round(y + h - 1), Math.round(w), 1);

  // 屋顶
  ctx.fillStyle = roof;
  ctx.fillRect(Math.round(x), Math.round(y - height), Math.round(w), Math.round(h));
  ctx.fillStyle = 'rgba(255, 238, 199, 0.20)';
  ctx.fillRect(Math.round(x), Math.round(y - height), Math.round(w), 1);
  // 屋脊和两坡
  if (h >= 5) {
    const ridgeY = Math.round(y - height + h / 2);
    ctx.fillStyle = 'rgba(255, 236, 197, 0.10)';
    ctx.fillRect(Math.round(x + 1), Math.round(y - height + 1), Math.max(1, w - 3), Math.max(1, ridgeY - (y - height) - 1));
    ctx.fillStyle = 'rgba(38, 25, 15, 0.30)';
    ctx.fillRect(Math.round(x + 1), ridgeY, Math.max(1, w - 2), 1);
    ctx.fillStyle = 'rgba(255, 236, 197, 0.16)';
    ctx.fillRect(Math.round(x + 1), ridgeY + 1, Math.max(1, w - 2), 1);
  }
  // 部分房子做南向山墙，给城市一点轮廓
  if (opts.gable && w >= 7) {
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(x + 1, y + h - height);
    ctx.lineTo(x + w / 2, y - height - 2);
    ctx.lineTo(x + w - 1, y + h - height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(48, 31, 18, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 238, 199, 0.22)';
    ctx.fillRect(Math.round(x + 2), Math.round(y + h - height - 1), Math.max(1, w - 4), 1);
  }
  if (opts.snow) {
    ctx.fillStyle = 'rgba(226, 218, 198, 0.55)';
    ctx.fillRect(Math.round(x), Math.round(y - height), Math.round(w), 1);
    if (h >= 5) {
      ctx.fillStyle = 'rgba(226, 218, 198, 0.30)';
      ctx.fillRect(Math.round(x + 1), Math.round(y - height + 1), Math.max(1, w - 3), 1);
    }
  }
  if (opts.windows && h >= 5) {
    ctx.fillStyle = 'rgba(42, 27, 16, 0.75)';
    ctx.fillRect(Math.round(x + 2), Math.round(y + h - height + 1), 1, 1);
    if (w >= 8) ctx.fillRect(Math.round(x + w - 3), Math.round(y + h - height + 1), 1, 1);
  }
  if (opts.chimney) {
    ctx.fillStyle = '#3a2719';
    ctx.fillRect(Math.round(x + w - 3), Math.round(y - height - 3), 2, 4);
  }
}

/** 城内小树：影子、树干、两层树冠、雪顶。 */
function cityTree(ctx, x, y) {
  ctx.fillStyle = 'rgba(26, 18, 10, 0.30)';
  ctx.beginPath();
  ctx.ellipse(x + 1.5, y + 3, 3, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  line(ctx, x, y + 2, x, y - 1, 'rgba(57, 40, 24, 0.8)', 1);
  ctx.fillStyle = MOSS_DARK;
  ctx.beginPath();
  ctx.moveTo(x - 2, y + 1);
  ctx.lineTo(x, y - 4);
  ctx.lineTo(x + 2, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = MOSS;
  ctx.beginPath();
  ctx.moveTo(x - 1, y + 1);
  ctx.lineTo(x, y - 3);
  ctx.lineTo(x + 1, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(228, 221, 199, 0.45)';
  ctx.fillRect(x, y - 4, 1, 1);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{
 *   day?: number,
 *   siegeDay?: number,
 *   daysToThaw?: number,
 *   threat?: { south?: number | null, north?: number | null, east?: number | null, west?: number | null },
 *   labels?: boolean,
 *   ruler?: boolean,
 *   southTag?: boolean,
 *   mapOverlay?: (ctx: CanvasRenderingContext2D, t: number) => void,
 * }} [opts]
 */
export function drawSandTable(ctx, t, opts = {}) {
  const day = opts.day ?? 1;
  const siegeDay = opts.siegeDay ?? 16 + day;
  const daysToThaw = opts.daysToThaw ?? 15 - day;
  const threat = opts.threat ?? { south: 6 };

  drawRoom(ctx);
  drawTableBody(ctx);

  ctx.save();
  ctx.beginPath();
  ctx.rect(MAP.x, MAP.y, MAP.w, MAP.h);
  ctx.clip();

  drawSand(ctx);
  drawMountains(ctx);
  drawHills(ctx);
  drawFields(ctx);
  drawWater(ctx, t);
  drawRail(ctx, t);
  drawRoads(ctx);
  drawSouthMarsh(ctx, t);
  drawTerrainShade(ctx);
  drawCity(ctx, t);
  drawBattlefield(ctx, t);
  drawWarmLight(ctx);
  if (opts.ruler !== false) drawSouthRuler(ctx, t, threat, opts.southTag !== false);
  drawLabels(ctx, day, siegeDay, daysToThaw, opts.labels !== false);
  drawFlagLegend(ctx);
  opts.mapOverlay?.(ctx, t);

  ctx.restore();

  drawFrameDetails(ctx);
  drawLighting(ctx, t);
  drawMagnifier(ctx);
}

/** 房间/桌面：只留一圈很暗的桌面和暖光，重点在沙盘。 */
function drawRoom(ctx) {
  fill(ctx, '#06070a', 0, 0, 480, 270);
  const glow = ctx.createRadialGradient(76, 24, 10, 76, 24, 290);
  glow.addColorStop(0, 'rgba(112, 72, 35, 0.30)');
  glow.addColorStop(0.45, 'rgba(65, 40, 20, 0.12)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 480, 270);

  // 桌子/沙盘投在台面上的影子
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  roundRectPath(ctx, 18, 22, 450, 236, 6);
  ctx.fill();
}

/** 木框、内凹的沙盘槽和黄铜护角。 */
function drawTableBody(ctx) {
  // 木框
  const wood = ctx.createLinearGradient(0, 14, 0, 250);
  wood.addColorStop(0, '#5a3822');
  wood.addColorStop(0.18, WOOD_LIGHT);
  wood.addColorStop(0.55, WOOD);
  wood.addColorStop(1, WOOD_DARK);
  roundRectPath(ctx, 12, 14, 456, 236, 6);
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = '#130b07';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 木纹
  for (let i = 0; i < 9; i += 1) {
    const y = 18 + i * 2.5;
    ctx.strokeStyle = `rgba(28, 15, 8, ${0.10 + rand(i + 5) * 0.09})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 18; x < 462; x += 12) {
      const yy = y + Math.sin(x * 0.05 + i) * 1.5;
      if (x === 18) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // 内凹沙盘槽
  fill(ctx, '#140d08', 25, 26, 430, 218);
  fill(ctx, '#080604', 27, 28, 426, 214);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(30, 30, 420, 208);

  // 木框内沿的高光/阴影
  line(ctx, 26, 27, 454, 27, 'rgba(214, 166, 99, 0.36)', 1);
  line(ctx, 26, 28, 26, 241, 'rgba(214, 166, 99, 0.24)', 1);
  line(ctx, 454, 28, 454, 241, 'rgba(20, 10, 5, 0.65)', 1);
  line(ctx, 26, 241, 454, 241, 'rgba(20, 10, 5, 0.72)', 1);
}

/** 沙盘底：粗砂、旧渍、轻微起伏。 */
function drawSand(ctx) {
  const g = ctx.createLinearGradient(MAP.x, MAP.y, MAP.x + MAP.w, MAP.y + MAP.h);
  g.addColorStop(0, SAND_LIGHT);
  g.addColorStop(0.42, SAND);
  g.addColorStop(1, SAND_DARK);
  ctx.fillStyle = g;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);

  // 大块色斑：旧沙、潮痕、苔色
  for (let i = 0; i < 9; i += 1) {
    const x = MAP.x + 14 + rand(i + 10) * (MAP.w - 28);
    const y = MAP.y + 12 + rand(i + 20) * (MAP.h - 24);
    const r = 18 + rand(i + 30) * 34;
    const gg = ctx.createRadialGradient(x, y, 1, x, y, r);
    gg.addColorStop(0, i % 2 ? 'rgba(82, 84, 55, 0.10)' : 'rgba(92, 67, 42, 0.10)');
    gg.addColorStop(1, 'rgba(92, 67, 42, 0)');
    ctx.fillStyle = gg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 细砂粒
  for (let i = 0; i < 320; i += 1) {
    const x = MAP.x + 3 + rand(i + 100) * (MAP.w - 6);
    const y = MAP.y + 3 + rand(i + 700) * (MAP.h - 6);
    const light = rand(i + 3) > 0.48;
    ctx.fillStyle = light
      ? `rgba(244, 229, 191, ${0.05 + rand(i) * 0.08})`
      : `rgba(61, 44, 28, ${0.04 + rand(i + 8) * 0.07})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  // 内阴影，让沙盘像嵌在木框里
  const top = ctx.createLinearGradient(0, MAP.y, 0, MAP.y + 16);
  top.addColorStop(0, 'rgba(20, 12, 7, 0.50)');
  top.addColorStop(1, 'rgba(20, 12, 7, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, 18);
  const left = ctx.createLinearGradient(MAP.x, 0, MAP.x + 14, 0);
  left.addColorStop(0, 'rgba(20, 12, 7, 0.42)');
  left.addColorStop(1, 'rgba(20, 12, 7, 0)');
  ctx.fillStyle = left;
  ctx.fillRect(MAP.x, MAP.y, 16, MAP.h);
}

/** 北面山脊：分层、投影、雪线和等高线。 */
function drawMountains(ctx) {
  // 左侧/右侧留出北隧道和道路缺口
  ridge(ctx, [
    { x: 34, y: 92 },
    { x: 40, y: 74 },
    { x: 58, y: 58 },
    { x: 76, y: 72 },
    { x: 98, y: 48 },
    { x: 120, y: 70 },
    { x: 146, y: 52 },
    { x: 174, y: 72 },
    { x: 198, y: 60 },
    { x: 218, y: 82 },
    { x: 222, y: 92 },
  ], '#665845', '#40362a', 0.9);

  ridge(ctx, [
    { x: 298, y: 92 },
    { x: 304, y: 78 },
    { x: 324, y: 56 },
    { x: 344, y: 72 },
    { x: 368, y: 46 },
    { x: 390, y: 68 },
    { x: 414, y: 54 },
    { x: 438, y: 76 },
    { x: 446, y: 92 },
  ], '#655744', '#3f3529', 1);

  // 后方山脊，压出纵深
  ridge(ctx, [
    { x: 82, y: 70 },
    { x: 106, y: 44 },
    { x: 132, y: 62 },
    { x: 160, y: 38 },
    { x: 188, y: 60 },
    { x: 216, y: 46 },
    { x: 246, y: 66 },
    { x: 280, y: 44 },
    { x: 312, y: 62 },
    { x: 342, y: 40 },
    { x: 378, y: 60 },
    { x: 414, y: 46 },
    { x: 446, y: 66 },
  ], 'rgba(91, 78, 61, 0.82)', 'rgba(55, 45, 33, 0.78)', 0.62);

  // 山口/北隧道
  fill(ctx, '#3b2b1b', 273, 68, 16, 10);
  fill(ctx, '#0d0906', 276, 70, 10, 7);
  line(ctx, 272, 67, 290, 67, 'rgba(223, 201, 161, 0.55)', 1);
  line(ctx, 272, 67, 272, 79, 'rgba(223, 201, 161, 0.35)', 1);

  // 山顶雪
  for (let i = 0; i < 8; i += 1) {
    const x = 54 + i * 46;
    const y = 48 + rand(i + 30) * 24;
    ctx.fillStyle = `rgba(227, 220, 201, ${0.18 + rand(i + 4) * 0.20})`;
    ctx.fillRect(Math.round(x), Math.round(y), 5 + Math.round(rand(i + 7) * 7), 1);
  }
}

/**
 * 一条有厚度和影子的山脊。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number}[]} pts
 */
function ridge(ctx, pts, top, side, snowAlpha) {
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const shadow = pts.map((p) => ({ x: p.x + 4, y: p.y + 5 }));
  poly(ctx, shadow, 'rgba(28, 18, 11, 0.4)', null);
  const sidePts = pts.map((p) => ({ x: p.x + 2, y: p.y + 3 }));
  poly(ctx, sidePts, side, null);

  // 山体不是一块平色：上亮下暗，南坡自然压深
  const g = ctx.createLinearGradient(0, minY, 0, maxY + 8);
  g.addColorStop(0, top);
  g.addColorStop(0.55, top);
  g.addColorStop(1, side);
  poly(ctx, pts, g, 'rgba(54, 43, 31, 0.7)', 1);

  // 峰值下的暗坡，给山脊一点转折
  for (let i = 1; i < pts.length - 1; i += 1) {
    const p = pts[i];
    if (p.y < pts[i - 1].y && p.y < pts[i + 1].y) {
      poly(ctx, [
        { x: p.x, y: p.y },
        { x: p.x + 5, y: p.y + 9 },
        { x: p.x - 1, y: p.y + 7 },
      ], 'rgba(34, 26, 18, 0.22)', null);
    }
  }

  // 山脊亮边
  strokeTop(ctx, pts, 'rgba(238, 218, 177, 0.4)', 1);
  // 等高/排线
  for (let i = 1; i < pts.length - 1; i += 2) {
    const p = pts[i];
    line(ctx, p.x, p.y + 2, p.x - 3, p.y + 9, 'rgba(63, 49, 35, 0.30)', 1);
    line(ctx, p.x + 2, p.y + 2, p.x + 5, p.y + 7, 'rgba(238, 218, 177, 0.12)', 1);
  }
  // 雪线/雪帽
  for (let i = 1; i < pts.length - 1; i += 1) {
    const p = pts[i];
    ctx.fillStyle = `rgba(230, 223, 205, ${snowAlpha * (0.32 + rand(i + 5) * 0.3)})`;
    ctx.fillRect(Math.round(p.x - 3), Math.round(p.y + 1), 7, 1);
    if (p.y < pts[i - 1].y && p.y < pts[i + 1].y) {
      ctx.fillStyle = `rgba(236, 231, 214, ${snowAlpha * 0.62})`;
      ctx.fillRect(Math.round(p.x - 1), Math.round(p.y), 3, 1);
      ctx.fillRect(Math.round(p.x), Math.round(p.y + 1), 1, 1);
    }
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function strokeTop(ctx, pts, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

/** 西侧丘陵和树。 */
function drawHills(ctx) {
  const hills = [
    { cx: 78, cy: 146, rx: 48, ry: 38, seed: 2 },
    { cx: 112, cy: 184, rx: 48, ry: 29, seed: 9 },
    { cx: 58, cy: 210, rx: 37, ry: 18, seed: 14 },
  ];
  for (const h of hills) {
    const path = hillPath(h.cx, h.cy, h.rx, h.ry, h.seed);
    ctx.save();
    ctx.translate(3, 4);
    ctx.fillStyle = 'rgba(26, 18, 11, 0.34)';
    ctx.fill(path);
    ctx.restore();
    const g = ctx.createLinearGradient(h.cx - h.rx, h.cy - h.ry, h.cx + h.rx, h.cy + h.ry);
    g.addColorStop(0, 'rgba(108, 114, 79, 0.78)');
    g.addColorStop(0.55, 'rgba(85, 91, 62, 0.72)');
    g.addColorStop(1, 'rgba(56, 62, 42, 0.75)');
    ctx.fillStyle = g;
    ctx.fill(path);
    ctx.strokeStyle = 'rgba(58, 51, 36, 0.40)';
    ctx.lineWidth = 1;
    ctx.stroke(path);
    // 等高线
    for (let i = 1; i <= 3; i += 1) {
      const inner = hillPath(h.cx, h.cy, h.rx * (i / 4), h.ry * (i / 4), h.seed + i);
      ctx.strokeStyle = `rgba(55, 50, 34, ${0.18 - i * 0.03})`;
      ctx.stroke(inner);
    }
    // 山顶亮边
    ctx.fillStyle = 'rgba(224, 211, 179, 0.13)';
    ctx.beginPath();
    ctx.ellipse(h.cx - h.rx * 0.22, h.cy - h.ry * 0.26, h.rx * 0.24, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 树丛：有影子的小树，不是空心 V
  for (let i = 0; i < 42; i += 1) {
    let x = 40 + rand(i + 300) * 106;
    let y = 106 + rand(i + 320) * 116;
    if (x > 144 && y > 98 && y < 132) continue;
    if (x > 100 && x < 130 && y > 74 && y < 120) continue;
    if (i % 7 === 0) x += 2;
    ctx.fillStyle = 'rgba(24, 18, 10, 0.28)';
    ctx.fillRect(Math.round(x + 1), Math.round(y + 3), 3, 1);
    line(ctx, x, y + 3, x, y - 1, 'rgba(57, 40, 24, 0.8)', 1);
    ctx.fillStyle = `rgba(54, 66, 43, ${0.58 + rand(i) * 0.18})`;
    ctx.beginPath();
    ctx.moveTo(x - 2.5, y + 1);
    ctx.lineTo(x, y - 4);
    ctx.lineTo(x + 2.5, y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(92, 103, 69, ${0.35 + rand(i + 4) * 0.2})`;
    ctx.beginPath();
    ctx.moveTo(x - 1.5, y);
    ctx.lineTo(x, y - 3);
    ctx.lineTo(x + 1.5, y);
    ctx.closePath();
    ctx.fill();
  }

  // 南面零散灌木
  for (let i = 0; i < 16; i += 1) {
    const x = 48 + rand(i + 500) * 390;
    const y = 188 + rand(i + 520) * 42;
    if (x > 220 && x < 290) continue;
    ctx.fillStyle = 'rgba(84, 92, 59, 0.32)';
    ctx.fillRect(Math.round(x), Math.round(y), 2, 1);
    ctx.fillStyle = 'rgba(57, 68, 43, 0.35)';
    ctx.fillRect(Math.round(x), Math.round(y - 1), 1, 1);
  }
}

/** 不规则丘体轮廓。 */
function hillPath(cx, cy, rx, ry, seed) {
  const p = new Path2D();
  const n = 14;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const wobble = 0.88 + rand(seed * 31 + i) * 0.22;
    const x = cx + Math.cos(a) * rx * wobble;
    const y = cy + Math.sin(a) * ry * wobble;
    if (i === 0) p.moveTo(x, y);
    else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

/** 东侧田垄/坡地：不规则地块、篱笆和雪边，避免像一排窗户。 */
function drawFields(ctx) {
  const plots = [
    [334, 104, 27, 16, 0], [366, 102, 31, 14, 1], [402, 108, 28, 17, 2],
    [332, 128, 23, 19, 1], [360, 124, 35, 17, 2], [400, 132, 27, 21, 0],
    [340, 154, 27, 17, 2], [372, 158, 24, 19, 1], [402, 160, 25, 21, 2],
  ];
  const tones = ['rgba(118, 114, 78, 0.7)', 'rgba(136, 127, 88, 0.6)', 'rgba(98, 102, 70, 0.66)'];
  for (let i = 0; i < plots.length; i += 1) {
    const [x, y, w, h, tone] = plots[i];
    const pts = [
      { x: x + 1, y: y + 1 },
      { x: x + w - 2, y: y + 2 },
      { x: x + w - 1, y: y + h - 2 },
      { x: x + 2, y: y + h - 1 },
    ];
    const shadow = pts.map((p) => ({ x: p.x + 2, y: p.y + 2 }));
    poly(ctx, shadow, 'rgba(30, 22, 14, 0.22)', null);
    poly(ctx, pts, tones[tone], 'rgba(58, 54, 36, 0.5)', 1);

    // 田垄：顺着地块长边，略带弧度
    const rows = Math.max(2, Math.floor((h - 3) / 5));
    for (let k = 1; k <= rows; k += 1) {
      const yy = y + 2 + (k / (rows + 1)) * (h - 4);
      ctx.beginPath();
      ctx.moveTo(x + 3, yy);
      ctx.quadraticCurveTo(x + w / 2, yy + (k % 2 ? 1 : -1), x + w - 3, yy);
      ctx.strokeStyle = 'rgba(66, 62, 40, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // 雪边/篱笆
    ctx.fillStyle = 'rgba(226, 220, 202, 0.28)';
    ctx.fillRect(x + 2, y + 1, w - 4, 1);
    for (let k = 0; k < w; k += 4) {
      ctx.fillStyle = 'rgba(60, 67, 43, 0.55)';
      ctx.fillRect(x + 2 + k, y + h - 1, 1, 1);
    }
  }
}

/** 白河水库、河道、桥。 */
function drawWater(ctx, t) {
  const res = [
    { x: 56, y: 82 },
    { x: 84, y: 76 },
    { x: 114, y: 88 },
    { x: 121, y: 104 },
    { x: 104, y: 118 },
    { x: 74, y: 114 },
    { x: 52, y: 100 },
  ];
  // 水盆投影/岸
  const shadow = res.map((p) => ({ x: p.x + 3, y: p.y + 4 }));
  poly(ctx, shadow, 'rgba(24, 16, 10, 0.38)', null);
  poly(ctx, res, '#3d4b47', 'rgba(48, 38, 26, 0.8)', 1);
  const inset = res.map((p) => ({ x: p.x, y: p.y - 1 }));
  poly(ctx, inset, 'rgba(44, 65, 68, 0.95)', null);
  const water = ctx.createLinearGradient(56, 84, 112, 116);
  water.addColorStop(0, 'rgba(126, 160, 159, 0.92)');
  water.addColorStop(0.55, 'rgba(67, 103, 107, 0.95)');
  water.addColorStop(1, 'rgba(39, 65, 70, 0.95)');
  poly(ctx, inset, water, 'rgba(21, 29, 28, 0.5)', 1);

  // 水面反光/波纹
  for (let i = 0; i < 5; i += 1) {
    const x = 64 + rand(i + 50) * 46;
    const y = 86 + rand(i + 60) * 22;
    line(ctx, x, y, x + 5 + rand(i) * 7, y, `rgba(213, 232, 219, ${0.12 + rand(i + 4) * 0.12})`, 1);
  }
  const glint = 0.16 + Math.sin(t * 1.7) * 0.04;
  line(ctx, 88, 90, 101, 90, `rgba(228, 240, 222, ${glint})`, 1);
  line(ctx, 72, 108, 87, 108, `rgba(228, 240, 222, ${glint * 0.8})`, 1);
  // 水坝
  line(ctx, 102, 118, 112, 111, 'rgba(75, 62, 44, 0.75)', 2);
  line(ctx, 103, 117, 112, 110, 'rgba(209, 189, 145, 0.55)', 1);

  // 河：水库 → 城西 → 南原。主河从城西绕过去，西门外的公路桥跨河。
  const river = (offsetX, offsetY) => {
    ctx.beginPath();
    ctx.moveTo(104 + offsetX, 118 + offsetY);
    ctx.bezierCurveTo(112 + offsetX, 134 + offsetY, 116 + offsetX, 148 + offsetY, 126 + offsetX, 160 + offsetY);
    ctx.bezierCurveTo(140 + offsetX, 176 + offsetY, 156 + offsetX, 188 + offsetY, 176 + offsetX, 200 + offsetY);
    ctx.bezierCurveTo(200 + offsetX, 215 + offsetY, 228 + offsetX, 228 + offsetY, 258 + offsetX, 240 + offsetY);
    ctx.bezierCurveTo(266 + offsetX, 243 + offsetY, 272 + offsetX, 246 + offsetY, 276 + offsetX, 248 + offsetY);
  };
  ctx.strokeStyle = 'rgba(53, 42, 29, 0.55)';
  ctx.lineWidth = 5;
  river(0, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(62, 91, 94, 0.95)';
  ctx.lineWidth = 3;
  river(0, -1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(151, 183, 181, 0.48)';
  ctx.lineWidth = 1;
  river(-1, -2);
  ctx.stroke();
}

/**
 * 铁路：北隧道 → 城东车站 → 南原。
 * 正线沿城墙东侧走，东站在东门对面、城墙外；北段被炸断三处，
 * 军列残骸停在断口旁，南段和车站已经落在敌军手里。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
function drawRail(ctx, t) {
  // 分段画：断口处留 4~5px 的空，能看出是三段。
  const segs = [
    [{ x: 280, y: 66 }, { x: 280, y: 86 }],
    [{ x: 280, y: 86 }, { x: 285, y: 91 }],
    [{ x: 291, y: 96 }, { x: 296, y: 99 }],
    [{ x: 302, y: 102 }, { x: 306, y: 105 }],
    [{ x: 312, y: 108 }, { x: 342, y: 124 }],
    [{ x: 342, y: 124 }, { x: 342, y: 236 }],
  ];
  for (const [a, b] of segs) railSegment(ctx, a, b);

  // 三处断口：烧黑的道砟、断开的轨头、一点余烬。
  for (const [x, y] of [[288, 93.5], [299, 100.5], [309, 106.5]]) railCut(ctx, x, y);

  // 被炸的军列：车头歪在断口南侧，烟还在冒。
  drawRailWreck(ctx, t);

  // 北隧道口
  fill(ctx, '#20150d', 274, 66, 14, 9);
  fill(ctx, '#090604', 277, 68, 8, 5);
  line(ctx, 273, 65, 289, 65, 'rgba(230, 205, 155, 0.55)', 1);

  // 东站：站房在铁路西侧，站台朝轨道；水塔和货棚是这个小站的全部家当。
  building(ctx, 326, 106, 15, 9, 3, '#4d4840', '#3a352e', {
    snow: true, windows: true, sideDark: 'rgba(36, 32, 27, 0.92)',
  });
  fill(ctx, 'rgba(202, 188, 158, 0.92)', 324, 116, 19, 3);
  line(ctx, 324, 116, 343, 116, 'rgba(80, 62, 40, 0.85)', 1);
  line(ctx, 324, 119, 343, 119, 'rgba(80, 62, 40, 0.85)', 1);
  fill(ctx, 'rgba(58, 46, 32, 0.9)', 329, 112, 9, 2);
  // 水塔
  line(ctx, 345, 103, 345, 112, 'rgba(58, 44, 28, 0.9)', 2);
  fill(ctx, 'rgba(118, 98, 68, 0.92)', 342, 99, 7, 4);
  fill(ctx, 'rgba(220, 210, 184, 0.35)', 343, 99, 5, 1);

  // 东站已被敌军占：站房屋顶插一面小红旗。
  line(ctx, 334, 104, 334, 99, 'rgba(52, 37, 22, 0.95)', 1);
  poly(ctx, [
    { x: 335, y: 99 }, { x: 341, y: 100 }, { x: 339, y: 103 }, { x: 335, y: 102 },
  ], 'rgba(143, 47, 39, 0.96)');

  // 南端涵洞
  fill(ctx, '#24170e', 338, 230, 10, 7);
  fill(ctx, '#090604', 340, 232, 6, 4);
}

/** 一段有路基、枕木和双轨的铁路。 */
function railSegment(ctx, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const nx = -dy / len;
  const ny = dx / len;
  line(ctx, a.x, a.y, b.x, b.y, 'rgba(58, 45, 29, 0.78)', 7);
  line(ctx, a.x, a.y, b.x, b.y, 'rgba(164, 140, 100, 0.93)', 5);
  for (let d = 2; d < len; d += 6) {
    const cx = a.x + (dx * d) / len;
    const cy = a.y + (dy * d) / len;
    line(ctx, cx - nx * 4, cy - ny * 4, cx + nx * 4, cy + ny * 4, 'rgba(73, 52, 31, 0.72)', 1);
  }
  for (const off of [-1.5, 1.5]) {
    line(ctx, a.x + nx * off, a.y + ny * off, b.x + nx * off, b.y + ny * off, 'rgba(68, 47, 25, 0.9)', 1);
  }
  line(ctx, a.x - nx * 2.2, a.y - ny * 2.2, b.x - nx * 2.2, b.y - ny * 2.2, 'rgba(211, 178, 107, 0.52)', 1);
}

/** 一处炸断：黑道砟、断轨头、余烬。 */
function railCut(ctx, x, y) {
  fill(ctx, 'rgba(20, 13, 8, 0.88)', x - 3, y - 2, 6, 4);
  fill(ctx, 'rgba(96, 58, 28, 0.6)', x - 2, y - 1, 4, 2);
  fill(ctx, 'rgba(212, 180, 110, 0.85)', x - 4, y - 1, 2, 1);
  fill(ctx, 'rgba(212, 180, 110, 0.85)', x + 2, y, 2, 1);
  fill(ctx, 'rgba(225, 96, 40, 0.7)', x + 1, y + 1, 1, 1);
}

/** 断口边的军列残骸：一小节车头和车厢，火还没灭。 */
function drawRailWreck(ctx, t) {
  ctx.save();
  ctx.translate(304, 102);
  ctx.rotate(-0.16);
  fill(ctx, 'rgba(16, 10, 7, 0.4)', -11, 3, 23, 4);
  fill(ctx, '#17110c', -11, -6, 6, 9);
  fill(ctx, '#241a12', -5, -5, 13, 8);
  fill(ctx, '#0e0a07', 8, -4, 5, 7);
  fill(ctx, 'rgba(188, 168, 128, 0.25)', -11, -6, 23, 1);
  for (const wx of [-8, -2, 5, 10]) {
    ctx.fillStyle = '#080604';
    ctx.beginPath();
    ctx.arc(wx, 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const flame = 0.55 + Math.sin(t * 7) * 0.2;
  fill(ctx, `rgba(240, 110, 40, ${0.55 * flame})`, -7, -4, 2, 5);
  fill(ctx, `rgba(255, 176, 74, ${0.45 * flame})`, -6, -3, 1, 3);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = `rgba(46, 38, 30, ${0.18 - i * 0.045})`;
    ctx.fillRect(-3 + i * 2, -12 - i * 3 - ((t * 4 + i * 5) % 6), 2, 2);
  }
  ctx.restore();
}

/** 道路：压实的浅沙带，两侧有车辙/边线。 */
function drawRoads(ctx) {
  const road = (x1, y1, x2, y2, width = 6) => {
    line(ctx, x1 + 1, y1 + 1, x2 + 1, y2 + 1, 'rgba(34, 24, 14, 0.4)', width + 2);
    line(ctx, x1, y1, x2, y2, 'rgba(177, 158, 120, 0.95)', width);
    line(ctx, x1, y1, x2, y2, 'rgba(214, 195, 156, 0.5)', 1);
    line(ctx, x1 - 1, y1, x2 - 1, y2, 'rgba(82, 65, 43, 0.6)', 1);
    line(ctx, x1 + 2, y1, x2 + 2, y2, 'rgba(82, 65, 43, 0.46)', 1);
  };
  road(241, 38, 241, 96, 6);
  road(244, 168, 244, 236, 7);
  road(164, 132, 34, 132, 4);
  road(316, 132, 446, 132, 4);
  // 北面岔路
  line(ctx, 241, 62, 198, 78, 'rgba(184, 160, 117, 0.65)', 2);

  // 西门外的白河大桥：桥面被炸断，中间露出河水。
  drawWestBridge(ctx);
}

/** 西门外跨白河的石桥，桥面中段已被炸断。 */
function drawWestBridge(ctx) {
  // 桥体投影
  line(ctx, 98, 135, 126, 135, 'rgba(24, 16, 10, 0.35)', 9);
  // 两截桥面（中间 4px 断口）
  for (const [x0, x1] of [[98, 110], [114, 126]]) {
    line(ctx, x0, 132, x1, 132, 'rgba(48, 34, 21, 0.92)', 9);
    line(ctx, x0 + 1, 131, x1 - 1, 131, 'rgba(198, 172, 126, 0.96)', 5);
    line(ctx, x0 + 1, 129, x1 - 1, 129, 'rgba(238, 216, 172, 0.7)', 1);
    line(ctx, x0 + 1, 135, x1 - 1, 135, 'rgba(70, 52, 32, 0.8)', 1);
  }
  // 桥墩/石缝
  for (const x of [101, 105, 119, 123]) {
    line(ctx, x, 129, x, 135, 'rgba(92, 72, 46, 0.7)', 1);
  }
  // 断口：河水、断开的桥头石
  fill(ctx, 'rgba(62, 91, 94, 0.98)', 109, 127, 6, 10);
  fill(ctx, 'rgba(151, 183, 181, 0.38)', 110, 128, 4, 1);
  fill(ctx, 'rgba(36, 26, 17, 0.85)', 108, 127, 2, 9);
  fill(ctx, 'rgba(36, 26, 17, 0.85)', 114, 127, 2, 9);
  fill(ctx, 'rgba(198, 172, 126, 0.5)', 108, 127, 2, 1);
  fill(ctx, 'rgba(198, 172, 126, 0.5)', 114, 127, 2, 1);
}

/**
 * 南门外的河滩/沼泽：一条走私小路从南门绕开路障，通到地图下缘。
 * 它不是大道：只有 2px 宽，两侧是水洼、芦苇和敌军的交叉火力。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
function drawSouthMarsh(ctx, t) {
  // 沼泽水洼/冻泥
  const patches = [
    [252, 188, 8, 4], [260, 195, 7, 3], [249, 203, 6, 3],
    [262, 210, 8, 4], [252, 218, 6, 3], [261, 226, 7, 3],
    [255, 233, 6, 2],
  ];
  for (let i = 0; i < patches.length; i += 1) {
    const [x, y, rx, ry] = patches[i];
    ctx.fillStyle = 'rgba(43, 55, 45, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(58, 82, 80, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x - 1, y - 1, rx * 0.55, ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(178, 190, 168, 0.18)';
    ctx.fillRect(Math.round(x - rx * 0.5), Math.round(y - ry), Math.round(rx), 1);
  }

  // 走私小路：窄、碎、绕开南门公路的路障
  const trail = [
    { x: 247, y: 180 }, { x: 252, y: 187 }, { x: 249, y: 194 },
    { x: 255, y: 201 }, { x: 252, y: 208 }, { x: 257, y: 215 },
    { x: 254, y: 222 }, { x: 258, y: 229 }, { x: 256, y: 236 },
  ];
  ctx.strokeStyle = 'rgba(72, 56, 36, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(178, 158, 118, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
  ctx.stroke();
  // 被踩塌的雪/碎石
  for (let i = 0; i < 6; i += 1) {
    const p = trail[1 + (i % (trail.length - 2))];
    fill(ctx, 'rgba(222, 214, 196, 0.35)', p.x - 3 + rand(i + 740) * 5, p.y + 1, 2, 1);
  }

  // 芦苇/枯草
  for (let i = 0; i < 22; i += 1) {
    const x = 247 + rand(i + 700) * 25;
    const y = 186 + rand(i + 720) * 48;
    const h = 1 + Math.floor(rand(i + 730) * 3);
    line(ctx, x, y, x + (rand(i + 735) > 0.5 ? 1 : -1), y - h, 'rgba(86, 99, 66, 0.62)', 1);
  }
  // 冰面反光
  for (let i = 0; i < 4; i += 1) {
    const x = 250 + rand(i + 760) * 16;
    const y = 190 + rand(i + 770) * 40;
    line(ctx, x, y, x + 3, y, `rgba(198, 220, 208, ${0.12 + Math.sin(t * 1.3 + i) * 0.04})`, 1);
  }
}

/**
 * 城外战场：北口阻援、南门沼泽、敌军围城工事、我军仓促防线。
 * 用旗子/帐篷/炮位/堑壕这类小体量道具讲态势，不再铺大色块控制区。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
function drawBattlefield(ctx, t) {
  const ENEMY = ENEMY_RED;
  const FRIENDLY = FRIENDLY_BLUE;

  // ---- 北面山口：援军在路北，敌军堵住山口和隧道 ----
  // 友军援军/后方营地
  drawTent(ctx, 232, 45, 'friendly');
  drawTent(ctx, 250, 45, 'friendly');
  drawUnitFlag(ctx, 246, 41, 7, t, FRIENDLY);
  drawCrates(ctx, 238, 50, 'friendly');
  // 东侧后方营地
  drawTent(ctx, 312, 62, 'friendly');
  drawTent(ctx, 324, 62, 'friendly');
  drawUnitFlag(ctx, 318, 58, 7, t, FRIENDLY);

  // 敌军山口阻援：路障、堑壕、炮位、帐篷、旗
  drawTrench(ctx, [
    { x: 228, y: 80 }, { x: 237, y: 77 }, { x: 246, y: 81 },
    { x: 255, y: 78 }, { x: 264, y: 82 }, { x: 273, y: 78 },
    { x: 282, y: 82 }, { x: 291, y: 78 }, { x: 300, y: 81 },
  ], 'enemy');
  drawCheckpoint(ctx, 241, 74, 'enemy');
  drawBunker(ctx, 268, 72, 'enemy');
  drawBunker(ctx, 292, 72, 'enemy');
  drawGunPit(ctx, 252, 78, Math.PI / 2, 'enemy');
  drawGunPit(ctx, 300, 78, Math.PI / 2, 'enemy');
  drawTent(ctx, 230, 68, 'enemy');
  drawTent(ctx, 258, 66, 'enemy');
  drawTent(ctx, 296, 68, 'enemy');
  drawUnitFlag(ctx, 246, 64, 7, t, ENEMY);
  drawUnitFlag(ctx, 290, 64, 7, t, ENEMY);

  // 山口到北门之间的弹坑
  for (const [x, y] of [[235, 86], [250, 88], [265, 86], [280, 89], [295, 87]]) {
    ctx.fillStyle = 'rgba(38, 28, 18, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.4, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 北门我军街垒
  drawTrench(ctx, [
    { x: 231, y: 92 }, { x: 237, y: 90 }, { x: 243, y: 93 },
    { x: 249, y: 90 }, { x: 255, y: 93 },
  ], 'friendly');
  drawUnitFlag(ctx, 250, 89, 7, t, FRIENDLY);

  // ---- 南门：我军仓促防线，敌军围城工事 ----
  // 南门两侧的浅壕/街垒（让开中间公路）
  drawTrench(ctx, [{ x: 224, y: 177 }, { x: 230, y: 175 }, { x: 236, y: 178 }, { x: 240, y: 176 }], 'friendly');
  drawTrench(ctx, [{ x: 250, y: 176 }, { x: 256, y: 178 }, { x: 262, y: 175 }, { x: 268, y: 178 }], 'friendly');
  drawUnitFlag(ctx, 228, 174, 7, t, FRIENDLY);
  drawUnitFlag(ctx, 262, 174, 7, t, FRIENDLY);

  // 敌军南线：西段
  drawTrench(ctx, [
    { x: 194, y: 196 }, { x: 202, y: 191 }, { x: 210, y: 196 },
    { x: 218, y: 192 }, { x: 226, y: 197 }, { x: 234, y: 193 },
  ], 'enemy');
  drawGunPit(ctx, 210, 201, -Math.PI / 2, 'enemy');
  drawTent(ctx, 204, 208, 'enemy');
  drawTent(ctx, 218, 210, 'enemy');
  drawUnitFlag(ctx, 200, 201, 8, t, ENEMY);

  // 敌军南线：东段
  drawTrench(ctx, [
    { x: 266, y: 195 }, { x: 274, y: 191 }, { x: 282, y: 196 },
    { x: 290, y: 192 }, { x: 298, y: 197 }, { x: 306, y: 193 },
    { x: 314, y: 197 },
  ], 'enemy');
  drawGunPit(ctx, 278, 202, -Math.PI / 2, 'enemy');
  drawGunPit(ctx, 312, 200, -Math.PI / 2, 'enemy');
  drawTent(ctx, 274, 210, 'enemy');
  drawTent(ctx, 292, 208, 'enemy');
  drawTent(ctx, 310, 212, 'enemy');
  drawUnitFlag(ctx, 286, 205, 8, t, ENEMY);
  drawUnitFlag(ctx, 318, 201, 8, t, ENEMY);

  // 敌军南线指挥所/补给堆
  drawBunker(ctx, 326, 184, 'enemy');
  drawUnitFlag(ctx, 330, 180, 9, t, ENEMY);
  drawCrates(ctx, 334, 176, 'enemy');
  drawCrates(ctx, 338, 178, 'enemy');

  // 南门公路上的敌军路障：主路被掐死，走私小路从旁边绕
  drawCheckpoint(ctx, 244, 194, 'enemy');
  drawCheckpoint(ctx, 244, 216, 'enemy');
  drawCheckpoint(ctx, 244, 232, 'enemy');
  drawCheckpoint(ctx, 258, 232, 'enemy');
  drawUnitFlag(ctx, 261, 228, 6, t, ENEMY);

  // 铁丝网
  drawWire(ctx, [{ x: 196, y: 188 }, { x: 232, y: 188 }]);
  drawWire(ctx, [{ x: 268, y: 188 }, { x: 320, y: 188 }]);

  // ---- 东线：车站、公路、围城工事 ----
  drawTrench(ctx, [
    { x: 330, y: 156 }, { x: 338, y: 152 }, { x: 346, y: 157 },
    { x: 354, y: 153 }, { x: 362, y: 158 },
  ], 'enemy');
  drawGunPit(ctx, 342, 164, -Math.PI / 2, 'enemy');
  drawTent(ctx, 350, 172, 'enemy');
  drawTent(ctx, 362, 178, 'enemy');
  drawUnitFlag(ctx, 346, 150, 8, t, ENEMY);
  drawCheckpoint(ctx, 368, 132, 'enemy');
  drawUnitFlag(ctx, 372, 128, 7, t, ENEMY);
  drawTent(ctx, 376, 136, 'enemy');
  drawWire(ctx, [{ x: 324, y: 122 }, { x: 342, y: 122 }]);

  // 东门我军街垒
  drawTrench(ctx, [{ x: 310, y: 128 }, { x: 314, y: 125 }, { x: 318, y: 129 }, { x: 322, y: 126 }], 'friendly');
  drawUnitFlag(ctx, 318, 126, 7, t, FRIENDLY);

  // 东线远端：通往最右缘友军据点的公路被敌军哨卡切断
  drawCheckpoint(ctx, 424, 132, 'enemy');
  drawUnitFlag(ctx, 428, 128, 7, t, ENEMY);

  // ---- 西线：桥被炸断，敌军在对岸 ----
  // 西门外我军后方营地
  drawTent(ctx, 140, 116, 'friendly');
  drawTent(ctx, 152, 116, 'friendly');
  drawUnitFlag(ctx, 146, 112, 7, t, FRIENDLY);
  // 西门我军街垒
  drawTrench(ctx, [{ x: 156, y: 128 }, { x: 160, y: 125 }, { x: 164, y: 129 }, { x: 168, y: 126 }], 'friendly');
  drawUnitFlag(ctx, 161, 126, 7, t, FRIENDLY);
  // 对岸敌军前哨
  drawTent(ctx, 88, 160, 'enemy');
  drawTent(ctx, 100, 168, 'enemy');
  drawGunPit(ctx, 104, 156, 0, 'enemy');
  drawUnitFlag(ctx, 94, 154, 8, t, ENEMY);
  drawCheckpoint(ctx, 98, 130, 'enemy');

  // ---- 城内：补给堆/军旗 ----
  drawCrates(ctx, 299, 156, 'friendly');
  drawCrates(ctx, 303, 158, 'friendly');
  drawUnitFlag(ctx, 300, 154, 6, t, FRIENDLY);

  // ---- 最右缘的友军小据点：彩蛋，不标名 ----
  drawEnclaveTown(ctx);

  // ---- 援军轴线：从路北营地向南，箭头终止在敌军山口路障 ----
  ctx.save();
  ctx.setLineDash([2, 2]);
  line(ctx, 241, 51, 241, 68, 'rgba(96, 190, 166, 0.78)', 1);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(96, 190, 166, 0.85)';
  ctx.beginPath();
  ctx.moveTo(241, 71);
  ctx.lineTo(238, 66);
  ctx.lineTo(244, 66);
  ctx.closePath();
  ctx.fill();
  // 敌军封口
  line(ctx, 235, 71, 247, 71, 'rgba(143, 47, 39, 0.95)', 2);
  line(ctx, 237, 67, 245, 74, 'rgba(143, 47, 39, 0.7)', 1);
  line(ctx, 245, 67, 237, 74, 'rgba(143, 47, 39, 0.7)', 1);
  ctx.restore();
}

/** 小帐篷：敌军棕灰，友军青灰；带雪线。 */
function drawTent(ctx, x, y, side = 'enemy') {
  const cloth = side === 'friendly' ? 'rgba(84, 100, 88, 0.96)' : 'rgba(74, 62, 47, 0.96)';
  const edge = side === 'friendly' ? 'rgba(48, 66, 58, 0.92)' : 'rgba(43, 34, 25, 0.92)';
  fill(ctx, 'rgba(22, 15, 9, 0.32)', x + 1, y + 4, 7, 1);
  poly(ctx, [
    { x, y: y + 4 }, { x: x + 3.5, y: y - 2 }, { x: x + 7, y: y + 4 },
  ], cloth, edge, 1);
  line(ctx, x + 1.2, y + 3, x + 3.5, y - 1, 'rgba(230, 223, 205, 0.38)', 1);
  fill(ctx, 'rgba(18, 12, 8, 0.85)', x + 3, y + 3, 2, 1);
}

/** 炮位：沙袋圈 + 一根炮管。angle 是炮口方向。 */
function drawGunPit(ctx, x, y, angle = 0, side = 'enemy') {
  const ring = side === 'friendly' ? 'rgba(96, 108, 92, 0.95)' : 'rgba(112, 96, 67, 0.95)';
  ctx.fillStyle = 'rgba(24, 16, 9, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 2, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.ellipse(x, y, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = side === 'friendly' ? 'rgba(48, 72, 64, 0.8)' : 'rgba(68, 45, 30, 0.85)';
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    fill(ctx, 'rgba(166, 146, 108, 0.82)', x + Math.cos(a) * 3.1 - 0.5, y + Math.sin(a) * 1.6 - 0.5, 1, 1);
  }
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  line(ctx, x, y, x + dx * 7, y + dy * 7, 'rgba(48, 38, 26, 0.95)', 1.5);
  fill(ctx, 'rgba(22, 15, 9, 0.9)', x + dx * 7 - 1, y + dy * 7 - 1, 2, 2);
}

/** 沙袋掩体/地堡。 */
function drawBunker(ctx, x, y, side = 'enemy') {
  const body = side === 'friendly' ? 'rgba(88, 98, 82, 0.96)' : 'rgba(82, 68, 50, 0.96)';
  fill(ctx, 'rgba(22, 15, 9, 0.35)', x + 1, y + 3, 7, 2);
  fill(ctx, body, x, y, 7, 4);
  fill(ctx, 'rgba(16, 11, 7, 0.92)', x + 1, y + 1, 5, 1);
  fill(ctx, 'rgba(190, 174, 138, 0.42)', x, y, 7, 1);
}

/** 堑壕：深色折线 + 沙袋点。 */
function drawTrench(ctx, pts, side = 'enemy') {
  const color = side === 'friendly' ? 'rgba(52, 72, 64, 0.92)' : 'rgba(58, 42, 28, 0.94)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = 1; d < len; d += 4) {
      const x = a.x + ((b.x - a.x) * d) / len;
      const y = a.y + ((b.y - a.y) * d) / len;
      fill(ctx, 'rgba(156, 136, 100, 0.7)', x - 0.5, y - 1.5, 1, 1);
    }
  }
}

/** 铁丝网：细虚线 + 短刺。 */
function drawWire(ctx, pts) {
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    line(ctx, a.x, a.y, b.x, b.y, 'rgba(52, 40, 27, 0.62)', 1, [1, 1]);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = 2; d < len; d += 7) {
      const x = a.x + ((b.x - a.x) * d) / len;
      const y = a.y + ((b.y - a.y) * d) / len;
      line(ctx, x - 1, y - 1, x + 1, y + 1, 'rgba(62, 48, 32, 0.55)', 1);
      line(ctx, x - 1, y + 1, x + 1, y - 1, 'rgba(62, 48, 32, 0.55)', 1);
    }
  }
}

/** 补给箱。 */
function drawCrates(ctx, x, y, side = 'enemy') {
  const c = side === 'friendly' ? 'rgba(106, 106, 82, 0.95)' : 'rgba(104, 84, 58, 0.95)';
  fill(ctx, 'rgba(22, 15, 9, 0.32)', x + 1, y + 2, 7, 3);
  fill(ctx, c, x, y, 3, 2);
  fill(ctx, c, x + 3, y + 1, 3, 2);
  fill(ctx, c, x + 1, y + 3, 3, 2);
  fill(ctx, 'rgba(206, 190, 156, 0.45)', x, y, 3, 1);
}

/** 路障/哨卡：横杆 + 小旗。 */
function drawCheckpoint(ctx, x, y, side = 'enemy') {
  const cloth = side === 'friendly' ? FRIENDLY_BLUE : 'rgba(143, 47, 39, 0.95)';
  line(ctx, x - 4, y + 2, x + 4, y + 2, 'rgba(46, 34, 21, 0.95)', 2);
  fill(ctx, 'rgba(200, 182, 144, 0.92)', x - 4, y + 2, 2, 1);
  fill(ctx, 'rgba(200, 182, 144, 0.92)', x + 2, y + 2, 2, 1);
  line(ctx, x - 4, y - 1, x - 4, y + 2, 'rgba(50, 36, 22, 0.9)', 1);
  fill(ctx, cloth, x - 3, y - 1, 4, 2);
}

/** 小旗：沿用城旗的画法，给城外据点一个颜色身份。 */
function drawUnitFlag(ctx, x, y, poleH, t, color) {
  drawFlag(ctx, x, y, poleH, t, color);
}

/** 地图最右缘的友军小据点：两间屋、一段土围、一面小旗。 */
function drawEnclaveTown(ctx) {
  poly(ctx, [
    { x: 437, y: 109 }, { x: 440, y: 106 }, { x: 443, y: 109 },
    { x: 443, y: 112 }, { x: 437, y: 112 },
  ], 'rgba(96, 78, 54, 0.92)');
  poly(ctx, [
    { x: 439, y: 114 }, { x: 442, y: 111 }, { x: 445, y: 114 },
    { x: 445, y: 117 }, { x: 439, y: 117 },
  ], 'rgba(72, 58, 42, 0.92)');
  line(ctx, 441, 106, 441, 101, 'rgba(60, 44, 28, 0.9)', 1);
  poly(ctx, [
    { x: 442, y: 101 }, { x: 447, y: 102 }, { x: 446, y: 105 }, { x: 442, y: 104 },
  ], FRIENDLY_BLUE);
  ctx.strokeStyle = 'rgba(90, 72, 50, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(436, 110);
  ctx.lineTo(436, 117);
  ctx.stroke();
}

/** 城市：抬起的台地、城墙、城门、屋顶、河/铁路、指挥旗。 */
function drawCity(ctx, t) {
  // 城市的落影：光源在左上，影子拖向右下
  const softShadow = WALL.map((p) => ({ x: p.x + 9, y: p.y + 10 }));
  poly(ctx, softShadow, 'rgba(22, 15, 9, 0.16)', null);
  const shadow = WALL.map((p) => ({ x: p.x + 4, y: p.y + 5 }));
  poly(ctx, shadow, 'rgba(25, 17, 10, 0.46)', null);

  // 台地侧面/顶面
  const side = WALL.map((p) => ({ x: p.x + 2, y: p.y + 3 }));
  poly(ctx, side, '#4e4334', null);
  poly(ctx, WALL, '#7a6c55', 'rgba(40, 32, 23, 0.92)', 1);

  // 台地细纹
  for (let i = 0; i < 46; i += 1) {
    const x = 174 + rand(i + 40) * 128;
    const y = 108 + rand(i + 60) * 54;
    ctx.fillStyle = `rgba(62, 49, 34, ${0.08 + rand(i) * 0.08})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  // 城内主街（压实的沙土，不是白线）
  fill(ctx, 'rgba(164, 147, 113, 0.9)', 238, 100, 4, 68);
  fill(ctx, 'rgba(164, 147, 113, 0.9)', 174, 130, 132, 4);
  fill(ctx, 'rgba(61, 47, 31, 0.4)', 238, 100, 1, 68);
  fill(ctx, 'rgba(61, 47, 31, 0.4)', 174, 130, 132, 1);

  // 城内河
  ctx.strokeStyle = '#514331';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(190, 98);
  ctx.bezierCurveTo(205, 110, 204, 128, 198, 144);
  ctx.bezierCurveTo(195, 154, 196, 162, 200, 170);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(75, 108, 111, 0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(190, 98);
  ctx.bezierCurveTo(205, 110, 204, 128, 198, 144);
  ctx.bezierCurveTo(195, 154, 196, 162, 200, 170);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(167, 194, 190, 0.46)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(191, 98);
  ctx.bezierCurveTo(204, 110, 203, 128, 197, 144);
  ctx.stroke();

  // 主街跨内河的小桥
  line(ctx, 193, 130, 207, 134, 'rgba(61, 44, 28, 0.8)', 4);
  line(ctx, 194, 129, 206, 133, 'rgba(205, 178, 128, 0.9)', 2);
  line(ctx, 194, 132, 206, 136, 'rgba(70, 52, 32, 0.65)', 1);

  // 东门内的调车场：正线和东站都在城外，城里只剩这条岔线。
  const yardRail = (x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const nx = -dy / len;
    const ny = dx / len;
    line(ctx, x1, y1, x2, y2, 'rgba(65, 49, 31, 0.72)', 4);
    line(ctx, x1, y1, x2, y2, 'rgba(76, 50, 24, 0.95)', 1);
    line(ctx, x1 - nx * 1.2, y1 - ny * 1.2, x2 - nx * 1.2, y2 - ny * 1.2, 'rgba(222, 187, 112, 0.5)', 1);
    for (let d = 2; d < len; d += 6) {
      const cx = x1 + (dx * d) / len;
      const cy = y1 + (dy * d) / len;
      line(ctx, cx - nx * 2.5, cy - ny * 2.5, cx + nx * 2.5, cy + ny * 2.5, 'rgba(72, 50, 29, 0.62)', 1);
    }
  };
  // 东门 → 调车场
  yardRail(316, 132, 306, 136);
  yardRail(306, 136, 296, 142);
  yardRail(296, 142, 296, 146);
  // 调车场：两条短轨
  yardRail(292, 146, 310, 146);
  yardRail(292, 152, 310, 152);
  yardRail(296, 146, 296, 152);
  // 货棚
  building(ctx, 304, 140, 6, 4, 2, '#5f4231', '#3f2c20', { snow: true });

  // 城内建筑：高密度小屋顶，避开河、铁路、主街、铜牌和中央空地。
  // 城市要读成“挤满人的城”，不是墙里摆着几座模型。
  const roofs = [ROOF_TILE, ROOF_SLATE, ROOF_THATCH, '#6a4b35', '#84533b'];
  const sides = ['rgba(62, 43, 29, 0.92)', 'rgba(55, 38, 25, 0.92)', 'rgba(70, 48, 32, 0.9)'];
  let bi = 0;
  for (let row = 0; row < 11; row += 1) {
    const by = 101 + row * 6;
    for (let col = 0; col < 18; col += 1) {
      const bx = 170 + col * 8;
      // 河
      if (bx >= 194 && bx <= 208) continue;
      // 南北主街
      if (bx >= 233 && bx <= 245) continue;
      // 东西主街
      if (by >= 128 && by <= 134) continue;
      // 中央指挥所/城堡
      if (bx >= 208 && bx <= 250 && by >= 136 && by <= 156) continue;
      // 机车厂与东门内的调车场
      if (bx >= 264 && by >= 136 && by <= 160) continue;
      if (bx > 302) continue;
      if (rand(bi + 40) > 0.9) { bi += 1; continue; }

      const jx = bx + Math.round(rand(bi + 60) * 3) - 1;
      const jy = by + Math.round(rand(bi + 80) * 2) - 1;
      const w = 5 + Math.floor(rand(bi + 100) * 4);
      const h = 4 + Math.floor(rand(bi + 120) * 3);
      const height = 1 + Math.floor(rand(bi + 140) * 3);
      if (jx + w > 306 || jy + h > 164) { bi += 1; continue; }
      const roof = roofs[Math.floor(rand(bi + 160) * roofs.length)];
      building(ctx, jx, jy, w, h, height, roof, sides[bi % sides.length], {
        snow: true,
        gable: rand(bi + 180) > 0.5,
        windows: true,
        sideDark: 'rgba(38, 26, 16, 0.9)',
      });
      bi += 1;
    }
  }

  // 地标：钟楼与医院，打断重复的小屋顶轮廓
  building(ctx, 298, 108, 8, 8, 6, ROOF_SLATE, '#5a4532', {
    snow: true, windows: true, sideDark: 'rgba(36, 25, 16, 0.92)',
  });
  ctx.fillStyle = ROOF_SLATE;
  ctx.beginPath();
  ctx.moveTo(298, 104);
  ctx.lineTo(302, 94);
  ctx.lineTo(306, 104);
  ctx.closePath();
  ctx.fill();
  line(ctx, 302, 94, 302, 90, 'rgba(52, 37, 22, 0.9)', 1);
  fill(ctx, 'rgba(224, 217, 199, 0.82)', 300, 112, 4, 3);
  ctx.fillStyle = 'rgba(54, 42, 29, 0.9)';
  ctx.fillRect(301, 113, 1, 1);
  ctx.fillRect(302, 113, 1, 1);

  building(ctx, 174, 142, 11, 7, 4, '#776a52', '#5b4b38', {
    snow: true, windows: true, sideDark: 'rgba(42, 30, 20, 0.9)',
  });
  fill(ctx, 'rgba(224, 217, 199, 0.9)', 178, 138, 4, 4);
  fill(ctx, 'rgba(143, 47, 39, 0.95)', 179, 139, 2, 1);
  fill(ctx, 'rgba(143, 47, 39, 0.95)', 180, 138, 1, 3);

  // 城门外的小聚落，避免城市像孤岛
  for (const [x, y, w, h, hgt, roof] of [
    [250, 84, 6, 5, 2, ROOF_TILE], [258, 88, 5, 4, 1, ROOF_THATCH],
    [232, 84, 5, 4, 2, ROOF_SLATE], [148, 116, 6, 5, 2, ROOF_TILE],
    [143, 128, 5, 4, 1, ROOF_THATCH], [150, 140, 6, 5, 2, ROOF_SLATE],
    [326, 112, 6, 5, 2, ROOF_TILE], [330, 124, 5, 4, 1, ROOF_THATCH],
    [324, 156, 6, 5, 2, ROOF_SLATE],
  ]) {
    building(ctx, x, y, w, h, hgt, roof, 'rgba(68, 46, 30, 0.78)', {
      snow: true,
      gable: true,
      windows: true,
      sideDark: 'rgba(40, 27, 17, 0.85)',
    });
  }

  // 中央城堡：主楼 + 塔楼 + 尖顶，给城市一个真正的视觉重心
  building(ctx, 214, 140, 18, 10, 6, ROOF_SLATE, '#4b3a2b', {
    snow: true,
    gable: true,
    windows: true,
    chimney: true,
    sideDark: 'rgba(34, 24, 16, 0.94)',
  });
  building(ctx, 218, 134, 8, 8, 9, ROOF_SLATE, '#443528', {
    snow: true,
    gable: true,
    windows: true,
    sideDark: 'rgba(30, 21, 14, 0.95)',
  });
  ctx.fillStyle = ROOF_SLATE;
  ctx.beginPath();
  ctx.moveTo(218, 126);
  ctx.lineTo(222, 116);
  ctx.lineTo(226, 126);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(226, 218, 198, 0.38)';
  ctx.fillRect(221, 120, 1, 5);

  // 城内树/院子
  for (const [tx, ty] of [[188, 126], [212, 148], [260, 128], [298, 130], [184, 152], [300, 156], [214, 104], [252, 104], [288, 108], [258, 158]]) {
    cityTree(ctx, tx, ty);
  }

  // 机车厂/烟囱
  building(ctx, 268, 144, 18, 9, 3, '#5f4231', '#3f2c20', { snow: true, chimney: true });
  const smoke = 0.10 + Math.sin(t * 1.2) * 0.03;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = `rgba(204, 198, 179, ${smoke - i * 0.018})`;
    ctx.fillRect(284 + i * 2, 138 - i * 4, 2 + i, 1);
  }

  // 城墙：真正的石墙厚度、墙顶、垛口和雪
  ctx.save();
  ctx.translate(2, 3);
  ctx.strokeStyle = 'rgba(32, 23, 15, 0.54)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(WALL[0].x, WALL[0].y);
  for (let i = 1; i < WALL.length; i += 1) ctx.lineTo(WALL[i].x, WALL[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(42, 33, 23, 0.98)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(WALL[0].x, WALL[0].y);
  for (let i = 1; i < WALL.length; i += 1) ctx.lineTo(WALL[i].x, WALL[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = WALL_SIDE;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = WALL_TOP;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  strokeTop(ctx, WALL, WALL_LIGHT, 1);

  // 垛口/石缝/雪：短线段，不画成花边
  for (let i = 0; i < WALL.length; i += 1) {
    const a = WALL[i];
    const b = WALL[(i + 1) % WALL.length];
    const steps = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 6);
    for (let s = 1; s < steps; s += 1) {
      const x = a.x + ((b.x - a.x) * s) / steps;
      const y = a.y + ((b.y - a.y) * s) / steps;
      if (s % 2 === 0) {
        ctx.fillStyle = 'rgba(52, 43, 33, 0.85)';
        ctx.fillRect(Math.round(x), Math.round(y + 2), 2, 1);
      }
      if (s % 3 === 0) {
        ctx.fillStyle = 'rgba(224, 216, 198, 0.40)';
        ctx.fillRect(Math.round(x), Math.round(y - 1), 2, 1);
      }
    }
  }

  // 角楼/城楼
  for (const idx of [1, 2, 4, 6, 8]) {
    const p = WALL[idx];
    building(ctx, p.x - 3, p.y - 3, 7, 7, 4, '#70472f', '#4a3122', {
      snow: true,
      gable: true,
      windows: true,
      sideDark: 'rgba(42, 28, 17, 0.9)',
    });
  }

  // 四门
  gate(ctx, 241, 95, 'n');
  gate(ctx, 245, 170, 's');
  gate(ctx, 316, 132, 'e');
  gate(ctx, 164, 132, 'w');

  // 指挥旗：我方城，用青绿，和地图上的敌军红分开
  drawFlag(ctx, 222, 116, 9, t, FRIENDLY_BLUE);
}

/** @param {CanvasRenderingContext2D} ctx */
function gate(ctx, x, y, dir) {
  const vertical = dir === 'n' || dir === 's';
  if (vertical) {
    fill(ctx, '#2b1c12', x - 5, y - 2, 10, 5);
    fill(ctx, '#080504', x - 3, y - 1, 6, 3);
    building(ctx, x - 7, y - 5, 4, 4, 2, '#70472f', '#4a3122', { snow: true });
    building(ctx, x + 3, y - 5, 4, 4, 2, '#70472f', '#4a3122', { snow: true });
  } else {
    fill(ctx, '#2b1c12', x - 2, y - 5, 5, 10);
    fill(ctx, '#080504', x - 1, y - 3, 3, 6);
    building(ctx, x - 5, y - 7, 4, 4, 2, '#70472f', '#4a3122', { snow: true });
    building(ctx, x - 5, y + 3, 4, 4, 2, '#70472f', '#4a3122', { snow: true });
  }
}

/** 红布小旗，带一点飘动。 */
function drawFlag(ctx, x, y, poleH, t, color) {
  ctx.fillStyle = 'rgba(28, 18, 10, 0.35)';
  ctx.fillRect(x + 2, y + 2, 2, poleH + 2);
  line(ctx, x, y + poleH, x, y, 'rgba(52, 37, 22, 0.9)', 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 1, y);
  ctx.lineTo(x + 10 + Math.sin(t * 3) * 1.2, y + 2);
  ctx.lineTo(x + 9 + Math.sin(t * 3 + 1) * 1.5, y + 6);
  ctx.lineTo(x + 1, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(238, 180, 90, 0.35)';
  ctx.fillRect(x + 2, y + 1, 4, 1);
}

/** 南面敌军距离尺 + 红旗。showTag=false 时只留尺和旗，给防守 UI 让位。 */
function drawSouthRuler(ctx, t, threat, showTag = true) {
  const x = 244;
  const y0 = 172;
  const y1 = 224;
  const maxKm = 15;

  // 黄铜尺槽
  line(ctx, x, y0, x, y1, 'rgba(55, 40, 23, 0.65)', 6);
  line(ctx, x, y0, x, y1, BRASS, 3);
  line(ctx, x - 1, y0, x - 1, y1, BRASS_LIGHT, 1);
  for (let km = 5; km <= maxKm; km += 5) {
    const y = y0 + (km / maxKm) * (y1 - y0);
    line(ctx, x - 5, y, x + 5, y, 'rgba(56, 38, 19, 0.9)', 1);
    sandText(ctx, km === maxKm ? `${km} 公里` : String(km), x - 8, y - 3, '#3e2c19', FONT_TAG, 'right');
  }

  const km = typeof threat.south === 'number' ? Math.max(0, Math.min(maxKm, threat.south)) : null;
  if (km !== null) {
    const y = y0 + (km / maxKm) * (y1 - y0);
    const pulse = 0.82 + Math.sin(t * 2.6) * 0.12;
    // 旗杆/红旗
    ctx.fillStyle = 'rgba(24, 16, 9, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 2, 6, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    line(ctx, x, y, x, y - 10, 'rgba(52, 37, 22, 0.95)', 1);
    ctx.fillStyle = `rgba(143, 47, 39, ${pulse})`;
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 10);
    ctx.lineTo(x + 11 + Math.sin(t * 3.2) * 1.4, y - 8);
    ctx.lineTo(x + 9 + Math.sin(t * 3.2 + 1) * 1.8, y - 3);
    ctx.lineTo(x + 1, y - 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 22, 16, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(240, 183, 92, 0.42)';
    ctx.fillRect(x + 2, y - 9, 5, 1);

    if (showTag) tinyTag(ctx, `南境 ${km} 公里`, x + 11, y - 8, x + 2, y - 4, RED, true);
    drawEnemyOutpost(ctx, x + 9, y + 7);
  } else {
    sandText(ctx, '南境方向', x + 8, y1 - 5, 'rgba(143, 47, 39, 0.8)', FONT_TAG, 'left');
  }
}

/** 距离尺旁边的敌军前哨：几顶小帐和一堆火。 */
function drawEnemyOutpost(ctx, x, y) {
  for (let i = 0; i < 3; i += 1) {
    const tx = x + i * 7;
    const ty = y + (i % 2) * 2;
    ctx.fillStyle = 'rgba(22, 15, 9, 0.4)';
    ctx.fillRect(tx + 1, ty + 4, 6, 1);
    ctx.fillStyle = '#4a4031';
    ctx.beginPath();
    ctx.moveTo(tx, ty + 4);
    ctx.lineTo(tx + 3, ty - 1);
    ctx.lineTo(tx + 6, ty + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(222, 214, 196, 0.4)';
    ctx.fillRect(tx + 1, ty + 1, 4, 1);
    ctx.fillStyle = '#241b12';
    ctx.fillRect(tx + 2, ty + 3, 2, 1);
  }
  ctx.fillStyle = 'rgba(232, 157, 68, 0.85)';
  ctx.fillRect(x + 11, y + 7, 1, 1);
  ctx.fillStyle = 'rgba(232, 157, 68, 0.3)';
  ctx.fillRect(x + 10, y + 6, 3, 1);
}

/**
 * 左下角的小提示：蓝旗我方，红旗敌方。
 * 只做一张压在沙盘边上的小卡，不挡城，也不做成大图例。
 * @param {CanvasRenderingContext2D} ctx
 */
function drawFlagLegend(ctx) {
  const x = 36;
  const y = 201;
  const w = 72;
  const h = 26;
  ctx.fillStyle = 'rgba(17, 12, 8, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(196, 158, 98, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  const rows = [
    { color: FRIENDLY_BLUE, label: '蓝旗 我方' },
    { color: ENEMY_RED, label: '红旗 敌方' },
  ];
  for (let i = 0; i < rows.length; i += 1) {
    const ry = y + 4 + i * 11;
    line(ctx, x + 6, ry, x + 6, ry + 7, 'rgba(52, 37, 22, 0.9)', 1);
    fill(ctx, rows[i].color, x + 7, ry, 5, 3);
    fill(ctx, 'rgba(255, 255, 255, 0.22)', x + 7, ry, 5, 1);
    text(ctx, rows[i].label, x + 15, ry, 'rgba(238, 224, 192, 0.96)', FONT_SMALL, 'left');
  }
}

/** 固定地名：直接刻在沙盘上，细线连到铜钉，不再贴大纸签。 */
function drawLabels(ctx, day, siegeDay, daysToThaw, showText = true) {
  if (showText) {
    etchedLabel(ctx, '北隧道', 300, 52, 282, 68);
    etchedLabel(ctx, '白河水库', 44, 124, 84, 104);
    etchedLabel(ctx, '南门', 263, 164, 245, 168);
    etchedLabel(ctx, '机车厂', 312, 142, 292, 148);
    lightText(ctx, '朔京方向', 306, 38, '#e6dcc3', FONT_TAG, 'left');
    drawTitleCard(ctx, day, siegeDay, daysToThaw);
  }

  drawCompass(ctx);
}

/** 沙盘上的小纸签：8px 正文、细线、铜钉，压低存在感。 */
function tinyTag(ctx, label, x, y, targetX, targetY, color = INK, strong = false) {
  ctx.font = FONT_TAG;
  const w = Math.ceil(ctx.measureText(label).width) + 8;
  const h = 16;
  // 线/钉子
  line(ctx, targetX, targetY, x + 2, y + 2, strong ? 'rgba(118, 37, 29, 0.72)' : 'rgba(58, 42, 26, 0.55)', 1);
  ctx.fillStyle = 'rgba(67, 48, 27, 0.95)';
  ctx.fillRect(Math.round(targetX) - 1, Math.round(targetY) - 1, 2, 2);
  ctx.fillStyle = 'rgba(225, 192, 124, 0.9)';
  ctx.fillRect(Math.round(targetX), Math.round(targetY), 1, 1);
  // 纸签
  ctx.fillStyle = 'rgba(24, 15, 8, 0.28)';
  ctx.fillRect(Math.round(x + 1), Math.round(y + 1), w, h);
  ctx.fillStyle = strong ? '#eadab8' : '#e2d3b1';
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
  ctx.strokeStyle = strong ? 'rgba(143, 47, 39, 0.95)' : 'rgba(49, 36, 22, 0.9)';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(255, 246, 218, 0.2)';
  ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, w - 2, 1);
  text(ctx, label, x + 4, y + 3, color, FONT_TAG, 'left');
  ctx.fillStyle = 'rgba(100, 70, 34, 0.9)';
  ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
}

function etchedLabel(ctx, label, x, y, targetX, targetY, color = INK) {
  tinyTag(ctx, label, x, y, targetX, targetY, color);
}

/** 左上角的纸质军情卡。 */
function drawTitleCard(ctx, day, siegeDay, daysToThaw) {
  const x = 40;
  const y = 38;
  const w = 128;
  const h = 60;
  ctx.fillStyle = 'rgba(24, 15, 8, 0.42)';
  ctx.fillRect(x + 2, y + 2, w, h);
  fill(ctx, PAPER, x, y, w, h);
  ctx.strokeStyle = 'rgba(61, 45, 27, 0.9)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  fill(ctx, 'rgba(143, 47, 39, 0.72)', x + 7, y + 5, w - 14, 1);
  text(ctx, '北岭城防沙盘', x + 8, y + 6, INK, FONT_TITLE, 'left');
  text(ctx, `第 ${day} 天`, x + 8, y + 20, RED, FONT_TITLE, 'left');
  text(ctx, `围城第 ${siegeDay} 天`, x + 8, y + 35, INK_SOFT, FONT_SMALL, 'left');
  text(ctx, `解冻 ${daysToThaw} 天`, x + 8, y + 46, INK_SOFT, FONT_SMALL, 'left');
  // 纸卡上的铜钉
  ctx.fillStyle = 'rgba(100, 71, 35, 0.9)';
  ctx.fillRect(x + 2, y + 2, 3, 3);
  ctx.fillStyle = 'rgba(244, 213, 147, 0.9)';
  ctx.fillRect(x + 3, y + 3, 1, 1);
}

/** 黄铜罗盘。 */
function drawCompass(ctx) {
  const cx = 414;
  const cy = 66;
  ctx.fillStyle = 'rgba(25, 16, 9, 0.38)';
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 2, 18, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - 18, cy - 18, cx + 18, cy + 18);
  g.addColorStop(0, BRASS_LIGHT);
  g.addColorStop(0.5, BRASS);
  g.addColorStop(1, BRASS_DARK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(53, 37, 19, 0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(36, 24, 13, 0.94)';
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 11 : 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    const a2 = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 2;
    const r2 = i % 2 === 0 ? 4 : 3;
    ctx.lineTo(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx - 2, cy);
  ctx.lineTo(cx + 2, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = BRASS_LIGHT;
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '北', cx, cy - 28, '#3b2b1a', FONT_TAG, 'center');
}

/**
 * 地形先压暗，再把城市画在上面。
 * 这样城市不会和沙盘边缘一起被压灰，灯光才有焦点。
 */
function drawTerrainShade(ctx) {
  ctx.fillStyle = 'rgba(18, 22, 27, 0.05)';
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  const shade = ctx.createRadialGradient(240, 128, 60, 240, 128, 255);
  shade.addColorStop(0, 'rgba(14, 18, 24, 0)');
  shade.addColorStop(0.42, 'rgba(10, 14, 20, 0.04)');
  shade.addColorStop(0.72, 'rgba(6, 9, 14, 0.17)');
  shade.addColorStop(1, 'rgba(3, 5, 9, 0.36)');
  ctx.fillStyle = shade;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
}

/** 台灯的暖色光池，只提亮城市中心。 */
function drawWarmLight(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(240, 126, 8, 240, 126, 176);
  warm.addColorStop(0, 'rgba(255, 177, 86, 0.12)');
  warm.addColorStop(0.46, 'rgba(224, 137, 55, 0.04)');
  warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  ctx.restore();
}

/** 放在沙盘右下角的黄铜放大镜，作为实体道具压住画面。 */
function drawMagnifier(ctx) {
  const cx = 402;
  const cy = 204;
  const r = 20;

  // 投影
  ctx.fillStyle = 'rgba(8, 5, 3, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 6, r + 4, r + 2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  line(ctx, cx + 13, cy + 15, 440, 246, 'rgba(8, 5, 3, 0.34)', 8);

  // 木柄 + 黄铜箍
  line(ctx, cx + 13, cy + 15, 438, 242, '#2e1d12', 7);
  line(ctx, cx + 13, cy + 13, 436, 240, '#6b4630', 5);
  line(ctx, cx + 12, cy + 12, 434, 238, 'rgba(207, 167, 103, 0.32)', 1);
  ctx.fillStyle = BRASS_DARK;
  ctx.beginPath();
  ctx.arc(cx + 14, cy + 14, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRASS_LIGHT;
  ctx.fillRect(cx + 12, cy + 12, 2, 1);

  // 镜片
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(120, 150, 150, 0.10)';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const glint = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  glint.addColorStop(0, 'rgba(226, 239, 231, 0.24)');
  glint.addColorStop(0.45, 'rgba(226, 239, 231, 0.03)');
  glint.addColorStop(1, 'rgba(10, 18, 20, 0.12)');
  ctx.fillStyle = glint;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(230, 243, 235, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 5, r - 7, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();

  // 黄铜镜圈
  ctx.strokeStyle = 'rgba(38, 26, 13, 0.9)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, BRASS_LIGHT);
  rim.addColorStop(0.45, BRASS);
  rim.addColorStop(1, BRASS_DARK);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
}

/** 木框护角、内沿高光和桌面光。 */
function drawFrameDetails(ctx) {
  // 内沿阴影，压住沙盘边缘
  const inner = ctx.createLinearGradient(0, MAP.y, 0, MAP.y + 10);
  inner.addColorStop(0, 'rgba(8, 5, 3, 0.55)');
  inner.addColorStop(1, 'rgba(8, 5, 3, 0)');
  ctx.fillStyle = inner;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, 10);

  // 四角黄铜护片
  for (const [x, y, sx, sy] of [[14, 16, 1, 1], [450, 16, -1, 1], [14, 234, 1, -1], [450, 234, -1, -1]]) {
    const g = ctx.createLinearGradient(x, y, x + sx * 22, y + sy * 22);
    g.addColorStop(0, BRASS_LIGHT);
    g.addColorStop(1, BRASS_DARK);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sx * 22, y);
    ctx.lineTo(x + sx * 22, y + sy * 7);
    ctx.lineTo(x + sx * 7, y + sy * 7);
    ctx.lineTo(x + sx * 7, y + sy * 22);
    ctx.lineTo(x, y + sy * 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(45, 28, 12, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(55, 36, 17, 0.9)';
    ctx.beginPath();
    ctx.arc(x + sx * 4, y + sy * 4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 暖光/暗角/灰尘。 */
function drawLighting(ctx, t) {
  const vig = ctx.createRadialGradient(240, 126, 138, 240, 126, 310);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.72, 'rgba(0, 0, 0, 0.04)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 480, 270);

  for (let i = 0; i < 12; i += 1) {
    const x = 30 + rand(i + 80) * 420;
    const y = 34 + ((rand(i + 120) * 202 + t * (1.1 + rand(i) * 1.6)) % 202);
    ctx.fillStyle = `rgba(255, 236, 190, ${0.035 + rand(i + 4) * 0.06})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
}

