// @ts-check

/**
 * 第四段：主席桌面的情况通报。
 * 这是城防委员会对外上报的报表口径：粮 20 / 煤 25 / 弹 15，
 * 与真实库存（10/14/12）的落差，由紧接着的电话拆穿。
 * 不是旁白，是桌面上的纸。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';

const PAPER = '#d7ccb0';
const PAPER_LIGHT = '#e3d9bf';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const RED = '#8f2f27';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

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

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawBriefShot(ctx, t) {
  fill(ctx, '#07090b', 0, 0, 480, 270);

  // 桌面：暖木、灯影
  const desk = ctx.createLinearGradient(0, 0, 0, 270);
  desk.addColorStop(0, '#1b100a');
  desk.addColorStop(0.52, '#392315');
  desk.addColorStop(1, '#140c08');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, 480, 270);
  for (let i = 0; i < 8; i += 1) {
    line(ctx, -20 + i * 72, 270, 22 + i * 70, 0, `rgba(100, 64, 36, ${0.07 + rand(i) * 0.06})`, 1);
  }

  // 台灯的光从左上压下来
  const lamp = ctx.createRadialGradient(82, 12, 6, 82, 12, 250);
  lamp.addColorStop(0, 'rgba(255, 200, 116, 0.32)');
  lamp.addColorStop(0.35, 'rgba(228, 150, 68, 0.13)');
  lamp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, 480, 270);

  // 极慢推近，最后停在数字上
  const push = 1 + Math.min(0.035, t * 0.004);
  ctx.save();
  ctx.translate(240, 140);
  ctx.scale(push, push);
  ctx.translate(-240, -140);

  // 桌面上的纸：稍微倾斜
  ctx.save();
  ctx.translate(248, 138);
  ctx.rotate(-0.012);
  const w = 360;
  const h = 214;
  const x = -w / 2;
  const y = -h / 2;
  fill(ctx, 'rgba(0,0,0,0.56)', x + 7, y + 9, w, h);
  fill(ctx, PAPER, x, y, w, h);
  fill(ctx, PAPER_LIGHT, x + 2, y + 2, w - 4, 2);
  line(ctx, x + 1, y + 1, x + w - 1, y + 1, 'rgba(70, 55, 36, 0.55)', 1);
  line(ctx, x + 1, y + h - 1, x + w - 1, y + h - 1, 'rgba(70, 55, 36, 0.42)', 1);

  // 纸纹
  for (let i = 0; i < 20; i += 1) {
    fill(ctx, 'rgba(105, 88, 61, 0.035)', x + 8 + rand(i) * (w - 16), y + 8 + rand(i + 20) * (h - 16), 1 + rand(i + 40) * 10, 1);
  }

  // 抬头
  text(ctx, '北岭城防委员会', x + 22, y + 14, INK, FONT_12, 'left');
  text(ctx, '情况通报', x + 22, y + 32, INK_SOFT, FONT_12, 'left');
  text(ctx, '第 1 天 05:10', x + w - 22, y + 16, INK_SOFT, FONT_12, 'right');
  text(ctx, '绝密', x + w - 22, y + 32, 'rgba(143, 47, 39, 0.9)', FONT_12, 'right');
  line(ctx, x + 20, y + 52, x + w - 20, y + 52, RED, 2);
  line(ctx, x + 20, y + 57, x + w - 20, y + 57, 'rgba(80, 64, 44, 0.38)', 1);

  // 第一栏：北线/援军。左右对照，像一份真正的军情通报。
  text(ctx, '北线', x + 24, y + 66, INK, FONT_12, 'left');
  text(ctx, '铁路中断', x + 72, y + 66, RED, FONT_12, 'left');
  text(ctx, '援军', x + 24, y + 86, INK, FONT_12, 'left');
  text(ctx, '日期不明', x + 72, y + 86, INK, FONT_12, 'left');
  text(ctx, '南门', x + 208, y + 66, INK, FONT_12, 'left');
  text(ctx, '敌距 6 公里', x + 250, y + 66, RED, FONT_12, 'left');
  text(ctx, '围城', x + 208, y + 86, INK, FONT_12, 'left');
  text(ctx, '第 17 日', x + 250, y + 86, INK, FONT_12, 'left');

  // 资源：三列大字，像被人用铅笔反复点过
  const rowY = y + 106;
  line(ctx, x + 20, rowY, x + w - 20, rowY, 'rgba(80, 64, 44, 0.28)', 1);
  const nums = [
    { label: '粮', value: '20', unit: '日', cx: x + 54 },
    { label: '煤', value: '25', unit: '日', cx: x + 150 },
    { label: '弹', value: '15', unit: '日', cx: x + 246 },
  ];
  for (const item of nums) {
    text(ctx, item.label, item.cx - 10, rowY + 8, INK_SOFT, FONT_12, 'left');
    text(ctx, item.value, item.cx - 12, rowY + 24, INK, FONT_24, 'left');
    text(ctx, item.unit, item.cx + 32, rowY + 30, INK_SOFT, FONT_12, 'left');
  }

  // 铅笔圈：粮 20。玩家能感到这个数字有多轻。
  const circleP = ease(clamp((t - 1.1) / 1.6, 0, 1));
  if (circleP > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(147, 50, 40, ${0.76 * circleP})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(x + 55, rowY + 36, 27 * circleP, 16 * circleP, -0.06, 0, Math.PI * 2);
    ctx.stroke();
    // 手绘的重复线
    ctx.strokeStyle = `rgba(147, 50, 40, ${0.45 * circleP})`;
    ctx.beginPath();
    ctx.ellipse(x + 56, rowY + 35, 30 * circleP, 14 * circleP, 0.04, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 下方：人口与一句冷静的结论
  text(ctx, '人口', x + 24, y + 160, INK_SOFT, FONT_12, 'left');
  text(ctx, '260,000', x + 64, y + 160, INK, FONT_12, 'left');
  text(ctx, '守军', x + 190, y + 160, INK_SOFT, FONT_12, 'left');
  text(ctx, '7,000', x + 230, y + 160, INK, FONT_12, 'left');
  line(ctx, x + 20, y + 178, x + w - 20, y + 178, 'rgba(80, 64, 44, 0.28)', 1);
  text(ctx, '结论：按现存量，粮食可支到解冻前一日。', x + 24, y + 184, INK_SOFT, FONT_12, 'left');
  text(ctx, '—— 后勤处', x + w - 24, y + 200, 'rgba(90, 80, 64, 0.8)', FONT_12, 'right');

  // 纸角
  poly(ctx, [
    { x: x + w - 20, y: y + h },
    { x: x + w, y: y + h - 20 },
    { x: x + w, y: y + h },
  ], 'rgba(76, 62, 42, 0.32)');

  ctx.restore();

  // 第一人称的手：拿铅笔，从右侧进入，停在“粮 20”上。
  const reach = ease(clamp((t - 0.45) / 2.0, 0, 1));
  const hx = lerp(486, 340, reach);
  const hy = lerp(288, 218, reach);
  drawHandWithPencil(ctx, hx, hy, t, reach);

  // 电话在画面右侧边缘，先是暗的，最后红灯亮起
  const alert = clamp((t - 4.6) / 0.8, 0, 1);
  ctx.save();
  ctx.globalAlpha *= 0.55;
  fill(ctx, '#08090a', 414, 172, 54, 28);
  fill(ctx, '#191a1c', 416, 174, 50, 2);
  fill(ctx, '#2a2a2e', 418, 164, 48, 6);
  ctx.restore();
  if (alert > 0) {
    const pulse = 0.55 + Math.sin(t * 16) * 0.35;
    fill(ctx, `rgba(210, 64, 46, ${alert * pulse})`, 462, 184, 2, 2);
    const g = ctx.createRadialGradient(463, 185, 1, 463, 185, 22);
    g.addColorStop(0, `rgba(210, 64, 46, ${0.13 * alert * pulse})`);
    g.addColorStop(1, 'rgba(210, 64, 46, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(438, 160, 48, 48);
  }

  ctx.restore();

  // 暗角与颗粒
  const v = ctx.createRadialGradient(240, 136, 76, 240, 136, 300);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.7, 'rgba(0,0,0,0.20)');
  v.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 480, 270);

  const frame = Math.floor(t * 12);
  for (let i = 0; i < 64; i += 1) {
    const gx = Math.floor(rand(i * 3 + frame * 7) * 480);
    const gy = Math.floor(rand(i * 5 + frame * 11) * 270);
    ctx.fillStyle = rand(i + frame) > 0.5 ? 'rgba(240,230,205,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(gx, gy, 1, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawHandWithPencil(ctx, x, y, t, reach) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.12 + reach * 0.025);
  ctx.scale(0.68, 0.68);

  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(28, 34, 50, 8, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // 袖子
  poly(ctx, [
    { x: 20, y: 8 },
    { x: 112, y: 40 },
    { x: 108, y: 104 },
    { x: 6, y: 42 },
  ], '#0a0d10');
  poly(ctx, [
    { x: 18, y: 12 },
    { x: 102, y: 43 },
    { x: 102, y: 55 },
    { x: 10, y: 26 },
  ], '#171d22');
  line(ctx, 26, 16, 100, 46, 'rgba(160, 176, 180, 0.13)', 1);
  line(ctx, 22, 30, 84, 56, 'rgba(0,0,0,0.25)', 1);

  // 袖口
  poly(ctx, [
    { x: 8, y: 3 },
    { x: 27, y: 12 },
    { x: 24, y: 27 },
    { x: 3, y: 18 },
  ], '#202930');
  line(ctx, 8, 3, 27, 12, 'rgba(200, 212, 213, 0.20)', 1);

  // 手指
  const skin = '#8a6851';
  const skinLight = '#ac866a';
  const skinDark = '#674b39';
  poly(ctx, [{ x: 8, y: -2 }, { x: -14, y: -2 }, { x: -14, y: 3 }, { x: 8, y: 4 }], skinLight);
  poly(ctx, [{ x: 8, y: 4 }, { x: -17, y: 5 }, { x: -17, y: 9 }, { x: 8, y: 10 }], skin);
  poly(ctx, [{ x: 8, y: 10 }, { x: -15, y: 12 }, { x: -15, y: 16 }, { x: 8, y: 17 }], skin);
  poly(ctx, [{ x: 8, y: 17 }, { x: -11, y: 19 }, { x: -11, y: 23 }, { x: 8, y: 24 }], skinDark);

  // 手背
  poly(ctx, [
    { x: 6, y: 0 },
    { x: 23, y: 4 },
    { x: 27, y: 15 },
    { x: 23, y: 26 },
    { x: 8, y: 27 },
    { x: 1, y: 20 },
    { x: 1, y: 7 },
  ], skin);
  poly(ctx, [
    { x: 10, y: 3 },
    { x: 16, y: -6 },
    { x: 22, y: -4 },
    { x: 20, y: 7 },
  ], skinLight);
  line(ctx, 6, 1, 4, 19, 'rgba(242, 198, 148, 0.30)', 1);
  line(ctx, 23, 5, 26, 17, 'rgba(242, 198, 148, 0.18)', 1);
  line(ctx, 8, 26, 23, 25, 'rgba(54, 36, 26, 0.42)', 1);

  // 铅笔：从手指间伸向左上方，笔尖落在“弹 15”附近
  const tilt = 0.58;
  ctx.save();
  ctx.translate(-2, 6);
  ctx.rotate(tilt);
  fill(ctx, '#b68747', -66, -2, 62, 4);
  fill(ctx, '#d8b878', -66, -2, 62, 1);
  poly(ctx, [{ x: -63, y: -2 }, { x: -78, y: 0 }, { x: -63, y: 2 }], '#d8c6a4');
  poly(ctx, [{ x: -74, y: -0.7 }, { x: -78, y: 0 }, { x: -74, y: 0.7 }], '#26211c');
  fill(ctx, '#8d3030', -6, -2, 4, 4);
  ctx.restore();

  // 手指压住笔杆
  fill(ctx, 'rgba(40, 27, 19, 0.30)', -2, 1, 12, 2);
  ctx.restore();
}
