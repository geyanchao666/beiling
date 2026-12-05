// @ts-check

/**
 * 入场过场：四段纯画面叙事，不写旁白。
 * 1. 报纸：市民相信的头版谎言
 * 2. 南门街头：败兵回城，市民还不知道
 * 3. 沙盘：援军被切断，敌军合围
 * 4. 主席桌面：名牌、第一人称的手、响铃的电话
 */

import { drawSandTable } from './SandTableArt.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';
const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';

const PAPER = '#d9cfb4';
const PAPER_LIGHT = '#e5dcc4';
const INK = '#1b1711';
const INK_SOFT = '#5a5141';
const RED = '#8f2f27';
const BRASS = '#ad8748';
const BRASS_LIGHT = '#e0bf79';
const BRASS_DARK = '#5d411f';
const COLD = '#8fb4c8';
const AMBER = '#f0b45a';

/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

/** @param {CanvasRenderingContext2D} ctx */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** @param {CanvasRenderingContext2D} ctx */
function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** @param {CanvasRenderingContext2D} ctx @param {{x:number,y:number}[]} pts @param {string} color */
function poly(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_12, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** @param {CanvasRenderingContext2D} ctx */
function spaced(ctx, value, cx, y, size, gap, color) {
  ctx.font = `${size}px "Fusion Pixel 12px Monospaced SC", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const chars = [...value];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = cx - total / 2;
  ctx.fillStyle = color;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], Math.round(x), Math.round(y));
    x += widths[i] + gap;
  }
}

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 暗角。 @param {CanvasRenderingContext2D} ctx */
function vignette(ctx, alpha = 0.5) {
  const g = ctx.createRadialGradient(240, 132, 70, 240, 132, 290);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, `rgba(0,0,0,${alpha * 0.35})`);
  g.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 270);
}

/** 细颗粒，像旧胶片。 @param {CanvasRenderingContext2D} ctx @param {number} t */
function grain(ctx, t) {
  const frame = Math.floor(t * 12);
  for (let i = 0; i < 70; i += 1) {
    const x = Math.floor(rand(i * 3 + frame * 7) * 480);
    const y = Math.floor(rand(i * 5 + frame * 11) * 270);
    ctx.fillStyle = rand(i + frame) > 0.5 ? 'rgba(240,230,205,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 1, 1);
  }
}

/**
 * 第一段：印刷机吐出昨天的头版。
 * 头版写“援军已在路上”，是市民相信的版本。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawNewspaperShot(ctx, t) {
  fill(ctx, '#060809', 0, 0, 480, 270);

  // 印刷车间：暖灯、机器、墨
  const lamp = ctx.createRadialGradient(84, 34, 4, 84, 34, 180);
  lamp.addColorStop(0, 'rgba(255, 186, 92, 0.20)');
  lamp.addColorStop(0.5, 'rgba(190, 112, 44, 0.06)');
  lamp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, 480, 270);

  // 机器阴影
  poly(ctx, [{ x: 0, y: 0 }, { x: 480, y: 0 }, { x: 480, y: 118 }, { x: 0, y: 148 }], '#0a0d10');
  for (let i = 0; i < 6; i += 1) {
    const x = 24 + i * 76;
    fill(ctx, 'rgba(28, 34, 38, 0.8)', x, 0, 22, 118 + (i % 2) * 12);
    line(ctx, x + 21, 0, x + 21, 118, 'rgba(116, 125, 126, 0.10)', 1);
  }
  // 滚筒
  for (const [cx, cy, r] of [[64, 34, 24], [120, 28, 16], [176, 36, 22]]) {
    ctx.fillStyle = '#11171b';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 166, 166, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.stroke();
    const a = t * 0.9;
    line(ctx, cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4), 'rgba(170, 185, 184, 0.16)', 1);
  }
  // 压印横梁
  const press = clamp((t - 0.75) / 0.8, 0, 1);
  const pressY = lerp(-26, 52, press) - Math.max(0, press - 0.7) * 12;
  fill(ctx, '#161b1e', 292, pressY, 124, 18);
  fill(ctx, 'rgba(170, 180, 176, 0.08)', 292, pressY + 2, 124, 1);
  fill(ctx, 'rgba(0,0,0,0.5)', 292, pressY + 17, 124, 2);

  // 报纸从槽口滑出
  const p = ease((t - 0.12) / 1.25);
  const x = 68;
  const y = lerp(78, 52, p);
  const w = 320;
  const h = 196;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x + 5, y + 6, w, h);
  fill(ctx, PAPER, x, y, w, h);
  fill(ctx, 'rgba(255, 248, 225, 0.16)', x + 3, y + 2, w - 6, 2);
  line(ctx, x + 1, y + 1, x + w - 1, y + 1, 'rgba(60, 48, 30, 0.55)', 1);
  line(ctx, x + 1, y + h - 1, x + w - 1, y + h - 1, 'rgba(60, 48, 30, 0.45)', 1);

  // 报头
  spaced(ctx, '北岭晨报', x + 52, y + 13, 12, 4, INK);
  text(ctx, 'D-31 · 阴 · 北风', x + w - 14, y + 16, INK_SOFT, FONT_12, 'right');
  line(ctx, x + 14, y + 31, x + w - 14, y + 31, RED, 2);
  line(ctx, x + 14, y + 35, x + w - 14, y + 35, 'rgba(90, 75, 54, 0.55)', 1);

  // 头版大标题：这是城市相信的谎言
  if (press > 0.55) {
    const ink = clamp((t - 1.15) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha *= ink;
    text(ctx, '援军已在路上', x + w / 2, y + 45, INK, FONT_24, 'center');
    text(ctx, '南门守军：城防稳固', x + w / 2, y + 76, INK, FONT_12, 'center');
    ctx.restore();
  } else {
    // 压印前，版面是空的
    fill(ctx, 'rgba(95, 85, 66, 0.18)', x + 24, y + 48, w - 48, 22);
    fill(ctx, 'rgba(95, 85, 66, 0.14)', x + 64, y + 78, w - 128, 10);
  }

  // 头版照片：士兵与旗
  const px = x + 18;
  const py = y + 96;
  const pw = 124;
  const ph = 64;
  fill(ctx, '#202124', px, py, pw, ph);
  const sky = ctx.createLinearGradient(0, py, 0, py + ph);
  sky.addColorStop(0, '#6a6860');
  sky.addColorStop(1, '#2a2b2b');
  ctx.fillStyle = sky;
  ctx.fillRect(px, py, pw, ph);
  // 远景
  fill(ctx, 'rgba(40, 40, 38, 0.9)', px, py + 40, pw, 14);
  // 士兵剪影
  for (let i = 0; i < 7; i += 1) {
    const sx = px + 8 + i * 15 + Math.sin(i) * 2;
    const sy = py + 52 - (i % 3) * 2;
    fill(ctx, '#20201f', sx, sy - 12, 3, 9);
    fill(ctx, '#20201f', sx - 1, sy - 16, 5, 5);
    line(ctx, sx + 1, sy - 3, sx + (i % 2 ? 3 : -1), sy + 2, 'rgba(30,30,29,0.9)', 1);
  }
  // 旗
  line(ctx, px + 102, py + 14, px + 102, py + 52, 'rgba(20, 20, 18, 0.9)', 1);
  poly(ctx, [{ x: px + 103, y: py + 15 }, { x: px + 119, y: py + 18 }, { x: px + 115, y: py + 28 }, { x: px + 103, y: py + 26 }], 'rgba(35, 48, 58, 0.9)');
  // 网点
  for (let yy = 0; yy < ph; yy += 3) {
    for (let xx = (yy % 6 === 0 ? 0 : 2); xx < pw; xx += 4) {
      ctx.fillStyle = 'rgba(225, 218, 196, 0.10)';
      ctx.fillRect(px + xx, py + yy, 1, 1);
    }
  }
  fill(ctx, 'rgba(8, 10, 10, 0.52)', px, py + ph - 16, pw, 16);
  text(ctx, '南门 · 昨日', px + 4, py + ph - 14, 'rgba(226, 218, 196, 0.82)', FONT_12, 'left');

  // 右侧正文栏（只作版面纹理，不承载设定）
  for (let col = 0; col < 2; col += 1) {
    const cx = x + 160 + col * 73;
    for (let i = 0; i < 12; i += 1) {
      const lw = 50 + rand(i + col * 20) * 20;
      fill(ctx, 'rgba(65, 57, 44, 0.33)', cx, py + i * 5, lw, 1);
    }
  }
  // 下栏
  for (let i = 0; i < 10; i += 1) {
    const lw = 150 + rand(i + 80) * 120;
    fill(ctx, 'rgba(65, 57, 44, 0.22)', x + 20, y + 166 + i * 3, lw, 1);
  }
  // 纸角卷起
  poly(ctx, [{ x: x + w - 18, y: y + h }, { x: x + w, y: y + h - 18 }, { x: x + w, y: y + h }], 'rgba(70, 58, 40, 0.35)');

  // 纸堆/墨迹
  fill(ctx, 'rgba(0,0,0,0.5)', 34, 244, 130, 12);
  fill(ctx, PAPER, 38, 236, 126, 10);
  fill(ctx, PAPER_LIGHT, 44, 230, 118, 8);

  // 版次/报社：压在前景纸堆之上，别被纸角吃掉
  fill(ctx, 'rgba(217, 207, 180, 0.94)', x + 14, y + h - 21, w - 28, 19);
  text(ctx, '第 1 版', x + 18, y + h - 17, INK_SOFT, FONT_12, 'left');
  text(ctx, '北岭晨报社', x + w - 18, y + h - 17, INK_SOFT, FONT_12, 'right');

  vignette(ctx, 0.55);
  grain(ctx, t);
}

/**
 * 第二段：南门街头。败兵和伤员进城，市民还拿着“援军在路上”的报纸。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawStreetShot(ctx, t) {
  fill(ctx, '#070b0e', 0, 0, 480, 270);

  // 冬季清晨的天空
  const sky = ctx.createLinearGradient(0, 0, 0, 180);
  sky.addColorStop(0, '#081019');
  sky.addColorStop(0.55, '#16242e');
  sky.addColorStop(1, '#39444a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 480, 180);
  // 地平线冷光
  const horizon = ctx.createLinearGradient(0, 80, 0, 165);
  horizon.addColorStop(0, 'rgba(120, 155, 170, 0)');
  horizon.addColorStop(1, 'rgba(130, 150, 155, 0.16)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 80, 480, 90);

  // 城外远处的火光/炮击
  const flash = Math.max(0, Math.sin(t * 0.62 - 0.4)) * (t > 1.2 && t < 12.2 ? 1 : 0);
  const fire = ctx.createRadialGradient(236, 118, 2, 236, 118, 92);
  fire.addColorStop(0, `rgba(255, 136, 56, ${0.18 + flash * 0.15})`);
  fire.addColorStop(0.45, `rgba(168, 70, 36, ${0.08 + flash * 0.06})`);
  fire.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fire;
  ctx.fillRect(120, 20, 260, 130);
  // 烟柱
  for (let i = 0; i < 4; i += 1) {
    const sx = 246 + i * 13;
    const sy = 112 - i * 8;
    ctx.fillStyle = `rgba(30, 36, 40, ${0.22 - i * 0.04})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 12 + i * 4, 22 + i * 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 南门城墙：黑色剪影，冷色边缘
  const wallY = 112;
  fill(ctx, '#080d12', 0, wallY, 480, 62);
  fill(ctx, 'rgba(150, 190, 210, 0.15)', 0, wallY, 480, 1);
  // 垛口
  for (let x = 0; x < 480; x += 18) {
    fill(ctx, '#080d12', x, wallY - 8, 11, 8);
    fill(ctx, 'rgba(150, 190, 210, 0.12)', x, wallY - 8, 11, 1);
  }
  // 城墙上的雪
  fill(ctx, 'rgba(200, 218, 225, 0.14)', 0, wallY - 8, 480, 1);

  // 城门与门楼
  const gateX = 210;
  const gateW = 62;
  fill(ctx, '#05080b', gateX, wallY - 54, gateW, 54);
  fill(ctx, '#05080b', gateX - 6, wallY - 61, gateW + 12, 9);
  poly(ctx, [{ x: gateX - 5, y: wallY - 60 }, { x: gateX + gateW / 2, y: wallY - 82 }, { x: gateX + gateW + 5, y: wallY - 60 }], '#05080b');
  fill(ctx, 'rgba(150, 190, 210, 0.16)', gateX - 5, wallY - 60, gateW + 10, 1);
  // 门洞
  fill(ctx, '#020405', gateX + 12, wallY - 30, gateW - 24, 44);
  // 门灯
  const lampA = 0.55 + Math.sin(t * 2.6) * 0.12;
  ctx.fillStyle = `rgba(240, 180, 90, ${lampA})`;
  ctx.fillRect(gateX + 8, wallY - 34, 2, 2);
  ctx.fillRect(gateX + gateW - 10, wallY - 34, 2, 2);
  const gateGlow = ctx.createRadialGradient(gateX + gateW / 2, wallY - 20, 2, gateX + gateW / 2, wallY - 20, 42);
  gateGlow.addColorStop(0, 'rgba(240, 180, 90, 0.10)');
  gateGlow.addColorStop(1, 'rgba(240, 180, 90, 0)');
  ctx.fillStyle = gateGlow;
  ctx.fillRect(gateX - 20, wallY - 70, gateW + 40, 80);
  // 门匾
  fill(ctx, '#2a2117', gateX + 14, wallY - 54, 34, 15);
  line(ctx, gateX + 15, wallY - 53, gateX + 47, wallY - 53, 'rgba(180, 160, 124, 0.45)', 1);
  text(ctx, '南门', gateX + 31, wallY - 52, 'rgba(226, 210, 174, 0.86)', FONT_12, 'center');

  // 两侧建筑
  for (const side of [-1, 1]) {
    const bx = side < 0 ? 0 : 386;
    const bw = 94;
    fill(ctx, '#0a0f14', bx, 76, bw, 104);
    poly(ctx, [{ x: bx, y: 76 }, { x: bx + bw, y: 76 }, { x: bx + bw - 10, y: 66 }, { x: bx + 10, y: 66 }], '#111920');
    fill(ctx, 'rgba(200, 218, 225, 0.15)', bx + 8, 67, bw - 16, 1);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        const wx = bx + 18 + i * 27;
        const wy = 86 + j * 26;
        const warm = 0.35 + rand(i + j * 6 + side * 9) * 0.3;
        fill(ctx, `rgba(230, 160, 70, ${warm})`, wx, wy, 5, 7);
        fill(ctx, 'rgba(255, 220, 150, 0.16)', wx, wy, 5, 1);
      }
    }
  }

  // 电线
  ctx.strokeStyle = 'rgba(35, 48, 56, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 88);
  ctx.quadraticCurveTo(240, 112, 480, 86);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(240, 120, 480, 94);
  ctx.stroke();

  // 雪地
  const ground = ctx.createLinearGradient(0, 160, 0, 270);
  ground.addColorStop(0, '#58656a');
  ground.addColorStop(0.5, '#3b464b');
  ground.addColorStop(1, '#202a2f');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 160, 480, 110);
  // 车辙/脚印
  for (let i = 0; i < 7; i += 1) {
    ctx.strokeStyle = `rgba(210, 220, 218, ${0.06 + rand(i) * 0.05})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(120 + i * 38, 270);
    ctx.quadraticCurveTo(180 + i * 16, 206, 236, 170);
    ctx.stroke();
  }
  for (let i = 0; i < 38; i += 1) {
    const x = 20 + rand(i + 50) * 440;
    const y = 180 + rand(i + 90) * 84;
    fill(ctx, 'rgba(220, 230, 228, 0.10)', x, y, 1, 1);
  }

  // 新闻童与人群
  drawNewsboy(ctx, 46, 214, t);
  for (let i = 0; i < 9; i += 1) {
    const x = 92 + i * 13 + Math.sin(t * 0.5 + i) * 0.7;
    const y = 222 + (i % 3) * 3;
    drawCivilian(ctx, x, y, 13 + (i % 2), i, t, i % 4 === 0);
  }
  // 右侧人群
  for (let i = 0; i < 6; i += 1) {
    const x = 384 + (i % 3) * 14;
    const y = 214 + Math.floor(i / 3) * 11;
    drawCivilian(ctx, x, y, 15, i + 20, t, i % 3 === 0);
  }

  // 回城的败兵
  const p = clamp((t - 2.0) / 8.4, 0, 1);
  const march = ease(p);
  // 担架
  drawStretcher(ctx, 302 - march * 34, 198 + march * 18, t);
  // 旗手
  const fx = 266 - march * 30;
  const fy = 190 + march * 20;
  drawSoldier(ctx, fx, fy, 22, t, { flag: true, slump: 0.2 });
  // 士兵队列
  for (let i = 0; i < 7; i += 1) {
    const sx = 242 + (i % 3) * 13 - march * (22 + i * 3);
    const sy = 188 + Math.floor(i / 3) * 10 + march * 22;
    drawSoldier(ctx, sx, sy, 17 + (i % 2) * 2, t + i * 0.7, {
      bandage: i % 3 === 0,
      crutch: i === 2,
      slump: i % 2 === 0 ? 0.35 : 0.1,
    });
  }

  // 卡车：从城门驶出，车厢里是伤员
  const truckP = clamp((t - 1.5) / 8.8, 0, 1);
  drawTruck(ctx, 292 - ease(truckP) * 170, 188 + ease(truckP) * 26, t);

  // 被风吹过前景的报纸
  if (t > 4.8) {
    const bp = clamp((t - 4.8) / 6.4, 0, 1);
    const bx = 120 + bp * 270;
    const by = 228 + Math.sin(bp * Math.PI) * -18 + bp * 18;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.2 + bp * 0.5);
    fill(ctx, 'rgba(0,0,0,0.22)', 2, 2, 54, 34);
    fill(ctx, PAPER, 0, 0, 54, 34);
    fill(ctx, RED, 3, 4, 48, 1);
    text(ctx, '援军', 4, 8, INK, FONT_12, 'left');
    text(ctx, '在路上', 4, 21, INK, FONT_12, 'left');
    ctx.restore();
  }

  // 雪
  for (let i = 0; i < 80; i += 1) {
    const speed = 5 + rand(i + 200) * 11;
    const x = (rand(i + 300) * 480 + Math.sin(t * 0.8 + i) * 5 + t * 3) % 480;
    const y = (rand(i + 400) * 270 + t * speed) % 270;
    fill(ctx, `rgba(228, 236, 232, ${0.15 + rand(i + 500) * 0.3})`, x, y, rand(i + 600) > 0.8 ? 2 : 1, 1);
  }

  // 前景暗角
  vignette(ctx, 0.5);
  grain(ctx, t);
}

/**
 * 第三段：沙盘合围。北面援军被切断，红色标记从四周压向城市。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawMapShot(ctx, t) {
  drawSandTable(ctx, t, { day: 30, threat: { south: 6, north: null, east: null, west: null } });

  // 压暗四周，把注意力放到棋盘上
  const g = ctx.createRadialGradient(240, 132, 90, 240, 132, 270);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.72, 'rgba(0,0,0,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 270);

  // 敌军：红点从四面压向城
  const close = ease(clamp((t - 0.8) / 3.2, 0, 1));
  const enemy = [
    { x: 244, y: 230, tx: 244, ty: 198, n: 9, seed: 10 },
    { x: 378, y: 162, tx: 332, ty: 150, n: 7, seed: 30 },
    { x: 106, y: 162, tx: 156, ty: 150, n: 7, seed: 50 },
    { x: 310, y: 60, tx: 304, ty: 96, n: 6, seed: 70 },
  ];
  for (const m of enemy) {
    const x = lerp(m.x, m.tx, close);
    const y = lerp(m.y, m.ty, close);
    drawArmyCluster(ctx, x, y, 'enemy', m.n, m.seed, 1.55);
  }

  // 北面援军：蓝点推进，随后被红点切断、围住
  const relief = ease(clamp((t - 1.1) / 2.4, 0, 1));
  const cut = ease(clamp((t - 3.0) / 0.9, 0, 1));
  const rx = 270;
  const ry = lerp(58, 94, relief);
  // 朝京方向的蓝色虚线：本来是接应路线
  ctx.save();
  ctx.setLineDash([3, 4]);
  line(ctx, 270, 40, 270, 60, `rgba(110, 167, 194, ${0.35 - cut * 0.2})`, 1);
  ctx.setLineDash([]);
  ctx.restore();
  drawArmyCluster(ctx, rx, ry, 'ally', 6, 90, 1.45, 1 - cut * 0.28);
  // 红点从北面截断，围成一个很小的圈：援军出不去
  if (cut > 0) {
    ctx.save();
    ctx.globalAlpha *= cut;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      drawArmyDot(ctx, rx + Math.cos(a) * 15, ry + Math.sin(a) * 11 - 2, 'enemy', 1.25);
    }
    ctx.restore();
  }
  // 南面主攻：红点更密，已经压到城下
  if (close > 0.5) {
    ctx.save();
    ctx.globalAlpha *= (close - 0.5) * 2;
    drawArmyDot(ctx, 244, 214, 'enemy', 1.7);
    drawArmyDot(ctx, 252, 220, 'enemy', 1.5);
    drawArmyDot(ctx, 236, 220, 'enemy', 1.5);
    ctx.restore();
  }

  // 合围虚线
  if (t > 2.4) {
    const ring = clamp((t - 2.4) / 1.5, 0, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(160, 52, 42, ${0.50 * ring})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(244, 136, 96, 66, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 合围方向的小箭头
    for (const [ax, ay, rot] of [[244, 70, 0], [148, 136, Math.PI / 2], [340, 136, -Math.PI / 2], [244, 202, Math.PI]]) {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(170, 58, 44, ${0.65 * ring})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-5, -7);
      ctx.lineTo(5, -7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 电报纸条
  const slip = ease(clamp((t - 2.0) / 0.8, 0, 1));
  const sx = 38;
  const sy = lerp(216, 182, slip);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.04);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(4, 4, 198, 62);
  fill(ctx, '#ddd3b9', 0, 0, 198, 62);
  line(ctx, 0.5, 0.5, 197.5, 0.5, 'rgba(71, 56, 37, 0.7)', 1);
  line(ctx, 0.5, 61.5, 197.5, 61.5, 'rgba(71, 56, 37, 0.35)', 1);
  text(ctx, '北线 · 急电', 7, 4, INK_SOFT, FONT_12, 'left');
  text(ctx, '援军受阻，退守山口。', 7, 21, INK, FONT_12, 'left');
  text(ctx, '勿外传', 7, 43, RED, FONT_12, 'left');
  // 红铅笔圈住“受阻”
  ctx.strokeStyle = 'rgba(150, 48, 39, 0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(44, 27, 20, 9, -0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  vignette(ctx, 0.48);
  grain(ctx, t);
}

/**
 * 第四段：主席桌面。名牌、第一人称的手、响铃的电话。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawIdentityShot(ctx, t) {
  fill(ctx, '#06090c', 0, 0, 480, 270);

  // 窗：冷光背景
  const wx = 84;
  const wy = 28;
  const ww = 312;
  const wh = 146;
  fill(ctx, '#030507', wx - 8, wy - 8, ww + 16, wh + 16);
  fill(ctx, '#0b141b', wx, wy, ww, wh);
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#07121a');
  sky.addColorStop(0.6, '#12232e');
  sky.addColorStop(1, '#2a3b44');
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  // 窗外城市剪影
  fill(ctx, '#05090d', wx, wy + wh - 46, ww, 46);
  for (let i = 0; i < 9; i += 1) {
    const bx = wx + 10 + i * 34;
    const bh = 8 + rand(i + 9) * 18;
    fill(ctx, '#05090d', bx, wy + wh - 46 - bh, 23, bh);
    fill(ctx, `rgba(240, 180, 90, ${0.25 + rand(i + 3) * 0.3})`, bx + 4, wy + wh - 44, 2, 2);
  }
  // 远处火光
  const wflash = Math.max(0, Math.sin(t * 0.9 - 0.7)) * (t > 1.0 ? 1 : 0);
  const fire = ctx.createRadialGradient(286, wy + wh - 40, 1, 286, wy + wh - 40, 60);
  fire.addColorStop(0, `rgba(255, 150, 65, ${0.16 + wflash * 0.10})`);
  fire.addColorStop(1, 'rgba(255, 150, 65, 0)');
  ctx.fillStyle = fire;
  ctx.fillRect(230, wy + wh - 96, 120, 96);
  // 远处一闪而过的炮火，把窗框照出一点轮廓
  if (wflash > 0.3) {
    ctx.fillStyle = `rgba(255, 170, 78, ${0.05 * wflash})`;
    ctx.fillRect(wx, wy, ww, wh);
  }
  // 窗棂
  ctx.strokeStyle = '#17110c';
  ctx.lineWidth = 7;
  ctx.strokeRect(wx, wy, ww, wh);
  fill(ctx, '#17110c', wx + ww / 2 - 3, wy, 6, wh);
  for (let i = 0; i < 3; i += 1) {
    fill(ctx, '#17110c', wx, wy + 12 + i * 44, ww, 4);
  }

  // 厚窗帘：只留中间一条窗，像把外面的坏消息挡了一半
  for (const side of [-1, 1]) {
    const cx = side < 0 ? 44 : 384;
    fill(ctx, '#0c0908', cx, 12, 52, 158);
    for (let i = 0; i < 5; i += 1) {
      const fold = cx + 7 + i * 9;
      line(ctx, fold, 14, fold + side * 3, 168, 'rgba(82, 58, 43, 0.20)', 2);
      line(ctx, fold + 2, 16, fold + 2, 166, 'rgba(0, 0, 0, 0.22)', 1);
    }
    line(ctx, cx + (side < 0 ? 50 : 1), 14, cx + (side < 0 ? 50 : 1), 168, 'rgba(170, 132, 77, 0.28)', 1);
  }
  // 窗帘杆
  fill(ctx, '#17110c', 28, 10, 424, 3);
  fill(ctx, 'rgba(170, 132, 77, 0.28)', 28, 10, 424, 1);
  for (const cx of [30, 448]) {
    ctx.fillStyle = '#a37b3d';
    ctx.beginPath();
    ctx.arc(cx, 11, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 雪
  for (let i = 0; i < 26; i += 1) {
    const x = wx + ((rand(i + 30) * ww + t * 3) % ww);
    const y = wy + ((rand(i + 60) * wh + t * (2 + rand(i) * 3)) % wh);
    fill(ctx, 'rgba(220, 230, 232, 0.30)', x, y, 1, 1);
  }

  // 桌面
  const desk = ctx.createLinearGradient(0, 162, 0, 270);
  desk.addColorStop(0, '#4a2f1d');
  desk.addColorStop(0.45, '#2b1a10');
  desk.addColorStop(1, '#120b07');
  ctx.fillStyle = desk;
  ctx.beginPath();
  ctx.moveTo(-10, 164);
  ctx.lineTo(490, 164);
  ctx.lineTo(490, 270);
  ctx.lineTo(-10, 270);
  ctx.closePath();
  ctx.fill();
  line(ctx, -10, 164, 490, 164, 'rgba(120, 82, 48, 0.55)', 2);
  // 木纹
  for (let i = 0; i < 7; i += 1) {
    line(ctx, -20 + i * 88, 270, 40 + i * 76, 168, `rgba(104, 70, 40, ${0.09 + rand(i) * 0.08})`, 1);
  }

  // 台灯
  const lampOn = t > 0.15;
  const flick = 0.88 + Math.sin(t * 12) * 0.05;
  fill(ctx, '#1a130d', 42, 190, 40, 8);
  fill(ctx, '#2b2016', 58, 150, 5, 42);
  poly(ctx, [{ x: 44, y: 140 }, { x: 84, y: 140 }, { x: 94, y: 164 }, { x: 34, y: 164 }], '#2b2016');
  fill(ctx, '#4a3320', 44, 140, 40, 2);
  if (lampOn) {
    fill(ctx, `rgba(255, 228, 160, ${0.75 * flick})`, 60, 154, 8, 5);
    const cone = ctx.createLinearGradient(0, 160, 0, 246);
    cone.addColorStop(0, `rgba(255, 205, 125, ${0.25 * flick})`);
    cone.addColorStop(1, 'rgba(255, 205, 125, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(42, 164);
    ctx.lineTo(90, 164);
    ctx.lineTo(160, 256);
    ctx.lineTo(-20, 256);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(64, 156, 2, 64, 156, 60);
    glow.addColorStop(0, `rgba(255, 230, 170, ${0.42 * flick})`);
    glow.addColorStop(0.45, `rgba(240, 180, 90, ${0.12 * flick})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 96, 150, 130);
  }

  // 桌上的纸/文件
  ctx.save();
  ctx.translate(206, 188);
  ctx.rotate(-0.035);
  fill(ctx, 'rgba(0,0,0,0.34)', 3, 3, 122, 56);
  fill(ctx, '#cfc4a9', 0, 0, 122, 56);
  line(ctx, 0.5, 0.5, 121.5, 0.5, 'rgba(63, 49, 33, 0.6)', 1);
  for (let i = 0; i < 5; i += 1) {
    fill(ctx, 'rgba(70, 58, 41, 0.35)', 9, 10 + i * 8, 70 + rand(i + 7) * 28, 1);
  }
  text(ctx, '绝密', 92, 7, RED, FONT_12, 'left');
  ctx.restore();

  // 名牌：身份的核心。放在灯影边上，不压住电话。
  ctx.save();
  ctx.translate(94, 202);
  ctx.rotate(-0.018);
  fill(ctx, 'rgba(0,0,0,0.50)', 4, 5, 216, 40);
  const brass = ctx.createLinearGradient(0, 0, 216, 40);
  brass.addColorStop(0, BRASS_LIGHT);
  brass.addColorStop(0.36, BRASS);
  brass.addColorStop(0.72, '#8d6a34');
  brass.addColorStop(1, BRASS_DARK);
  fill(ctx, brass, 0, 0, 216, 40);
  line(ctx, 0.5, 0.5, 215.5, 0.5, 'rgba(255, 240, 198, 0.72)', 1);
  line(ctx, 0.5, 39.5, 215.5, 39.5, 'rgba(42, 28, 11, 0.9)', 1);
  line(ctx, 0.5, 0.5, 0.5, 39.5, 'rgba(255, 240, 198, 0.35)', 1);
  text(ctx, '北岭城防委员会', 108, 4, '#2b1d0c', FONT_12, 'center');
  spaced(ctx, '主  席', 108, 19, 16, 5, '#241808');
  fill(ctx, '#5a3f1c', 202, 8, 2, 2);
  fill(ctx, '#5a3f1c', 12, 33, 2, 2);
  ctx.restore();

  // 电话
  const ringOn = t > 1.25;
  const shake = ringOn ? Math.sin(t * 55) * 1.1 : 0;
  const px = 316 + shake;
  const py = 172;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(352, 214, 44, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  fill(ctx, '#08090a', px, py, 76, 36);
  fill(ctx, '#232326', px + 2, py + 2, 72, 3);
  fill(ctx, '#050506', px, py + 33, 76, 3);
  // 拨号盘
  ctx.fillStyle = '#1b1b1e';
  ctx.beginPath();
  ctx.arc(px + 40, py + 20, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#070708';
  ctx.beginPath();
  ctx.arc(px + 40, py + 20, 7, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    fill(ctx, '#303034', px + 40 + Math.cos(a) * 10, py + 20 + Math.sin(a) * 10, 1, 1);
  }
  // 听筒
  fill(ctx, '#151517', px + 4, py - 8, 68, 8);
  fill(ctx, '#2a2a2e', px + 6, py - 10, 10, 10);
  fill(ctx, '#2a2a2e', px + 60, py - 10, 10, 10);
  fill(ctx, '#0a0a0b', px + 22, py - 6, 28, 3);
  // 指示灯
  const pulse = 0.5 + Math.sin(t * 18) * 0.4;
  fill(ctx, ringOn ? `rgba(220, 70, 50, ${pulse})` : '#3a1a16', px + 10, py + 8, 3, 3);
  if (ringOn) {
    const glow = ctx.createRadialGradient(px + 11, py + 9, 1, px + 11, py + 9, 22);
    glow.addColorStop(0, `rgba(220, 70, 50, ${0.2 * pulse})`);
    glow.addColorStop(1, 'rgba(220, 70, 50, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - 12, py - 16, 48, 48);
    // 铃声弧线
    ctx.strokeStyle = `rgba(220, 100, 70, ${0.12 + pulse * 0.12})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(px + 4, py - 6, 14 + i * 7, -2.5, -0.8);
      ctx.stroke();
    }
  }
  // 电话线
  ctx.strokeStyle = '#080809';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 2, py + 34);
  ctx.bezierCurveTo(px - 22, py + 42, px - 42, py + 52, px - 48, py + 72);
  ctx.stroke();

  // 第一人称的手：从右下伸向电话。只画手和袖口，不露脸。
  const reach = ease(clamp((t - 0.75) / 2.5, 0, 1));
  const hx = lerp(504, 370, reach);
  const hy = lerp(302, 176, reach);
  drawHand(ctx, hx, hy, t, reach);

  vignette(ctx, 0.56);
  grain(ctx, t);
}

// ---------------------------------------------------------------------------
// 人物/道具
// ---------------------------------------------------------------------------

/** @param {CanvasRenderingContext2D} ctx */
function drawNewsboy(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 2, 8, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  fill(ctx, '#1a232b', x, y - 20, 6, 20);
  fill(ctx, '#0d1419', x - 2, y - 24, 10, 5);
  fill(ctx, '#1a232b', x + 7, y - 15, 3, 9);
  fill(ctx, '#1a232b', x - 2, y - 8, 3, 8);
  fill(ctx, '#d9cfb4', x + 8, y - 18, 15, 10);
  fill(ctx, 'rgba(143,47,39,0.8)', x + 9, y - 16, 13, 1);
  fill(ctx, 'rgba(70,58,41,0.6)', x + 10, y - 13, 9, 1);
  fill(ctx, 'rgba(70,58,41,0.6)', x + 10, y - 10, 7, 1);
  text(ctx, '报', x - 1, y - 30, 'rgba(232, 220, 190, 0.65)', FONT_8, 'center');
  // 哈气
  ctx.fillStyle = `rgba(220, 228, 226, ${0.06 + Math.sin(t * 2 + x) * 0.02})`;
  ctx.beginPath();
  ctx.ellipse(x + 12, y - 25, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCivilian(ctx, x, y, h, seed, t, paper) {
  const sway = Math.sin(t * 0.6 + seed) * 0.4;
  const body = '#10171d';
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 1, 5, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  fill(ctx, body, x + 1 + sway, y - h, 5, h - 3);
  fill(ctx, body, x + Math.round(sway), y - h - 5, 7, 6);
  // 帽子
  fill(ctx, '#0a1014', x - 1 + sway, y - h - 6, 9, 2);
  fill(ctx, '#0a1014', x + 1 + sway, y - h - 10, 5, 4);
  // 腿
  line(ctx, x + 2, y - 3, x + 1, y, 'rgba(16, 23, 29, 0.9)', 2);
  line(ctx, x + 5, y - 3, x + 6, y, 'rgba(16, 23, 29, 0.9)', 2);
  // 冷色轮廓
  line(ctx, x + 1 + sway, y - h, x + 1 + sway, y - 3, 'rgba(160, 190, 205, 0.12)', 1);
  if (paper) {
    fill(ctx, '#cfc4a9', x + 6, y - h + 2, 9, 12);
    fill(ctx, 'rgba(143, 47, 39, 0.7)', x + 7, y - h + 4, 7, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSoldier(ctx, x, y, h, t, opts = {}) {
  const slump = opts.slump ?? 0.2;
  const sway = Math.sin(t * 2.1 + x) * 0.8;
  const body = '#121a20';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 2, 6, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // 身体（略前倾）
  const lean = slump * 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-lean * 0.02);
  fill(ctx, body, -2, -h + 4, 7, h - 7);
  fill(ctx, '#0b1116', -2, -h + 3, 7, 3);
  // 头/钢盔
  ctx.fillStyle = '#0b1116';
  ctx.beginPath();
  ctx.arc(1.5, -h + 1, 4, Math.PI, 0);
  ctx.fill();
  fill(ctx, '#0b1116', -3, -h + 1, 9, 2);
  // 腿
  const step = Math.sin(t * 3.1 + x) * 2;
  line(ctx, 0, -4, -1 + step, 2, 'rgba(15, 22, 27, 0.95)', 2);
  line(ctx, 3, -4, 5 - step, 2, 'rgba(15, 22, 27, 0.95)', 2);
  // 冷光轮廓
  line(ctx, -2, -h + 4, -2, -4, 'rgba(150, 185, 200, 0.14)', 1);
  // 绷带
  if (opts.bandage) {
    fill(ctx, 'rgba(220, 214, 198, 0.75)', -1, -h + 1, 5, 2);
    fill(ctx, 'rgba(220, 214, 198, 0.45)', 3, -h + 5, 3, 2);
  }
  // 拐杖
  if (opts.crutch) {
    line(ctx, -5, -h + 6, -8, 2, 'rgba(80, 62, 42, 0.9)', 1);
    line(ctx, -8, 2, -6, 3, 'rgba(80, 62, 42, 0.8)', 1);
  }
  ctx.restore();

  // 旗：蓝灰底、破口
  if (opts.flag) {
    line(ctx, x + 5, y, x + 5, y - h - 20, 'rgba(70, 56, 38, 0.95)', 2);
    const wave = Math.sin(t * 2.4) * 2;
    poly(ctx, [
      { x: x + 6, y: y - h - 19 },
      { x: x + 27 + wave, y: y - h - 16 },
      { x: x + 24 + wave, y: y - h - 6 },
      { x: x + 17, y: y - h - 8 },
      { x: x + 13, y: y - h - 4 },
      { x: x + 6, y: y - h - 6 },
    ], 'rgba(46, 66, 80, 0.95)');
    fill(ctx, 'rgba(200, 215, 220, 0.35)', x + 7, y - h - 17, 16, 1);
    fill(ctx, 'rgba(143, 47, 39, 0.7)', x + 7, y - h - 14, 9, 2);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawStretcher(ctx, x, y, t) {
  // 两个担架兵
  drawSoldier(ctx, x - 6, y + 2, 16, t + 1, { slump: 0.4 });
  drawSoldier(ctx, x + 28, y + 2, 16, t + 2, { slump: 0.3 });
  line(ctx, x - 6, y - 8, x + 30, y - 8, 'rgba(70, 56, 38, 0.9)', 2);
  fill(ctx, '#c9c2b0', x - 4, y - 10, 38, 6);
  fill(ctx, 'rgba(40, 44, 44, 0.55)', x + 2, y - 12, 26, 4);
  fill(ctx, 'rgba(220, 214, 198, 0.5)', x + 6, y - 13, 10, 2);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawTruck(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x + 34, y + 16, 38, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // 车厢
  fill(ctx, '#151d21', x, y - 12, 50, 20);
  fill(ctx, '#0b1014', x, y - 14, 52, 4);
  fill(ctx, 'rgba(200, 218, 225, 0.14)', x, y - 14, 52, 1);
  // 篷布/伤员剪影
  fill(ctx, '#222b2e', x + 5, y - 10, 40, 9);
  for (let i = 0; i < 4; i += 1) {
    fill(ctx, '#0a0e11', x + 8 + i * 9, y - 8, 5, 3);
  }
  // 驾驶室
  fill(ctx, '#0b1115', x + 50, y - 14, 20, 22);
  fill(ctx, '#141d23', x + 52, y - 10, 12, 8);
  fill(ctx, '#0a0e11', x + 52, y - 10, 12, 2);
  // 车轮
  for (const wx of [x + 12, x + 42, x + 60]) {
    ctx.fillStyle = '#060809';
    ctx.beginPath();
    ctx.arc(wx, y + 9, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 170, 175, 0.14)';
    ctx.beginPath();
    ctx.arc(wx, y + 9, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 车灯
  const glow = 0.5 + Math.sin(t * 4) * 0.1;
  fill(ctx, `rgba(240, 190, 100, ${glow})`, x + 69, y - 7, 2, 2);
  const light = ctx.createRadialGradient(x + 72, y - 6, 1, x + 72, y - 6, 20);
  light.addColorStop(0, `rgba(240, 190, 100, ${0.12 * glow})`);
  light.addColorStop(1, 'rgba(240, 190, 100, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(x + 50, y - 26, 40, 40);
}

/**
 * 红点/蓝点：作战图上的军队。红色是南境，蓝色是北面援军。
 * 不用字，靠颜色和集群形状读。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {'enemy'|'ally'} side
 * @param {number} count
 * @param {number} seed
 * @param {number} scale
 * @param {number} alpha
 */
function drawArmyCluster(ctx, cx, cy, side, count, seed, scale = 1, alpha = 1) {
  const offsets = [
    [-6, 0], [0, -5], [6, 0], [0, 5],
    [-4, -5], [4, 5], [-4, 5], [4, -5], [0, 0],
  ];
  ctx.save();
  ctx.globalAlpha *= alpha;
  // 集群底下的弱光，让红/蓝点在沙面上浮起来
  const glowColor = side === 'enemy' ? 'rgba(184, 64, 44, ALPHA)' : 'rgba(88, 143, 170, ALPHA)';
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26 * scale);
  g.addColorStop(0, glowColor.replace('ALPHA', '0.14'));
  g.addColorStop(1, glowColor.replace('ALPHA', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(cx - 30 * scale, cy - 30 * scale, 60 * scale, 60 * scale);

  for (let i = 0; i < count; i += 1) {
    const off = offsets[i % offsets.length];
    const jx = (rand(seed + i * 3) - 0.5) * 2.4;
    const jy = (rand(seed + i * 7 + 9) - 0.5) * 2.0;
    drawArmyDot(ctx, cx + off[0] * scale + jx, cy + off[1] * scale + jy, side, scale * (0.92 + rand(seed + i) * 0.16));
  }
  ctx.restore();
}

/**
 * 单颗军棋圆点：有阴影、顶光、暗边，近看像黄铜/珐琅棋子。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {'enemy'|'ally'} side
 * @param {number} scale
 */
function drawArmyDot(ctx, x, y, side, scale = 1) {
  const r = 3.05 * scale;
  const top = side === 'enemy' ? '#cf6750' : '#84aec2';
  const mid = side === 'enemy' ? '#a33a2c' : '#3d6b86';
  const low = side === 'enemy' ? '#5b1b15' : '#193544';
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(x + 1.2, y + 1.8, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  // 暗边
  ctx.fillStyle = low;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // 主体
  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.arc(x, y - 0.4, r - 0.7, 0, Math.PI * 2);
  ctx.fill();
  // 顶部受光
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.34, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  // 一点高光
  ctx.fillStyle = 'rgba(255, 238, 205, 0.55)';
  ctx.beginPath();
  ctx.arc(x - r * 0.42, y - r * 0.45, Math.max(0.6, r * 0.15), 0, Math.PI * 2);
  ctx.fill();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCounter(ctx, x, y, label, enemy, scale = 1) {
  const w = 16 * scale;
  const h = 10 * scale;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(x - w / 2 + 2, y - h / 2 + 2, w, h);
  ctx.fillStyle = enemy ? '#7f2b24' : '#314b5a';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = enemy ? 'rgba(180, 70, 55, 0.9)' : 'rgba(90, 130, 150, 0.9)';
  ctx.fillRect(x - w / 2, y - h / 2, w, 1);
  ctx.strokeStyle = 'rgba(20, 15, 10, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1);
  text(ctx, label, x, y - 3.5, 'rgba(235, 226, 205, 0.9)', FONT_8, 'center');
}

/** @param {CanvasRenderingContext2D} ctx */
function drawArrow(ctx, x1, y1, x2, y2, color, width) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const mx = lerp(x1, x2, 0.92);
  const my = lerp(y1, y2, 0.92);
  line(ctx, x1, y1, mx, my, color, width);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(mx + Math.cos(a) * 5, my + Math.sin(a) * 5);
  ctx.lineTo(mx + Math.cos(a + 2.4) * 5, my + Math.sin(a + 2.4) * 5);
  ctx.lineTo(mx + Math.cos(a - 2.4) * 5, my + Math.sin(a - 2.4) * 5);
  ctx.closePath();
  ctx.fill();
}

/**
 * 第一人称的手：只画右手和袖口，避免脸部/人物关系。
 * 手指朝左伸向听筒；手臂从右下入画，袖口压出一道暖光。
 * @param {CanvasRenderingContext2D} ctx
 */
function drawHand(ctx, x, y, t, reach) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.055 + reach * 0.018);
  ctx.scale(0.82, 0.82);

  // 手在桌面的影子
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(22, 38, 48, 8, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // 袖子和前臂
  poly(ctx, [
    { x: 18, y: 14 },
    { x: 112, y: 45 },
    { x: 112, y: 112 },
    { x: 2, y: 46 },
  ], '#0a0d11');
  poly(ctx, [
    { x: 16, y: 17 },
    { x: 104, y: 47 },
    { x: 106, y: 58 },
    { x: 8, y: 30 },
  ], '#171d23');
  // 前臂的褶皱与冷光边
  line(ctx, 26, 20, 100, 49, 'rgba(155, 171, 176, 0.14)', 1);
  line(ctx, 34, 33, 84, 57, 'rgba(0, 0, 0, 0.22)', 1);
  line(ctx, 14, 15, 6, 28, 'rgba(240, 190, 120, 0.18)', 1);

  // 袖口
  poly(ctx, [
    { x: 8, y: 8 },
    { x: 28, y: 17 },
    { x: 25, y: 31 },
    { x: 3, y: 22 },
  ], '#1e262d');
  line(ctx, 8, 8, 28, 17, 'rgba(198, 211, 212, 0.22)', 1);
  line(ctx, 3, 22, 25, 31, 'rgba(0, 0, 0, 0.38)', 1);
  fill(ctx, '#0b0f13', 10, 11, 2, 2);
  fill(ctx, '#0b0f13', 19, 17, 2, 2);

  // 手指：先画，再用手背压住指根
  const skin = '#85624b';
  const skinLight = '#a98265';
  const skinDark = '#644936';
  poly(ctx, [{ x: 9, y: 1 }, { x: -19, y: 0 }, { x: -19, y: 4 }, { x: 9, y: 6 }], skinLight);
  poly(ctx, [{ x: 9, y: 7 }, { x: -22, y: 6 }, { x: -22, y: 10 }, { x: 9, y: 12 }], skin);
  poly(ctx, [{ x: 9, y: 13 }, { x: -20, y: 13 }, { x: -20, y: 17 }, { x: 9, y: 19 }], skin);
  poly(ctx, [{ x: 9, y: 20 }, { x: -15, y: 21 }, { x: -15, y: 25 }, { x: 9, y: 26 }], skinDark);
  // 指缝和关节
  line(ctx, 8, 6, -20, 5, 'rgba(64, 45, 33, 0.62)', 1);
  line(ctx, 8, 12, -23, 11, 'rgba(64, 45, 33, 0.62)', 1);
  line(ctx, 8, 19, -21, 18, 'rgba(64, 45, 33, 0.56)', 1);
  line(ctx, 1, 2, 1, 25, 'rgba(240, 196, 145, 0.10)', 1);
  // 指节/指尖的暖光，避免整只手读成一块
  line(ctx, -7, 2, -7, 4, 'rgba(242, 198, 148, 0.24)', 1);
  line(ctx, -9, 8, -9, 10, 'rgba(242, 198, 148, 0.20)', 1);
  line(ctx, -8, 14, -8, 16, 'rgba(242, 198, 148, 0.16)', 1);

  // 手背
  poly(ctx, [
    { x: 6, y: 3 },
    { x: 24, y: 6 },
    { x: 28, y: 18 },
    { x: 24, y: 29 },
    { x: 8, y: 30 },
    { x: 1, y: 22 },
    { x: 1, y: 9 },
  ], skin);
  // 拇指
  poly(ctx, [
    { x: 10, y: 4 },
    { x: 16, y: -5 },
    { x: 22, y: -2 },
    { x: 20, y: 9 },
  ], skinLight);
  line(ctx, 15, -4, 19, 8, 'rgba(78, 56, 42, 0.45)', 1);
  // 手背高光和阴影
  line(ctx, 6, 4, 4, 21, 'rgba(240, 196, 145, 0.34)', 1);
  line(ctx, 23, 7, 27, 18, 'rgba(240, 196, 145, 0.20)', 1);
  line(ctx, 8, 29, 24, 28, 'rgba(55, 38, 28, 0.4)', 1);
  line(ctx, 25, 9, 25, 25, 'rgba(70, 48, 35, 0.3)', 1);

  ctx.restore();
}
