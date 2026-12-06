// @ts-check

/**
 * 全屏桌面特写。
 *
 * 480×270 全部给桌面：木面、绿色桌垫、右上台灯、六件实体道具。
 * 这里只画，不读输入；点击判定由 DeskScene 用 DeskProps 的同一组 box。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';

const INK = '#211b12';
const INK_SOFT = 'rgba(60,49,33,0.72)';
const PAPER = '#d8c9a7';
const PAPER_LIGHT = '#e5d8ba';
const PAPER_DARK = '#b9a985';
const RED = '#8f2f27';
const AMBER = '#b9813a';
const GREEN = '#4b6b48';
const BLUE = '#3e5f6b';

/** @param {CanvasRenderingContext2D} ctx */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_12, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(String(value), Math.round(x), Math.round(y));
  ctx.textAlign = 'left';
}

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{ day: number, siegeDay: number, thaw: number, lampOn?: boolean }} info
 */
export function drawDeskBase(ctx, t, info) {
  fill(ctx, '#070504', 0, 0, 480, 270);

  // 桌面：后沿一条深缝，前面全部铺满
  const wood = ctx.createLinearGradient(0, 18, 0, 270);
  wood.addColorStop(0, '#3f2919');
  wood.addColorStop(0.42, '#4b301d');
  wood.addColorStop(1, '#2a180e');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 18, 480, 252);
  fill(ctx, '#160d08', 0, 16, 480, 3);
  fill(ctx, '#6b482c', 0, 19, 480, 1);

  // 木纹：慢弧线 + 几处结疤
  for (let i = 0; i < 26; i += 1) {
    const y = 24 + i * 9 + Math.sin(i * 1.7) * 3;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(20, 10, 5, 0.20)' : 'rgba(118, 78, 45, 0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(140, y + Math.sin(i) * 3, 330, y - 2, 480, y + Math.cos(i) * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    const x = 30 + rand(i + 4) * 420;
    const y = 40 + rand(i + 11) * 200;
    ctx.strokeStyle = 'rgba(20, 10, 5, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + rand(i) * 6, 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 桌垫
  ctx.fillStyle = 'rgba(18, 30, 23, 0.38)';
  ctx.fillRect(10, 24, 460, 228);
  ctx.strokeStyle = 'rgba(196, 160, 96, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(10.5, 24.5, 459, 227);

  // 台灯：右上角只露灯罩和一段铜臂
  if (info.lampOn !== false) {
    const glow = ctx.createRadialGradient(445, 26, 4, 445, 26, 250);
    glow.addColorStop(0, 'rgba(255, 208, 128, 0.18)');
    glow.addColorStop(0.42, 'rgba(240, 170, 84, 0.07)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 480, 270);

    fill(ctx, '#1b120b', 426, 0, 54, 16);
    fill(ctx, '#3a2819', 430, 2, 46, 8);
    fill(ctx, '#a8833f', 442, 4, 22, 2);
    fill(ctx, '#2b1a10', 452, 14, 4, 22);
    fill(ctx, '#a8833f', 450, 34, 8, 2);
  }

  // 冷光从左上压一条边，避免整张桌子只剩暖色
  const cold = ctx.createLinearGradient(0, 0, 220, 160);
  cold.addColorStop(0, 'rgba(110, 155, 175, 0.07)');
  cold.addColorStop(1, 'rgba(110, 155, 175, 0)');
  ctx.fillStyle = cold;
  ctx.fillRect(0, 18, 300, 180);

  // 日期与桌名
  text(ctx, `第 ${info.day} 天 · 围城第 ${info.siegeDay} 天`, 24, 7, 'rgba(232, 218, 188, 0.80)', FONT_12);
  text(ctx, `距解冻 ${info.thaw} 天`, 456, 7, 'rgba(232, 218, 188, 0.62)', FONT_12, 'right');

  drawDust(ctx, t);
  drawVignette(ctx);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawDust(ctx, t) {
  for (let i = 0; i < 18; i += 1) {
    const x = (rand(i + 2) * 480 + t * (3 + rand(i) * 3)) % 480;
    const y = 30 + rand(i + 40) * 210;
    ctx.fillStyle = `rgba(238, 206, 150, ${0.05 + rand(i + 9) * 0.05})`;
    ctx.fillRect(x, y, 1, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawVignette(ctx) {
  const g = ctx.createRadialGradient(240, 140, 120, 240, 140, 290);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 270);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../game/DeskProps.js').DeskProp} prop
 * @param {number} t
 * @param {{ hover?: boolean, seen?: boolean, isNew?: boolean, phoneReady?: boolean, sandReady?: boolean }} s
 */
export function drawDeskProp(ctx, prop, t, s = {}) {
  const { x, y, w, h } = prop.box;
  const hover = Boolean(s.hover);
  const lift = hover ? 2 : 0;

  // 影子
  ctx.fillStyle = hover ? 'rgba(0,0,0,0.52)' : 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h - 5, w * 0.42, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -lift);
  if (hover) {
    const halo = ctx.createRadialGradient(x + w / 2, y + h / 2, 6, x + w / 2, y + h / 2, w * 0.7);
    halo.addColorStop(0, 'rgba(240, 190, 110, 0.18)');
    halo.addColorStop(1, 'rgba(240, 190, 110, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 14, y - 14, w + 28, h + 28);
  }

  if (prop.id === 'news') drawNews(ctx, x, y, w, h);
  else if (prop.id === 'intel') drawIntel(ctx, x, y, w, h);
  else if (prop.id === 'map') drawMap(ctx, x, y, w, h);
  else if (prop.id === 'ledger') drawLedger(ctx, x, y, w, h);
  else if (prop.id === 'sand') drawSand(ctx, x, y, w, h, t, Boolean(s.sandReady));
  else drawPhone(ctx, x, y, w, h, t, Boolean(s.phoneReady));

  drawLabel(ctx, prop, x, y, w, h, Boolean(s.seen), checkMark(s.seen));
  if (s.isNew) {
    const cx = x + w - 9;
    const cy = y + 9;
    ctx.fillStyle = prop.required ? RED : AMBER;
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    if (prop.required) {
      ctx.strokeStyle = 'rgba(255, 236, 210, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (hover) {
    ctx.strokeStyle = 'rgba(240, 190, 110, 0.82)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  ctx.restore();
}

/** @param {unknown} seen */
function checkMark(seen) {
  return Boolean(seen);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../game/DeskProps.js').DeskProp} prop
 */
function drawLabel(ctx, prop, x, y, w, h, seen, checked) {
  const label = prop.label;
  ctx.font = FONT_12;
  const tw = ctx.measureText(label).width;
  const lw = Math.max(46, tw + 18);
  const lx = x + (w - lw) / 2;
  const ly = y + h - 18;
  fill(ctx, 'rgba(20, 13, 8, 0.72)', lx, ly, lw, 15);
  ctx.strokeStyle = seen ? 'rgba(196, 160, 96, 0.35)' : 'rgba(214, 180, 112, 0.58)';
  ctx.lineWidth = 1;
  ctx.strokeRect(lx + 0.5, ly + 0.5, lw - 1, 14);
  text(ctx, label, x + w / 2, ly + 2, seen ? 'rgba(222, 210, 186, 0.55)' : '#efe2c6', FONT_12, 'center');
  if (checked) {
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(lx + lw - 9, ly + 7, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function paperBase(ctx, x, y, w, h) {
  fill(ctx, 'rgba(0,0,0,0.45)', x + 4, y + 5, w, h);
  fill(ctx, PAPER_DARK, x + 2, y + 2, w, h);
  fill(ctx, PAPER, x, y, w, h);
  fill(ctx, PAPER_LIGHT, x + 1, y + 1, w - 2, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawNews(ctx, x, y, w, h) {
  paperBase(ctx, x, y, w, h);
  fill(ctx, 'rgba(255, 250, 232, 0.20)', x, y, w, 1);
  text(ctx, '北岭晨报', x + 10, y + 6, INK, FONT_12);
  fill(ctx, RED, x + 10, y + 22, w - 20, 1);
  // 头版大标题
  fill(ctx, 'rgba(33, 27, 18, 0.78)', x + 10, y + 30, w - 24, 5);
  fill(ctx, 'rgba(33, 27, 18, 0.62)', x + 10, y + 38, w - 42, 5);
  // 照片块
  fill(ctx, 'rgba(70, 72, 66, 0.42)', x + 10, y + 48, 44, 18);
  for (let i = 0; i < 3; i += 1) {
    fill(ctx, 'rgba(40, 42, 38, 0.35)', x + 60, y + 49 + i * 6, w - 74, 2);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawIntel(ctx, x, y, w, h) {
  fill(ctx, 'rgba(0,0,0,0.48)', x + 4, y + 5, w, h);
  fill(ctx, '#4a2f22', x, y, w, h);
  fill(ctx, '#5e3b2a', x + 2, y + 2, w - 4, h - 4);
  fill(ctx, '#3a241b', x + 2, y + h - 6, w - 4, 4);
  // 夹着的纸
  fill(ctx, PAPER_LIGHT, x + 14, y + 8, w - 28, h - 22);
  fill(ctx, 'rgba(90, 70, 44, 0.20)', x + 14, y + 8, w - 28, 1);
  text(ctx, '绝密', x + 22, y + 13, RED, FONT_12);
  for (let i = 0; i < 4; i += 1) {
    fill(ctx, 'rgba(50, 42, 30, 0.32)', x + 22, y + 30 + i * 7, w - 52 - (i % 2) * 18, 2);
  }
  // 红章
  ctx.strokeStyle = 'rgba(143, 47, 39, 0.62)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + w - 40, y + 14, 24, 16);
  text(ctx, '密', x + w - 28, y + 16, RED, FONT_12, 'center');
}

/** @param {CanvasRenderingContext2D} ctx */
function drawMap(ctx, x, y, w, h) {
  paperBase(ctx, x, y, w, h);
  // 折痕
  fill(ctx, 'rgba(92, 72, 44, 0.13)', x + w / 2, y + 2, 1, h - 4);
  fill(ctx, 'rgba(92, 72, 44, 0.10)', x + 2, y + h * 0.62, w - 4, 1);
  // 城墙
  ctx.strokeStyle = 'rgba(70, 54, 34, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.48, y + h * 0.42, w * 0.27, h * 0.22, -0.2, 0, Math.PI * 2);
  ctx.stroke();
  // 河
  ctx.strokeStyle = 'rgba(62, 95, 107, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + h * 0.70);
  ctx.bezierCurveTo(x + w * 0.36, y + h * 0.62, x + w * 0.55, y + h * 0.82, x + w - 6, y + h * 0.72);
  ctx.stroke();
  // 铁路
  ctx.strokeStyle = 'rgba(70, 54, 34, 0.50)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h * 0.30);
  ctx.lineTo(x + w - 4, y + h * 0.38);
  ctx.stroke();
  // 南门红圈
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + w * 0.55, y + h * 0.63, 8, 0, Math.PI * 2);
  ctx.stroke();
  fill(ctx, RED, x + w * 0.55 - 2, y + h * 0.63 - 2, 4, 4);
  text(ctx, '城图', x + 8, y + 6, 'rgba(60,49,33,0.64)', FONT_12);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawLedger(ctx, x, y, w, h) {
  fill(ctx, 'rgba(0,0,0,0.46)', x + 4, y + 5, w, h);
  fill(ctx, '#3d2416', x, y, w, h);
  fill(ctx, PAPER, x + 3, y + 3, w / 2 - 4, h - 6);
  fill(ctx, PAPER_LIGHT, x + w / 2 + 1, y + 3, w / 2 - 4, h - 6);
  fill(ctx, 'rgba(60, 40, 24, 0.35)', x + w / 2 - 1, y + 2, 2, h - 4);
  for (let i = 0; i < 6; i += 1) {
    fill(ctx, 'rgba(70, 58, 40, 0.18)', x + 10, y + 16 + i * 8, w / 2 - 20, 1);
    fill(ctx, 'rgba(70, 58, 40, 0.18)', x + w / 2 + 8, y + 16 + i * 8, w / 2 - 20, 1);
  }
  fill(ctx, RED, x + w / 2 - 3, y + 5, 2, h - 18);
  text(ctx, '配给账', x + 9, y + 4, INK, FONT_12);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSand(ctx, x, y, w, h, t, ready) {
  fill(ctx, 'rgba(0,0,0,0.48)', x + 4, y + 5, w, h);
  fill(ctx, '#3b2718', x, y, w, h);
  fill(ctx, '#6b4a2d', x + 2, y + 2, w - 4, h - 4);
  fill(ctx, '#8a7748', x + 6, y + 6, w - 12, h - 12);
  // 沙盘里的城与山
  fill(ctx, 'rgba(60, 76, 58, 0.55)', x + 12, y + 18, w - 24, h - 32);
  ctx.strokeStyle = 'rgba(238, 226, 196, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.48, y + h * 0.52, w * 0.26, h * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    fill(ctx, i % 2 ? 'rgba(70, 96, 70, 0.8)' : 'rgba(90, 72, 48, 0.8)', x + 18 + i * 18, y + 22 + (i % 3) * 7, 7, 4);
  }
  // 旗
  fill(ctx, BLUE, x + 24, y + 24, 1, 9);
  fill(ctx, BLUE, x + 25, y + 24, 6, 4);
  fill(ctx, RED, x + w - 38, y + 30, 1, 9);
  fill(ctx, RED, x + w - 37, y + 30, 6, 4);
  if (ready) {
    const pulse = 0.45 + Math.sin(t * 4) * 0.25;
    ctx.strokeStyle = `rgba(240, 190, 110, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  }
  text(ctx, '沙盘', x + 9, y + 7, 'rgba(245, 232, 206, 0.9)', FONT_12);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawPhone(ctx, x, y, w, h, t, ready) {
  fill(ctx, 'rgba(0,0,0,0.50)', x + 5, y + 7, w, h);
  // 机身
  fill(ctx, '#141414', x, y + 16, w, h - 22);
  fill(ctx, '#232323', x + 3, y + 19, w - 6, h - 28);
  fill(ctx, '#0b0b0b', x + 2, y + h - 8, w - 4, 6);
  // 听筒
  fill(ctx, '#191919', x + 8, y + 6, w - 16, 9);
  fill(ctx, '#2f2f2f', x + 12, y + 8, w - 24, 4);
  fill(ctx, '#080808', x + 4, y + 8, 9, 5);
  fill(ctx, '#080808', x + w - 13, y + 8, 9, 5);
  // 拨号盘
  ctx.strokeStyle = '#4a4a44';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 47, 17, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = '#5a5a50';
    ctx.beginPath();
    ctx.arc(x + w / 2 + Math.cos(a) * 11, y + 47 + Math.sin(a) * 11, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 电话线
  ctx.strokeStyle = '#0c0c0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 14);
  ctx.bezierCurveTo(x - 10, y + h - 2, x - 2, y + h + 10, x + 14, y + h + 4);
  ctx.stroke();
  if (ready) {
    const pulse = 0.45 + Math.sin(t * 5) * 0.30;
    ctx.strokeStyle = `rgba(190, 64, 48, ${pulse})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 10, 26 + i * 8, -2.45, -0.7);
      ctx.stroke();
    }
    fill(ctx, `rgba(190, 64, 48, ${0.55 + pulse * 0.3})`, x + w - 22, y + 23, 5, 5);
  }
}
