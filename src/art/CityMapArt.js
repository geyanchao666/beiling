// @ts-check

/**
 * 每回合开局的军情图。480×270，纸面手工地图风格。
 * 城市在中间，四周留出敌军距离标记的位置；第 2 天只画南面 6 km 的南境前锋。
 * 美术仍是程序化占位，但线条、地形、城墙、铁路、河流、标注都按最终信息层级画。
 */

const FONT_16 = '16px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const INK = '#2a241b';
const INK_SOFT = '#5f5544';
const PAPER = '#c9bea0';
const PAPER_LIGHT = '#d8cfb4';
const PAPER_DARK = '#b3a786';
const RED = '#8f2f27';
const BLUE = '#4f6f79';
const GREEN = '#4f5a3a';
const GOLD = '#a8844a';

const MAP_X = 10;
const MAP_Y = 8;
const MAP_W = 460;
const MAP_H = 242;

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
function text(ctx, value, x, y, color, font = FONT_8, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** 纸底色的描边，保证小字压在地形上也读得清。 */
function haloText(ctx, value, x, y, color = INK, font = FONT_8, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(201, 190, 160, 0.92)';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) {
    ctx.fillText(value, Math.round(x + dx), Math.round(y + dy));
  }
  ctx.fillStyle = color;
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** @param {CanvasRenderingContext2D} ctx */
function leader(ctx, x1, y1, x2, y2) {
  line(ctx, x1, y1, x2, y2, 'rgba(70, 60, 45, 0.55)', 1, [2, 2]);
  ctx.fillStyle = INK_SOFT;
  ctx.beginPath();
  ctx.arc(x2, y2, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{
 *   day?: number,
 *   siegeDay?: number,
 *   daysToThaw?: number,
 *   threat?: { south?: number | null, north?: number | null, east?: number | null, west?: number | null },
 * }} [opts]
 */
export function drawCityMap(ctx, t, opts = {}) {
  const day = opts.day ?? 1;
  const siegeDay = opts.siegeDay ?? 16 + day;
  const daysToThaw = opts.daysToThaw ?? 15 - day;
  const threat = opts.threat ?? { south: 6 };

  fill(ctx, '#07090a', 0, 0, 480, 270);

  // 桌面/灯下的纸
  const desk = ctx.createRadialGradient(190, 80, 40, 190, 80, 340);
  desk.addColorStop(0, 'rgba(50, 38, 24, 0.45)');
  desk.addColorStop(1, 'rgba(4, 6, 8, 0.9)');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, 480, 270);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(MAP_X + 4, MAP_Y + 4, MAP_W, MAP_H);
  fill(ctx, PAPER, MAP_X, MAP_Y, MAP_W, MAP_H);

  drawPaperTexture(ctx);
  drawTerrain(ctx);
  drawRiver(ctx);
  drawRail(ctx);
  drawRoads(ctx);
  drawCity(ctx, t);
  drawThreat(ctx, t, threat);
  drawLabels(ctx);
  drawFrame(ctx);
  drawCartouche(ctx, day, siegeDay, daysToThaw);
  drawCompass(ctx);
  drawScale(ctx);
  drawLegend(ctx);

  // 灯下灰尘/纸面反光，最后压一层很轻的暗角
  for (let i = 0; i < 18; i += 1) {
    const x = MAP_X + 8 + rand(i + 80) * (MAP_W - 16);
    const y = MAP_Y + 8 + ((rand(i + 120) * MAP_H + t * (1.2 + rand(i) * 1.5)) % (MAP_H - 16));
    ctx.fillStyle = `rgba(255, 232, 180, ${0.04 + rand(i + 3) * 0.06})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  const vig = ctx.createRadialGradient(240, 128, 110, 240, 128, 300);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.72, 'rgba(0, 0, 0, 0.10)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 480, 270);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawPaperTexture(ctx) {
  // 纸纹
  for (let i = 0; i < 320; i += 1) {
    const x = MAP_X + 4 + rand(i) * (MAP_W - 8);
    const y = MAP_Y + 4 + rand(i + 900) * (MAP_H - 8);
    const warm = rand(i + 40) > 0.52;
    ctx.fillStyle = warm
      ? `rgba(255, 248, 220, ${0.03 + rand(i + 7) * 0.06})`
      : `rgba(72, 62, 45, ${0.025 + rand(i + 8) * 0.05})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  // 折痕
  fill(ctx, 'rgba(70, 60, 45, 0.10)', 240, MAP_Y + 2, 1, MAP_H - 4);
  fill(ctx, 'rgba(70, 60, 45, 0.08)', MAP_X + 2, 132, MAP_W - 4, 1);
  fill(ctx, 'rgba(255, 248, 220, 0.08)', 241, MAP_Y + 2, 1, MAP_H - 4);
  // 几块旧渍
  for (let i = 0; i < 3; i += 1) {
    const x = MAP_X + 50 + rand(i + 20) * (MAP_W - 100);
    const y = MAP_Y + 40 + rand(i + 30) * (MAP_H - 80);
    const g = ctx.createRadialGradient(x, y, 1, x, y, 26 + rand(i + 40) * 22);
    g.addColorStop(0, 'rgba(95, 78, 52, 0.10)');
    g.addColorStop(1, 'rgba(95, 78, 52, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 48, y - 48, 96, 96);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawTerrain(ctx) {
  // 北面山脊
  for (let r = 0; r < 4; r += 1) {
    const base = 52 + r * 9;
    ctx.strokeStyle = `rgba(68, 58, 43, ${0.46 - r * 0.06})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 24; x <= 456; x += 12) {
      const y = base - Math.sin((x + r * 31) * 0.06) * (4 + r) - rand(x + r * 7) * 3;
      if (x === 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 短排线，像等高线
    for (let x = 36 + r * 4; x <= 444; x += 22) {
      const y = base - Math.sin((x + r * 31) * 0.06) * (4 + r) - rand(x + r * 7) * 3;
      line(ctx, x, y, x - 4, y + 5, `rgba(68, 58, 43, ${0.24 - r * 0.03})`, 1);
    }
  }

  // 西面丘陵
  for (let r = 0; r < 4; r += 1) {
    const cx = 78;
    const cy = 150;
    ctx.strokeStyle = `rgba(75, 64, 47, ${0.30 - r * 0.04})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.14) {
      const rx = 34 + r * 9;
      const ry = 55 + r * 12;
      const x = cx + Math.cos(a) * rx + Math.sin(a * 3 + r) * 2;
      const y = cy + Math.sin(a) * ry;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 东面缓坡/田
  for (let i = 0; i < 8; i += 1) {
    const x = 340 + (i % 4) * 26;
    const y = 112 + Math.floor(i / 4) * 30;
    ctx.strokeStyle = 'rgba(75, 64, 47, 0.24)';
    ctx.strokeRect(x, y, 18, 12);
    line(ctx, x + 2, y + 10, x + 15, y + 2, 'rgba(75, 64, 47, 0.20)', 1);
  }

  // 南面平原的短草/点
  for (let i = 0; i < 120; i += 1) {
    const x = MAP_X + 18 + rand(i + 200) * (MAP_W - 36);
    const y = 186 + rand(i + 300) * 52;
    if (x > 160 && x < 330 && y < 184) continue;
    ctx.fillStyle = `rgba(75, 64, 47, ${0.12 + rand(i + 4) * 0.12})`;
    ctx.fillRect(Math.round(x), Math.round(y), rand(i + 5) > 0.6 ? 2 : 1, 1);
  }

  // 西/北的树
  for (let i = 0; i < 26; i += 1) {
    const x = 32 + rand(i + 30) * 120;
    const y = 92 + rand(i + 60) * 110;
    if (x > 140 && y < 120) continue;
    ctx.strokeStyle = `rgba(60, 70, 48, ${0.35 + rand(i) * 0.15})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 3);
    ctx.lineTo(x, y);
    ctx.moveTo(x - 2, y + 1);
    ctx.lineTo(x, y - 2);
    ctx.lineTo(x + 2, y + 1);
    ctx.stroke();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawRiver(ctx) {
  // 白河水库
  const res = [
    { x: 58, y: 62 },
    { x: 88, y: 54 },
    { x: 119, y: 66 },
    { x: 127, y: 88 },
    { x: 108, y: 102 },
    { x: 76, y: 98 },
    { x: 54, y: 81 },
  ];
  poly(ctx, res, 'rgba(79, 111, 121, 0.42)', BLUE, 1);
  ctx.save();
  poly(ctx, res, null, null);
  ctx.clip();
  for (let y = 56; y < 102; y += 4) {
    line(ctx, 50, y, 132, y, 'rgba(64, 94, 104, 0.35)', 1, [2, 3]);
  }
  ctx.restore();

  // 河：水库 → 城西 → 南原
  ctx.strokeStyle = 'rgba(79, 111, 121, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(108, 102);
  ctx.bezierCurveTo(142, 108, 166, 116, 180, 128);
  ctx.bezierCurveTo(194, 144, 194, 160, 202, 176);
  ctx.bezierCurveTo(218, 206, 244, 222, 274, 246);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(79, 111, 121, 0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(110, 105);
  ctx.bezierCurveTo(144, 111, 168, 119, 182, 131);
  ctx.bezierCurveTo(196, 147, 196, 163, 204, 179);
  ctx.bezierCurveTo(220, 209, 246, 225, 276, 248);
  ctx.stroke();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawRail(ctx) {
  // 北隧道 → 城南的铁路
  line(ctx, 280, 18, 280, 246, 'rgba(50, 42, 32, 0.78)', 1);
  line(ctx, 284, 18, 284, 246, 'rgba(50, 42, 32, 0.78)', 1);
  for (let y = 22; y < 246; y += 6) {
    line(ctx, 278, y, 286, y, 'rgba(50, 42, 32, 0.66)', 1);
  }
  // 北隧道口
  fill(ctx, '#3a3024', 276, 66, 12, 7);
  fill(ctx, '#1c1812', 279, 68, 6, 4);
  // 南端隧道/涵洞
  fill(ctx, '#3a3024', 276, 238, 12, 6);
  fill(ctx, '#1c1812', 279, 240, 6, 3);
  // 站台
  fill(ctx, '#8f6f50', 272, 116, 18, 8);
  fill(ctx, '#5a4631', 272, 116, 18, 1);
  fill(ctx, '#5a4631', 272, 123, 18, 1);
  // 机车厂
  fill(ctx, '#7d5e43', 272, 144, 20, 12);
  fill(ctx, '#5a4631', 272, 144, 20, 2);
  fill(ctx, '#3a2c1f', 286, 138, 3, 8);
  fill(ctx, 'rgba(240, 180, 90, 0.55)', 287, 137, 1, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawRoads(ctx) {
  // 北：去朔京
  line(ctx, 241, 20, 241, 98, 'rgba(70, 60, 45, 0.62)', 1, [3, 3]);
  // 南：南门外的南原大道
  line(ctx, 245, 172, 245, 244, 'rgba(70, 60, 45, 0.62)', 1, [3, 3]);
  // 东/西
  line(ctx, 316, 136, 456, 136, 'rgba(70, 60, 45, 0.52)', 1, [3, 3]);
  line(ctx, 166, 136, 24, 136, 'rgba(70, 60, 45, 0.52)', 1, [3, 3]);
  // 城北岔路
  line(ctx, 241, 66, 180, 84, 'rgba(70, 60, 45, 0.40)', 1, [2, 4]);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCity(ctx, t) {
  const wall = [
    { x: 178, y: 108 },
    { x: 214, y: 98 },
    { x: 268, y: 100 },
    { x: 306, y: 112 },
    { x: 316, y: 136 },
    { x: 306, y: 160 },
    { x: 270, y: 172 },
    { x: 220, y: 170 },
    { x: 184, y: 160 },
    { x: 166, y: 136 },
  ];
  poly(ctx, wall, '#c6ba9b', INK, 2);
  poly(ctx, wall, 'rgba(255, 248, 220, 0.07)', 'rgba(95, 85, 68, 0.45)', 1);

  // 城内河
  ctx.strokeStyle = 'rgba(79, 111, 121, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(190, 104);
  ctx.bezierCurveTo(205, 118, 205, 132, 198, 150);
  ctx.bezierCurveTo(196, 160, 198, 166, 202, 172);
  ctx.stroke();

  // 城内铁路/站台
  line(ctx, 280, 100, 280, 172, 'rgba(50, 42, 32, 0.72)', 1);
  line(ctx, 284, 100, 284, 172, 'rgba(50, 42, 32, 0.72)', 1);
  for (let y = 102; y < 172; y += 6) line(ctx, 278, y, 286, y, 'rgba(50, 42, 32, 0.55)', 1);

  // 主街
  fill(ctx, 'rgba(216, 207, 180, 0.72)', 238, 102, 4, 68);
  fill(ctx, 'rgba(216, 207, 180, 0.72)', 184, 134, 130, 4);
  fill(ctx, 'rgba(70, 60, 45, 0.18)', 238, 102, 1, 68);
  fill(ctx, 'rgba(70, 60, 45, 0.18)', 184, 134, 130, 1);

  // 城内街区：避免河、铁路、主街
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const x = 190 + col * 16;
      const y = 108 + row * 14;
      if (x > 196 && x < 208) continue;
      if (x > 270) continue;
      if (x > 232 && x < 246) continue;
      if (y > 148 && y < 158) continue;
      const w = 7 + Math.floor(rand(row * 9 + col + 10) * 5);
      const h = 6 + Math.floor(rand(row * 7 + col + 20) * 3);
      if (x + w > 312 || y + h > 168) continue;
      const roof = rand(row * 13 + col + 30) > 0.45 ? '#9a7a58' : '#85664a';
      fill(ctx, 'rgba(0, 0, 0, 0.18)', x + 1, y + 1, w, h);
      fill(ctx, roof, x, y, w, h);
      fill(ctx, 'rgba(255, 230, 190, 0.22)', x, y, w, 1);
      fill(ctx, 'rgba(50, 40, 28, 0.45)', x, y + h - 1, w, 1);
      if (rand(row * 5 + col + 40) > 0.5) {
        line(ctx, x + 1, y + 1, x + w - 2, y + 1, 'rgba(50, 40, 28, 0.18)', 1);
      }
    }
  }

  // 城门/城楼
  const gates = [
    { x: 241, y: 99, dir: 'n' },
    { x: 244, y: 171, dir: 's' },
    { x: 316, y: 136, dir: 'e' },
    { x: 166, y: 136, dir: 'w' },
  ];
  for (const g of gates) {
    if (g.dir === 'n' || g.dir === 's') {
      fill(ctx, '#3a2c1f', g.x - 5, g.y - 2, 10, 5);
      fill(ctx, '#1c1812', g.x - 3, g.y - 1, 6, 3);
      fill(ctx, '#8f6f50', g.x - 7, g.y - 5, 4, 4);
      fill(ctx, '#8f6f50', g.x + 3, g.y - 5, 4, 4);
    } else {
      fill(ctx, '#3a2c1f', g.x - 2, g.y - 5, 5, 10);
      fill(ctx, '#1c1812', g.x - 1, g.y - 3, 3, 6);
      fill(ctx, '#8f6f50', g.x - 5, g.y - 7, 4, 4);
      fill(ctx, '#8f6f50', g.x - 5, g.y + 3, 4, 4);
    }
  }

  // 城墙塔楼
  for (const p of [wall[1], wall[2], wall[4], wall[6], wall[8]]) {
    fill(ctx, '#6b523a', p.x - 2, p.y - 2, 5, 5);
    fill(ctx, 'rgba(255, 230, 190, 0.20)', p.x - 2, p.y - 2, 5, 1);
  }

  // 城内一点灯火
  const lamp = 0.45 + Math.sin(t * 2.2) * 0.12;
  ctx.fillStyle = `rgba(240, 180, 90, ${lamp})`;
  ctx.fillRect(242, 129, 1, 1);
  ctx.fillRect(224, 146, 1, 1);
}

/**
 * 南面敌军距离。0 在南门，15 km 在纸边；标尺和标记都留在留白里。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{ south?: number | null }} threat
 */
function drawThreat(ctx, t, threat) {
  const x = 245;
  const y0 = 176;
  const y1 = 236;
  const maxKm = 15;
  line(ctx, x, y0, x, y1, 'rgba(143, 47, 39, 0.50)', 1, [3, 4]);
  for (let km = 5; km <= maxKm; km += 5) {
    const y = y0 + (km / maxKm) * (y1 - y0);
    line(ctx, x - 4, y, x + 5, y, 'rgba(143, 47, 39, 0.55)', 1);
    haloText(ctx, km === maxKm ? `${km} 公里` : String(km), x - 8, y - 3, 'rgba(143, 47, 39, 0.75)', FONT_8, 'right');
  }

  if (typeof threat.south === 'number') {
    const km = Math.max(0, Math.min(maxKm, threat.south));
    const y = y0 + (km / maxKm) * (y1 - y0);
    const pulse = 0.68 + Math.sin(t * 2.8) * 0.16;
    // 敌军前锋：倒三角
    ctx.fillStyle = `rgba(143, 47, 39, ${pulse})`;
    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x - 6, y - 4);
    ctx.lineTo(x + 6, y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 20, 16, 0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
    haloText(ctx, `南境 ${km} 公里`, x + 10, y - 5, RED, FONT_8, 'left');
  } else {
    haloText(ctx, '南境方向', x + 8, y1 - 4, 'rgba(143, 47, 39, 0.70)', FONT_8, 'left');
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawLabels(ctx) {
  // 城名
  haloText(ctx, '北岭', 241, 120, INK, FONT_16, 'center');

  // 北隧道
  leader(ctx, 282, 66, 298, 52);
  haloText(ctx, '北隧道', 301, 47, INK, FONT_8, 'left');
  haloText(ctx, '朔京方向 ↑', 300, 28, 'rgba(70, 60, 45, 0.75)', FONT_8, 'left');

  // 南门
  leader(ctx, 244, 171, 268, 186);
  haloText(ctx, '南门', 271, 182, INK, FONT_8, 'left');

  // 水库
  leader(ctx, 88, 86, 72, 106);
  haloText(ctx, '白河水库', 50, 110, INK, FONT_8, 'left');

  // 机车厂
  leader(ctx, 284, 150, 308, 154);
  haloText(ctx, '机车厂', 311, 150, INK, FONT_8, 'left');

  // 南原
  haloText(ctx, '南原', 300, 226, 'rgba(70, 60, 45, 0.72)', FONT_8, 'left');
}

/** @param {CanvasRenderingContext2D} ctx */
function drawFrame(ctx) {
  ctx.strokeStyle = 'rgba(58, 48, 36, 0.90)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MAP_X + 1.5, MAP_Y + 1.5, MAP_W - 3, MAP_H - 3);
  ctx.strokeStyle = 'rgba(58, 48, 36, 0.50)';
  ctx.lineWidth = 1;
  ctx.strokeRect(MAP_X + 6.5, MAP_Y + 6.5, MAP_W - 13, MAP_H - 13);

  // 边框刻度
  ctx.strokeStyle = 'rgba(58, 48, 36, 0.40)';
  for (let x = MAP_X + 14; x < MAP_X + MAP_W - 10; x += 20) {
    line(ctx, x, MAP_Y + 2, x, MAP_Y + 6, 'rgba(58, 48, 36, 0.40)', 1);
    line(ctx, x, MAP_Y + MAP_H - 6, x, MAP_Y + MAP_H - 2, 'rgba(58, 48, 36, 0.40)', 1);
  }
  for (let y = MAP_Y + 14; y < MAP_Y + MAP_H - 10; y += 20) {
    line(ctx, MAP_X + 2, y, MAP_X + 6, y, 'rgba(58, 48, 36, 0.40)', 1);
    line(ctx, MAP_X + MAP_W - 6, y, MAP_X + MAP_W - 2, y, 'rgba(58, 48, 36, 0.40)', 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCartouche(ctx, day, siegeDay, daysToThaw) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(25, 18, 178, 44);
  fill(ctx, 'rgba(216, 207, 180, 0.95)', 22, 16, 178, 44);
  ctx.strokeStyle = 'rgba(58, 48, 36, 0.80)';
  ctx.lineWidth = 1;
  ctx.strokeRect(22.5, 16.5, 177, 43);
  ctx.strokeStyle = 'rgba(143, 47, 39, 0.65)';
  ctx.strokeRect(26.5, 20.5, 169, 35);
  text(ctx, '北岭城防图', 30, 20, INK, FONT_16, 'left');
  text(ctx, `第${day}天 · 围城第${siegeDay}天 · 距解冻${daysToThaw}天`, 30, 40, RED, FONT_8, 'left');
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCompass(ctx) {
  const cx = 432;
  const cy = 42;
  ctx.strokeStyle = 'rgba(58, 48, 36, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = INK;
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
  ctx.fillStyle = PAPER_LIGHT;
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();
  haloText(ctx, '北', cx, 20, INK, FONT_8, 'center');
}

/** @param {CanvasRenderingContext2D} ctx */
function drawScale(ctx) {
  const x = 30;
  const y = 230;
  haloText(ctx, '比例尺', x, y - 10, INK_SOFT, FONT_8, 'left');
  line(ctx, x, y, x + 86, y, INK, 1);
  for (let i = 0; i <= 2; i += 1) {
    const px = x + i * 43;
    line(ctx, px, y - 2, px, y + 3, INK, 1);
  }
  haloText(ctx, '0', x, y + 5, INK_SOFT, FONT_8, 'center');
  haloText(ctx, '5', x + 43, y + 5, INK_SOFT, FONT_8, 'center');
  haloText(ctx, '10 公里', x + 88, y + 5, INK_SOFT, FONT_8, 'left');
}

/** @param {CanvasRenderingContext2D} ctx */
function drawLegend(ctx) {
  const x = 346;
  const y = 220;
  fill(ctx, 'rgba(216, 207, 180, 0.78)', x, y, 114, 22);
  ctx.strokeStyle = 'rgba(58, 48, 36, 0.45)';
  ctx.strokeRect(x + 0.5, y + 0.5, 113, 21);

  // 城墙：双线加两座小塔
  line(ctx, x + 4, y + 8, x + 14, y + 8, INK_SOFT, 1);
  line(ctx, x + 4, y + 12, x + 14, y + 12, INK_SOFT, 1);
  fill(ctx, INK_SOFT, x + 5, y + 5, 2, 4);
  fill(ctx, INK_SOFT, x + 12, y + 5, 2, 4);
  haloText(ctx, '城墙', x + 17, y + 7, INK_SOFT, FONT_8, 'left');

  // 铁路：双轨加枕木
  line(ctx, x + 41, y + 5, x + 41, y + 16, INK_SOFT, 1);
  line(ctx, x + 45, y + 5, x + 45, y + 16, INK_SOFT, 1);
  for (let i = 0; i < 3; i += 1) line(ctx, x + 39, y + 7 + i * 3, x + 47, y + 7 + i * 3, INK_SOFT, 1);
  haloText(ctx, '铁路', x + 49, y + 7, INK_SOFT, FONT_8, 'left');

  // 敌军：红色倒三角
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(x + 82, y + 15);
  ctx.lineTo(x + 77, y + 5);
  ctx.lineTo(x + 87, y + 5);
  ctx.closePath();
  ctx.fill();
  haloText(ctx, '敌军', x + 89, y + 7, RED, FONT_8, 'left');
}
