// @ts-check

/**
 * 开局场景：主席办公室，夜，窗外是被围的北岭城。
 * 只画 480×270；所有交互由 OpeningScene 负责，这里不读输入。
 */

const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';

const C = {
  wall: '#0b1016',
  wallLine: '#16202a',
  wallDark: '#070a0e',
  wainscot: '#10161d',
  wood: '#2a1a11',
  woodLight: '#4b3422',
  woodDark: '#160e09',
  blotter: '#18241d',
  brass: '#b08a4a',
  amber: '#f0b45a',
  amberDim: '#7e5a24',
  paper: '#d8cfb4',
  paperDark: '#b9b09a',
  ink: '#1c1812',
  red: '#8f2f27',
  snow: '#dbe6ea',
  cold: '#8fb4c8',
  glass: '#071018',
};

/**
 * 桌面交互物件的位置。OpeningScene 用同一组坐标做点击判定，
 * 避免“看起来能点、实际点不到”，也避免点桌子别处就把电话接了。
 */
export const DESK_PHONE_BOX = { x: 98, y: 184, w: 66, h: 48 };
export const DESK_CAP_BOX = { x: 170, y: 188, w: 72, h: 44 };
export const DESK_FILE_BOX = { x: 252, y: 188, w: 96, h: 44 };

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{
 *   ringing?: boolean,
 *   offHook?: boolean,
 *   chosen?: string | null,
 *   headline?: string,
 *   crowd?: number,
 *   shake?: number,
 *   lampOn?: boolean,
 *   deskItems?: boolean,
 *   deskT?: number,
 *   capLift?: number,
 * }} [s]
 */
export function drawOffice(ctx, t, s = {}) {
  const lampOn = s.lampOn ?? true;
  drawBackWall(ctx, t, lampOn);
  drawWindow(ctx, t, s);
  drawCurtains(ctx, t);
  drawDesk(ctx, t, lampOn);
  drawLamp(ctx, t, lampOn);
  drawDeskObjects(ctx, t, s);
  drawVignette(ctx);
}

/** @param {CanvasRenderingContext2D} ctx */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_8, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** 稳定的伪随机，避免每帧闪烁。 */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number}[]} pts
 * @param {string | CanvasGradient} style
 */
function poly(ctx, pts, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number}} a
 * @param {{x:number,y:number}} b
 * @param {string} color
 * @param {number} [width]
 */
function wallLine(ctx, a, b, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/**
 * 一点透视里的侧墙点。
 * t：0 = 画面边缘，1 = 后墙角；h：0 = 墙顶，1 = 墙底。
 * @param {'left'|'right'} side
 * @param {number} t
 * @param {number} h
 */
function wallPoint(side, t, h) {
  const x = side === 'left' ? 104 * t : 480 - 104 * t;
  const top = 48 * t;
  const bottom = 270 - 74 * t;
  return { x, y: top + (bottom - top) * h };
}

/**
 * @param {'left'|'right'} side
 * @param {number} t0
 * @param {number} t1
 * @param {number} h0
 * @param {number} h1
 */
function wallQuad(side, t0, t1, h0, h1) {
  return [
    wallPoint(side, t0, h0),
    wallPoint(side, t1, h0),
    wallPoint(side, t1, h1),
    wallPoint(side, t0, h1),
  ];
}

/** @param {CanvasRenderingContext2D} ctx */
function drawBackWall(ctx, t, lampOn) {
  // 一点透视的房间盒：后墙缩进，左右墙、天花、地板都向中心退。
  fill(ctx, '#05080b', 0, 0, 480, 270);

  // 天花板
  const ceil = ctx.createLinearGradient(0, 0, 0, 48);
  ceil.addColorStop(0, '#020305');
  ceil.addColorStop(1, '#0a131a');
  poly(ctx, [{ x: 0, y: 0 }, { x: 480, y: 0 }, { x: 376, y: 48 }, { x: 104, y: 48 }], ceil);

  // 地板
  const floor = ctx.createLinearGradient(0, 196, 0, 270);
  floor.addColorStop(0, '#0b1115');
  floor.addColorStop(1, '#040507');
  poly(ctx, [{ x: 0, y: 270 }, { x: 480, y: 270 }, { x: 376, y: 196 }, { x: 104, y: 196 }], floor);

  // 左右侧墙
  const leftWall = ctx.createLinearGradient(0, 0, 104, 0);
  leftWall.addColorStop(0, '#04070a');
  leftWall.addColorStop(0.7, '#080d12');
  leftWall.addColorStop(1, '#101a22');
  poly(ctx, [{ x: 0, y: 0 }, { x: 104, y: 48 }, { x: 104, y: 196 }, { x: 0, y: 270 }], leftWall);
  const rightWall = ctx.createLinearGradient(480, 0, 376, 0);
  rightWall.addColorStop(0, '#04070a');
  rightWall.addColorStop(0.7, '#080e14');
  rightWall.addColorStop(1, '#0f1a22');
  poly(ctx, [{ x: 480, y: 0 }, { x: 376, y: 48 }, { x: 376, y: 196 }, { x: 480, y: 270 }], rightWall);

  // 后墙
  fill(ctx, '#0b1118', 104, 48, 272, 148);

  // 后墙护墙板
  for (let x = 110; x < 376; x += 38) {
    fill(ctx, 'rgba(22, 32, 42, 0.45)', x, 48, 1, 148);
  }

  // 侧墙板缝：竖线是直的，横线朝后墙角收。
  for (const tt of [0.12, 0.28, 0.44, 0.60, 0.76, 0.92]) {
    wallLine(ctx, wallPoint('left', tt, 0), wallPoint('left', tt, 1), 'rgba(22, 34, 44, 0.60)');
    wallLine(ctx, wallPoint('right', tt, 0), wallPoint('right', tt, 1), 'rgba(22, 34, 44, 0.60)');
  }
  for (const hh of [0.28, 0.55, 0.80]) {
    wallLine(ctx, wallPoint('left', 0, hh), wallPoint('left', 1, hh), 'rgba(32, 46, 58, 0.45)');
    wallLine(ctx, wallPoint('right', 0, hh), wallPoint('right', 1, hh), 'rgba(32, 46, 58, 0.45)');
  }

  // 墙角、顶线、踢脚
  wallLine(ctx, { x: 104, y: 48 }, { x: 104, y: 196 }, 'rgba(0, 0, 0, 0.75)', 2);
  wallLine(ctx, { x: 376, y: 48 }, { x: 376, y: 196 }, 'rgba(0, 0, 0, 0.75)', 2);
  wallLine(ctx, { x: 105, y: 48 }, { x: 105, y: 196 }, 'rgba(110, 140, 155, 0.10)');
  wallLine(ctx, { x: 375, y: 48 }, { x: 375, y: 196 }, 'rgba(110, 140, 155, 0.08)');
  wallLine(ctx, { x: 0, y: 0 }, { x: 104, y: 48 }, 'rgba(90, 120, 140, 0.20)');
  wallLine(ctx, { x: 480, y: 0 }, { x: 376, y: 48 }, 'rgba(90, 120, 140, 0.18)');
  wallLine(ctx, { x: 104, y: 48 }, { x: 376, y: 48 }, 'rgba(90, 120, 140, 0.16)');
  wallLine(ctx, { x: 0, y: 270 }, { x: 104, y: 196 }, 'rgba(0, 0, 0, 0.55)', 2);
  wallLine(ctx, { x: 480, y: 270 }, { x: 376, y: 196 }, 'rgba(0, 0, 0, 0.55)', 2);

  // 地板缝，朝消失点收
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 270);
  ctx.lineTo(480, 270);
  ctx.lineTo(376, 196);
  ctx.lineTo(104, 196);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 7; i += 1) {
    const x = -40 + i * 90;
    wallLine(ctx, { x, y: 270 }, { x: 240, y: 128 }, 'rgba(100, 125, 135, 0.06)');
  }
  ctx.restore();

  // 窗光 / 台灯暖光
  const cold = ctx.createRadialGradient(240, 112, 30, 240, 112, 240);
  cold.addColorStop(0, 'rgba(90, 145, 175, 0.22)');
  cold.addColorStop(0.55, 'rgba(45, 80, 100, 0.08)');
  cold.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = cold;
  ctx.fillRect(0, 0, 480, 220);

  if (lampOn) {
    const warm = ctx.createRadialGradient(70, 180, 10, 70, 180, 170);
    warm.addColorStop(0, 'rgba(240, 180, 90, 0.18)');
    warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 30, 270, 200);
  }

  // 左墙：门（梯形，向墙角收）
  poly(ctx, wallQuad('left', 0.18, 0.70, 0.26, 1.0), '#2b2118');
  poly(ctx, wallQuad('left', 0.20, 0.66, 0.28, 1.0), '#17110d');
  poly(ctx, wallQuad('left', 0.23, 0.63, 0.33, 0.72), '#0d0906');
  poly(ctx, wallQuad('left', 0.23, 0.63, 0.78, 0.96), '#0d0906');
  wallLine(ctx, wallPoint('left', 0.20, 0.28), wallPoint('left', 0.66, 0.28), 'rgba(75, 52, 34, 0.45)');
  wallLine(ctx, wallPoint('left', 0.20, 0.52), wallPoint('left', 0.66, 0.52), 'rgba(75, 52, 34, 0.28)');
  wallLine(ctx, wallPoint('left', 0.20, 0.76), wallPoint('left', 0.66, 0.76), 'rgba(75, 52, 34, 0.28)');
  wallLine(ctx, wallPoint('left', 0.43, 0.28), wallPoint('left', 0.43, 1.0), 'rgba(75, 52, 34, 0.25)');
  // 门把手
  const knob = wallPoint('left', 0.60, 0.56);
  fill(ctx, C.brass, knob.x - 1, knob.y - 2, 2, 5);
  // 门缝光
  wallLine(ctx, wallPoint('left', 0.66, 0.28), wallPoint('left', 0.66, 0.55), 'rgba(240, 180, 90, 0.10)');

  // 墙面装饰暂时清空：红灯、版画、地图、挂钟都撤掉，等美术布置。
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{ ringing?: boolean, offHook?: boolean, chosen?: string | null, headline?: string, crowd?: number, shake?: number }} s
 */
function drawWindow(ctx, t, s) {
  const fx = 124;
  const fy = 56;
  const fw = 232;
  const fh = 124;
  const gx = 132;
  const gy = 64;
  const gw = 216;
  const gh = 108;

  // 外框
  fill(ctx, '#1a130e', fx, fy, fw, fh);
  fill(ctx, '#3a2b1e', fx + 2, fy + 2, fw - 4, 2);
  fill(ctx, '#0c0806', fx + 2, fy + fh - 5, fw - 4, 5);
  // 窗台
  fill(ctx, '#2b2118', fx - 6, fy + fh, fw + 12, 7);
  fill(ctx, '#4b3422', fx - 4, fy + fh, fw + 8, 1);
  fill(ctx, 'rgba(0, 0, 0, 0.35)', fx - 6, fy + fh + 6, fw + 12, 2);
  // 窗台上的雪
  fill(ctx, 'rgba(219, 230, 234, 0.50)', fx - 4, fy + fh, 104, 2);
  fill(ctx, 'rgba(219, 230, 234, 0.25)', fx + 136, fy + fh, 92, 1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(gx, gy, gw, gh);
  ctx.clip();

  const shake = (s.shake ?? 0) > 0 ? Math.round(Math.sin(t * 90) * 1) : 0;
  ctx.translate(shake, 0);

  // 夜空
  const sky = ctx.createLinearGradient(0, gy, 0, gy + gh);
  sky.addColorStop(0, '#04080d');
  sky.addColorStop(0.45, '#0a1620');
  sky.addColorStop(0.8, '#142534');
  sky.addColorStop(1, '#1d3342');
  ctx.fillStyle = sky;
  ctx.fillRect(gx - 2, gy, gw + 4, gh);

  // 月晕
  const mx = gx + Math.round(gw * 0.74);
  const my = gy + Math.round(gh * 0.28);
  const halo = ctx.createRadialGradient(mx, my, 2, mx, my, 36);
  halo.addColorStop(0, 'rgba(210, 230, 240, 0.22)');
  halo.addColorStop(0.25, 'rgba(170, 205, 220, 0.10)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 38, my - 38, 76, 76);
  ctx.fillStyle = 'rgba(214, 231, 238, 0.22)';
  ctx.beginPath();
  ctx.arc(mx, my, 7, 0, Math.PI * 2);
  ctx.fill();

  // 云层
  ctx.fillStyle = 'rgba(80, 105, 122, 0.13)';
  ctx.fillRect(gx, gy + 16, gw, 6);
  ctx.fillRect(gx + 24, gy + 30, gw - 48, 4);
  ctx.fillRect(gx + 68, gy + 8, gw - 104, 3);

  // 地平线冷光：把城墙从黑里托出来
  const horizon = ctx.createLinearGradient(0, gy + 62, 0, gy + 118);
  horizon.addColorStop(0, 'rgba(90, 135, 155, 0)');
  horizon.addColorStop(1, 'rgba(90, 135, 155, 0.17)');
  ctx.fillStyle = horizon;
  ctx.fillRect(gx, gy + 62, gw, 62);

  // 炮击闪光照亮城墙
  if ((s.shake ?? 0) > 0.05) {
    ctx.fillStyle = `rgba(190, 215, 230, ${(s.shake ?? 0) * 0.12})`;
    ctx.fillRect(gx, gy + 62, gw, 62);
  }

  // 探照灯
  drawSearchlight(ctx, t, gx + gw * 0.2, gy + gh + 6, -0.35, 0.11);
  drawSearchlight(ctx, t + 3.7, gx + gw * 0.8, gy + gh + 6, -0.62, 0.07);

  // 远处的火
  drawFire(ctx, t, gx + gw * 0.15, gy + gh * 0.84, 28);
  drawFire(ctx, t + 2.1, gx + gw * 0.7, gy + gh * 0.9, 20);
  drawFire(ctx, t + 4.3, gx + gw * 0.52, gy + gh * 0.94, 16);

  // 城墙
  const wallY = gy + Math.round(gh * 0.82);
  ctx.fillStyle = '#080e15';
  ctx.fillRect(gx, wallY, gw, gh - (wallY - gy));
  ctx.fillStyle = 'rgba(150, 190, 210, 0.16)';
  ctx.fillRect(gx, wallY, gw, 1);
  // 城墙垛口
  ctx.fillStyle = '#080e15';
  for (let x = gx; x < gx + gw; x += 12) {
    ctx.fillRect(x, wallY - 6, 7, 6);
    ctx.fillStyle = 'rgba(150, 190, 210, 0.12)';
    ctx.fillRect(x, wallY - 6, 7, 1);
    ctx.fillStyle = '#080e15';
  }
  // 城门塔
  const gateW = 38;
  const gateX = gx + Math.round((gw - gateW) / 2);
  ctx.fillStyle = '#080e15';
  ctx.fillRect(gateX, wallY - 34, gateW, 34);
  ctx.fillRect(gateX - 4, wallY - 40, gateW + 8, 7);
  ctx.beginPath();
  ctx.moveTo(gateX, wallY - 40);
  ctx.lineTo(gateX + gateW / 2, wallY - 58);
  ctx.lineTo(gateX + gateW, wallY - 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(150, 190, 210, 0.18)';
  ctx.fillRect(gateX, wallY - 34, 1, 34);
  ctx.fillRect(gateX - 4, wallY - 40, gateW + 8, 1);
  // 城门洞
  ctx.fillStyle = '#020305';
  ctx.fillRect(gateX + 12, wallY - 12, 14, 12);
  // 门口的一盏灯
  ctx.fillStyle = `rgba(240, 180, 90, ${0.35 + Math.sin(t * 3.1) * 0.1})`;
  ctx.fillRect(gateX + 18, wallY - 18, 2, 2);
  // 屋顶
  for (let i = 0; i < 6; i += 1) {
    if (i === 3) continue;
    const x = gx + 8 + i * 36;
    const h = 6 + Math.floor(rand(i + 4) * 10);
    ctx.fillStyle = '#080e15';
    ctx.fillRect(x, wallY - 7 - h, 22, h);
    ctx.fillStyle = 'rgba(150, 190, 210, 0.10)';
    ctx.fillRect(x, wallY - 7 - h, 22, 1);
  }
  // 信号山与塔
  ctx.fillStyle = '#080e15';
  ctx.beginPath();
  ctx.moveTo(gx + gw * 0.7, wallY);
  ctx.lineTo(gx + gw * 0.84, wallY - 40);
  ctx.lineTo(gx + gw * 0.98, wallY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 190, 210, 0.14)';
  ctx.beginPath();
  ctx.moveTo(gx + gw * 0.7, wallY);
  ctx.lineTo(gx + gw * 0.84, wallY - 40);
  ctx.stroke();
  ctx.fillStyle = '#080e15';
  ctx.fillRect(gx + gw * 0.84 - 1, wallY - 54, 3, 16);
  ctx.fillRect(gx + gw * 0.84 - 4, wallY - 55, 9, 3);
  // 塔顶红灯
  const blink = 0.4 + Math.sin(t * 2.2) * 0.25;
  ctx.fillStyle = `rgba(200, 66, 50, ${blink})`;
  ctx.fillRect(gx + gw * 0.84 - 1, wallY - 57, 3, 2);

  // 零星的窗灯
  for (let i = 0; i < 8; i += 1) {
    const x = gx + 10 + Math.floor(rand(i + 20) * (gw - 20));
    const y = wallY + 2 + Math.floor(rand(i + 30) * 10);
    const flicker = 0.3 + Math.sin(t * (1 + rand(i) * 2) + i) * 0.2;
    ctx.fillStyle = `rgba(240, 180, 90, ${Math.max(0.12, flicker)})`;
    ctx.fillRect(x, y, 1, 1);
  }

  // 窗外的人
  drawCrowd(ctx, t, gx, wallY + 10, gw, s.crowd ?? 0);

  // 雪
  drawSnow(ctx, t, gx, gy, gw, gh);

  // 玻璃反光
  ctx.strokeStyle = 'rgba(180, 210, 225, 0.04)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    const x = gx + 20 + i * 70;
    ctx.beginPath();
    ctx.moveTo(x, gy + gh);
    ctx.lineTo(x + 44, gy);
    ctx.stroke();
  }

  // 霜
  drawFrost(ctx, gx, gy, gw, gh);
  ctx.restore();

  // 窗框与横竖棂
  fill(ctx, '#1a130e', fx, fy, 10, fh);
  fill(ctx, '#1a130e', fx + fw - 10, fy, 10, fh);
  fill(ctx, '#1a130e', fx, fy, fw, 10);
  fill(ctx, '#1a130e', fx, fy + fh - 6, fw, 6);
  fill(ctx, '#241a12', gx + Math.round(gw / 3) - 2, gy, 4, gh);
  fill(ctx, '#241a12', gx + Math.round((gw * 2) / 3) - 2, gy, 4, gh);
  fill(ctx, '#241a12', gx, gy + Math.round(gh / 2) - 2, gw, 4);
  // 窗棂高光
  fill(ctx, 'rgba(120, 96, 66, 0.55)', gx + Math.round(gw / 3) - 2, gy, 1, gh);
  fill(ctx, 'rgba(120, 96, 66, 0.55)', gx + Math.round((gw * 2) / 3) - 2, gy, 1, gh);
  fill(ctx, 'rgba(120, 96, 66, 0.45)', gx, gy + Math.round(gh / 2) - 2, gw, 1);

  // 玻璃上的冷光
  const glow = ctx.createLinearGradient(0, gy + gh - 10, 0, gy + gh + 8);
  glow.addColorStop(0, 'rgba(120, 170, 195, 0.10)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(gx, gy + gh - 10, gw, 18);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} x
 * @param {number} y
 * @param {number} slant
 * @param {number} alpha
 */
function drawSearchlight(ctx, t, x, y, slant, alpha) {
  const sweep = Math.sin(t * 0.18) * 0.5;
  const tx = x + Math.sin(sweep + slant) * 160;
  const ty = 34 + Math.cos(sweep) * 8;
  const grad = ctx.createLinearGradient(x, y, tx, ty);
  grad.addColorStop(0, `rgba(190, 220, 235, ${alpha})`);
  grad.addColorStop(1, 'rgba(190, 220, 235, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 2, y);
  ctx.lineTo(x + 2, y);
  ctx.lineTo(tx + 20, ty);
  ctx.lineTo(tx - 20, ty);
  ctx.closePath();
  ctx.fill();

  // 光源处的晕
  const src = ctx.createRadialGradient(x, y, 1, x, y, 12);
  src.addColorStop(0, `rgba(200, 225, 240, ${alpha * 1.6})`);
  src.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = src;
  ctx.fillRect(x - 12, y - 12, 24, 24);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
function drawFire(ctx, t, x, y, r) {
  const flick = 0.75 + Math.sin(t * 9 + x) * 0.15 + Math.sin(t * 17 + x) * 0.08;
  const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
  grad.addColorStop(0, `rgba(255, 154, 64, ${0.34 * flick})`);
  grad.addColorStop(0.35, `rgba(205, 84, 32, ${0.16 * flick})`);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // 烟
  ctx.fillStyle = `rgba(30, 34, 38, ${0.24 * flick})`;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 2);
  ctx.quadraticCurveTo(x - 16, y - 22, x - 8, y - 42);
  ctx.lineTo(x + 4, y - 42);
  ctx.quadraticCurveTo(x + 2, y - 20, x + 8, y - 2);
  ctx.closePath();
  ctx.fill();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} gx
 * @param {number} groundY
 * @param {number} gw
 * @param {number} crowd
 */
function drawCrowd(ctx, t, gx, groundY, gw, crowd) {
  if (crowd === 1) {
    // 希望：人群往南门走，有人举着报纸/灯笼
    const cx = gx + gw * 0.5;
    const gateGlow = ctx.createRadialGradient(cx, groundY - 8, 2, cx, groundY - 8, 34);
    gateGlow.addColorStop(0, 'rgba(240, 180, 90, 0.18)');
    gateGlow.addColorStop(1, 'rgba(240, 180, 90, 0)');
    ctx.fillStyle = gateGlow;
    ctx.fillRect(cx - 34, groundY - 40, 68, 40);
    for (let i = 0; i < 18; i += 1) {
      const x = gx + gw * 0.08 + Math.floor(rand(i + 70) * gw * 0.84);
      const y = groundY - Math.floor(rand(i + 90) * 4);
      const h = 3 + Math.floor(rand(i + 110) * 3);
      ctx.fillStyle = '#0b1117';
      ctx.fillRect(x, y - h, 2, h);
      ctx.fillStyle = 'rgba(150, 190, 210, 0.14)';
      ctx.fillRect(x, y - h, 2, 1);
      if (i % 4 === 0) {
        ctx.fillStyle = `rgba(240, 180, 90, ${0.50 + Math.sin(t * 3 + i) * 0.15})`;
        ctx.fillRect(x + 2, y - h - 1, 1, 1);
      }
    }
  } else if (crowd === 2) {
    // 说一半：沿墙排队
    for (let i = 0; i < 18; i += 1) {
      const x = gx + gw * 0.06 + i * (gw * 0.038);
      const y = groundY - 1 - Math.floor(rand(i + 140) * 2);
      ctx.fillStyle = '#0b1117';
      ctx.fillRect(x, y - 4, 2, 4);
      ctx.fillStyle = 'rgba(150, 190, 210, 0.12)';
      ctx.fillRect(x, y - 4, 2, 1);
    }
    // 一辆卡车
    ctx.fillStyle = '#0b1117';
    ctx.fillRect(gx + gw * 0.72, groundY - 9, 16, 8);
    ctx.fillRect(gx + gw * 0.72 + 4, groundY - 13, 8, 4);
    ctx.fillStyle = 'rgba(200, 220, 230, 0.30)';
    ctx.fillRect(gx + gw * 0.72 + 12, groundY - 7, 2, 2);
  } else if (crowd === 3) {
    // 沉默：街上只有一个人，抬头看窗
    const x = gx + gw * 0.44;
    const y = groundY - 2;
    const pool = ctx.createRadialGradient(x + 1, y - 2, 1, x + 1, y - 2, 16);
    pool.addColorStop(0, 'rgba(150, 190, 210, 0.12)');
    pool.addColorStop(1, 'rgba(150, 190, 210, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(x - 16, y - 20, 34, 22);
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(x, y - 12, 3, 12);
    ctx.fillRect(x - 1, y - 16, 5, 5);
    ctx.fillStyle = 'rgba(219, 230, 234, 0.22)';
    ctx.fillRect(x - 1, y - 16, 5, 1);
    ctx.fillRect(x, y - 12, 1, 12);
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} gx
 * @param {number} gy
 * @param {number} gw
 * @param {number} gh
 */
function drawSnow(ctx, t, gx, gy, gw, gh) {
  for (let i = 0; i < 58; i += 1) {
    const speed = 5 + rand(i + 200) * 9;
    const drift = Math.sin(t * 0.7 + i) * 4;
    const x = gx + ((rand(i + 300) * gw + drift + t * 2) % gw);
    const y = gy + ((rand(i + 400) * gh + t * speed) % gh);
    const size = rand(i + 500) > 0.75 ? 2 : 1;
    const alpha = 0.22 + rand(i + 600) * 0.35;
    ctx.fillStyle = `rgba(219, 230, 234, ${alpha})`;
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} gx
 * @param {number} gy
 * @param {number} gw
 * @param {number} gh
 */
function drawFrost(ctx, gx, gy, gw, gh) {
  ctx.strokeStyle = 'rgba(200, 225, 235, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i += 1) {
    const x = gx + 4 + i * 7;
    const y = gy + 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10, y + 16);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y + 20);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    const x = gx + gw - 8 - i * 8;
    const y = gy + gh - 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 12, y - 18);
    ctx.stroke();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCurtains(ctx, t) {
  // 铜杆
  fill(ctx, C.brass, 116, 52, 248, 3);
  fill(ctx, '#6f5428', 116, 55, 248, 1);
  ctx.fillStyle = C.brass;
  ctx.beginPath();
  ctx.arc(116, 53, 4, 0, Math.PI * 2);
  ctx.arc(364, 53, 4, 0, Math.PI * 2);
  ctx.fill();

  const sway = Math.sin(t * 0.6) * 1;
  // 左帘
  fill(ctx, '#2a1414', 120, 54, 28, 134);
  fill(ctx, '#3a1c1a', 123 + sway, 54, 8, 134);
  fill(ctx, '#1d0e0e', 143 + sway, 54, 5, 134);
  // 右帘
  fill(ctx, '#2a1414', 332, 54, 28, 134);
  fill(ctx, '#3a1c1a', 337 + sway, 54, 8, 134);
  fill(ctx, '#1d0e0e', 332 + sway, 54, 5, 134);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawDesk(ctx, t, lampOn) {
  // 桌面：后窄前宽，向观众展开
  poly(ctx, [
    { x: 48, y: 184 },
    { x: 432, y: 184 },
    { x: 496, y: 250 },
    { x: -16, y: 250 },
  ], C.wood);
  wallLine(ctx, { x: 48, y: 184 }, { x: 432, y: 184 }, C.woodLight, 2);
  wallLine(ctx, { x: 48, y: 186 }, { x: 432, y: 186 }, '#3a2618');
  wallLine(ctx, { x: 48, y: 184 }, { x: -16, y: 250 }, '#160e09', 2);
  wallLine(ctx, { x: 432, y: 184 }, { x: 496, y: 250 }, '#160e09', 2);
  wallLine(ctx, { x: -16, y: 250 }, { x: 496, y: 250 }, '#0e0805', 2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(48, 184);
  ctx.lineTo(432, 184);
  ctx.lineTo(496, 250);
  ctx.lineTo(-16, 250);
  ctx.closePath();
  ctx.clip();

  // 木纹，沿透视方向铺开
  for (let i = 0; i < 8; i += 1) {
    const xb = 64 + i * 46;
    const xf = -16 + ((xb - 48) / 384) * 512;
    ctx.strokeStyle = 'rgba(90, 60, 36, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xb, 186);
    ctx.bezierCurveTo(xb, 206, xf, 228, xf, 249);
    ctx.stroke();
  }

  // 桌面保持空木面，等美术布置；桌垫也先撤掉。

  // 光池：台灯暖光 + 窗冷光
  if (lampOn) {
    const warm = ctx.createRadialGradient(70, 210, 4, 70, 210, 160);
    warm.addColorStop(0, 'rgba(240, 180, 90, 0.20)');
    warm.addColorStop(0.5, 'rgba(240, 180, 90, 0.08)');
    warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(-16, 184, 512, 66);
  }
  const cold = ctx.createLinearGradient(140, 184, 380, 250);
  cold.addColorStop(0, 'rgba(120, 170, 195, 0.06)');
  cold.addColorStop(1, 'rgba(120, 170, 195, 0)');
  ctx.fillStyle = cold;
  ctx.fillRect(120, 184, 300, 66);
  ctx.restore();

  // 桌沿 / 前脸
  poly(ctx, [
    { x: -16, y: 250 },
    { x: 496, y: 250 },
    { x: 496, y: 270 },
    { x: -16, y: 270 },
  ], '#1a100a');
  fill(ctx, '#0e0805', -16, 250, 512, 1);
  // 抽屉
  fill(ctx, '#22160e', 188, 253, 104, 15);
  fill(ctx, '#120c08', 188, 253, 104, 1);
  fill(ctx, '#120c08', 188, 266, 104, 1);
  fill(ctx, C.brass, 232, 259, 16, 2);
  fill(ctx, '#6f5428', 232, 261, 16, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawLamp(ctx, t, on) {
  // 底座
  fill(ctx, '#1c1712', 50, 210, 38, 8);
  fill(ctx, C.brass, 52, 210, 34, 1);
  fill(ctx, '#2b2118', 66, 178, 5, 34);
  // 灯罩
  ctx.fillStyle = '#2b2016';
  ctx.beginPath();
  ctx.moveTo(54, 160);
  ctx.lineTo(86, 160);
  ctx.lineTo(94, 180);
  ctx.lineTo(46, 180);
  ctx.closePath();
  ctx.fill();
  fill(ctx, '#4a3320', 54, 160, 32, 2);
  fill(ctx, '#120d08', 46, 178, 48, 2);
  // 灯泡
  fill(ctx, on ? '#ffe6a8' : '#4a3a22', 66, 176, 7, 4);
  if (!on) return;

  const flick = 0.86 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23 + 1.3) * 0.04;
  // 灯下光锥
  const cone = ctx.createLinearGradient(0, 178, 0, 232);
  cone.addColorStop(0, `rgba(255, 210, 130, ${0.24 * flick})`);
  cone.addColorStop(1, 'rgba(255, 210, 130, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(48, 180);
  ctx.lineTo(92, 180);
  ctx.lineTo(136, 236);
  ctx.lineTo(12, 236);
  ctx.closePath();
  ctx.fill();

  // 灯泡外晕
  const glow = ctx.createRadialGradient(70, 177, 1, 70, 177, 42);
  glow.addColorStop(0, `rgba(255, 230, 170, ${0.55 * flick})`);
  glow.addColorStop(0.4, `rgba(240, 180, 90, ${0.16 * flick})`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(24, 132, 96, 82);

  // 灯罩内壁
  fill(ctx, `rgba(255, 220, 150, ${0.28 * flick})`, 50, 177, 40, 2);

  // 桌面上的暖色光斑
  const pool = ctx.createRadialGradient(70, 222, 2, 70, 222, 58);
  pool.addColorStop(0, `rgba(255, 205, 120, ${0.13 * flick})`);
  pool.addColorStop(1, 'rgba(255, 205, 120, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(8, 190, 130, 48);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{ ringing?: boolean, offHook?: boolean, chosen?: string | null, headline?: string }} s
 */
function drawDeskObjects(ctx, t, s) {
  // 电话始终在桌上，但开局不响；帽子和文件袋是转场后的第一批焦点。
  drawPhone(ctx, t, s);
  if (s.deskItems) {
    if ((s.capLift ?? 0) < 1) drawOfficerCap(ctx, s.deskT ?? t, s.capLift ?? 0);
    drawDocumentFolder(ctx, s.deskT ?? t);
  }
}

/**
 * 军官大檐帽：暗绿帽顶、黑帽檐、红帽墙、铜帽徽。
 * 亮度用一条很慢的正弦呼吸，只在轮廓和帽徽上提一点点。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} lift 0=放在桌上，1=被拿走
 */
function drawOfficerCap(ctx, t, lift = 0) {
  const cx = 206;
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.55);
  const p = Math.max(0, Math.min(1, lift));
  const e = 1 - (1 - p) ** 3;
  // 先抬起，再淡出；不要一点击就消失。
  const fade = 1 - Math.max(0, Math.min(1, (p - 0.35) / 0.65));

  // 背后的暖光，像被台灯扫到；拿起时一起收掉
  if (fade > 0.01) {
    const halo = ctx.createRadialGradient(cx, 205, 2, cx, 205, 46);
    halo.addColorStop(0, `rgba(240, 185, 95, ${(0.10 + 0.08 * pulse) * fade})`);
    halo.addColorStop(0.55, `rgba(220, 150, 70, ${(0.035 + 0.03 * pulse) * fade})`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 46, 157, 92, 82);

    // 影子留在桌上，随帽子离桌淡掉
    ctx.fillStyle = `rgba(0, 0, 0, ${0.50 * fade})`;
    ctx.beginPath();
    ctx.ellipse(cx, 224, 31, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (fade <= 0.01) return;

  // 被拿起来：朝镜头方向抬一点、转一点，再淡出
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(0, 16 * e);
  ctx.translate(cx, 212);
  ctx.rotate(-0.05 * e);
  ctx.scale(1 + 0.10 * e, 1 + 0.10 * e);
  ctx.translate(-cx, -212);

  // 高帽顶：比钢盔高，顶部略平，前后有坡度
  ctx.fillStyle = '#2b322a';
  ctx.beginPath();
  ctx.moveTo(cx - 27, 211);
  ctx.lineTo(cx - 26, 200);
  ctx.quadraticCurveTo(cx - 23, 190, cx - 10, 189);
  ctx.lineTo(cx + 10, 189);
  ctx.quadraticCurveTo(cx + 23, 190, cx + 26, 200);
  ctx.lineTo(cx + 27, 211);
  ctx.closePath();
  ctx.fill();

  // 帽顶的左侧暗面、顶部高光、中央折痕
  fill(ctx, 'rgba(8, 11, 8, 0.38)', cx - 27, 199, 8, 12);
  fill(ctx, `rgba(150, 165, 135, ${0.18 + 0.10 * pulse})`, cx - 18, 189, 36, 1);
  fill(ctx, 'rgba(196, 208, 178, 0.14)', cx - 8, 190, 16, 1);
  fill(ctx, 'rgba(142, 156, 128, 0.12)', cx, 191, 1, 18);

  // 帽墙：黑底、暗红一道、金饰带
  fill(ctx, '#0b0d0a', cx - 27, 208, 55, 9);
  fill(ctx, '#7d2a24', cx - 27, 211, 55, 2);
  fill(ctx, 'rgba(178, 58, 46, 0.45)', cx - 27, 211, 55, 1);
  fill(ctx, '#b08a4a', cx - 22, 208, 44, 1);
  fill(ctx, '#c9a05a', cx - 22, 208, 1, 2);
  fill(ctx, '#c9a05a', cx + 21, 208, 1, 2);

  // 黑色帽檐：向前伸出的宽月牙，必须有明确轮廓
  ctx.fillStyle = '#060708';
  ctx.beginPath();
  ctx.moveTo(cx - 31, 214);
  ctx.quadraticCurveTo(cx - 12, 224, cx + 31, 213);
  ctx.lineTo(cx + 27, 220);
  ctx.quadraticCurveTo(cx - 2, 232, cx - 30, 220);
  ctx.closePath();
  ctx.fill();

  // 帽檐上沿的冷光，随呼吸亮一点
  ctx.strokeStyle = `rgba(130, 158, 166, ${0.14 + 0.12 * pulse})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 28, 216);
  ctx.quadraticCurveTo(cx - 10, 224, cx + 29, 214);
  ctx.stroke();
  // 帽檐下沿的暗边，把它和桌面分开
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.moveTo(cx - 29, 220);
  ctx.quadraticCurveTo(cx - 2, 230, cx + 27, 220);
  ctx.stroke();

  // 帽徽：铜底红星，呼吸到高点时闪一下
  fill(ctx, '#b08a4a', cx - 5, 198, 10, 8);
  fill(ctx, '#e0c078', cx - 3, 199, 4, 4);
  fill(ctx, '#7a2a24', cx - 1, 201, 2, 2);
  if (pulse > 0.72) {
    fill(ctx, 'rgba(255, 240, 190, 0.85)', cx, 200, 1, 1);
  }

  ctx.restore();
}

/**
 * 机密文件袋：牛皮纸袋 + 红绳 + “绝密”标签。
 * 与帽子错开半个呼吸周期，两个物件此起彼伏。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
function drawDocumentFolder(ctx, t) {
  const x = 258;
  const y = 195;
  const w = 84;
  const h = 28;
  const cx = x + w / 2;
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.55 + 2.2);

  // 冷红/暖褐的微光
  const halo = ctx.createRadialGradient(cx, 209, 2, cx, 209, 50);
  halo.addColorStop(0, `rgba(205, 118, 70, ${0.08 + 0.06 * pulse})`);
  halo.addColorStop(0.55, `rgba(180, 90, 52, ${0.03 + 0.02 * pulse})`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 50, 159, 100, 80);

  // 影子
  ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
  ctx.beginPath();
  ctx.ellipse(cx, 224, 40, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 里面探出来的纸
  fill(ctx, '#c9bfa1', x + 5, y - 5, w - 14, 8);
  fill(ctx, '#d8cfb4', x + 2, y - 3, w - 9, 7);
  fill(ctx, 'rgba(58, 47, 34, 0.55)', x + 8, y - 1, w - 22, 1);

  // 文件袋本体
  fill(ctx, '#6b5438', x, y + 2, w, h);
  fill(ctx, '#8a6f4a', x + 1, y, w - 2, h - 2);
  fill(ctx, '#5a4630', x, y + 9, w, 1);
  // 袋口翻盖
  poly(ctx, [
    { x: x + 1, y },
    { x: x + w - 1, y },
    { x: x + w - 5, y: y + 9 },
    { x: x + 5, y: y + 9 },
  ], '#9c8055');

  // 红绳：从袋口斜着绕到圆扣
  ctx.strokeStyle = '#8f2f27';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 4);
  ctx.quadraticCurveTo(cx - 2, y + 13, x + w - 7, y + 4);
  ctx.stroke();
  ctx.fillStyle = '#8f2f27';
  ctx.beginPath();
  ctx.arc(cx + 3, y + 12, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c25a48';
  ctx.fillRect(cx + 2, y + 11, 1, 1);

  // 标签：只有“绝密”两个字，不再堆情报
  fill(ctx, '#d8cfb4', cx - 24, y + 13, 48, 11);
  fill(ctx, 'rgba(143, 47, 39, 0.75)', cx - 24, y + 13, 48, 1);
  text(ctx, '绝密', cx, y + 15, '#8f2f27', FONT_8, 'center');

  // 袋口高光
  fill(ctx, `rgba(255, 222, 164, ${0.08 + 0.07 * pulse})`, x + 2, y, w - 4, 1);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{ ringing?: boolean, offHook?: boolean }} s
 */
function drawPhone(ctx, t, s) {
  const ring = s.ringing && !s.offHook;
  const dx = ring ? Math.round(Math.sin(t * 75) * 1.2) : 0;
  const x = 104 + dx;
  const y = 198;

  // 影子
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(129, 224, 26, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 机身
  fill(ctx, '#0b0b0c', x, y, 50, 24);
  fill(ctx, '#242427', x + 1, y + 1, 48, 2);
  fill(ctx, '#050506', x, y + 22, 50, 2);
  // 拨号盘
  ctx.fillStyle = '#1c1c1f';
  ctx.beginPath();
  ctx.arc(x + 27, y + 14, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#08080a';
  ctx.beginPath();
  ctx.arc(x + 27, y + 14, 5, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = '#2a2a2e';
    ctx.fillRect(x + 27 + Math.cos(a) * 6, y + 14 + Math.sin(a) * 6, 1, 1);
  }
  // 指示灯
  if (ring) {
    const pulse = 0.5 + Math.sin(t * 14) * 0.4;
    ctx.fillStyle = `rgba(220, 70, 50, ${pulse})`;
    ctx.fillRect(x + 6, y + 5, 2, 2);
  } else {
    ctx.fillStyle = s.offHook ? '#6f8a62' : '#3a1a16';
    ctx.fillRect(x + 6, y + 5, 2, 2);
  }

  // 听筒
  if (s.offHook) {
    // 摘机：听筒斜放在机身右侧
    fill(ctx, '#141416', x + 40, y + 8, 13, 5);
    fill(ctx, '#242427', x + 42, y + 7, 3, 7);
    fill(ctx, '#242427', x + 50, y + 7, 3, 7);
  } else {
    fill(ctx, '#141416', x + 4, y - 5, 42, 6);
    fill(ctx, '#242427', x + 6, y - 6, 8, 8);
    fill(ctx, '#242427', x + 36, y - 6, 8, 8);
    fill(ctx, '#0a0a0c', x + 16, y - 4, 18, 3);
  }

  // 电话线
  ctx.strokeStyle = '#0d0d0f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 22);
  ctx.bezierCurveTo(x - 12, y + 26, x - 16, y + 34, x - 6, y + 36);
  ctx.stroke();

  // 接电话提示（压在电话上沿，带黑描边，避免落在窗台亮处看不清）
  if (ring) {
    const pulse = 0.70 + Math.sin(t * 6) * 0.20;
    ctx.font = FONT_8;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText('接电话', x + 26, y - 10);
    ctx.fillStyle = `rgba(240, 180, 90, ${pulse})`;
    ctx.fillText('接电话', x + 25, y - 11);
    ctx.textAlign = 'left';
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawNewspaper(ctx, s) {
  const x = 172;
  const y = 200;
  const w = 104;
  const h = 36;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(x + 2, y + 2, w, h);
  fill(ctx, C.paperDark, x, y, w, h);
  fill(ctx, C.paper, x + 1, y - 1, w - 2, h - 3);
  fill(ctx, C.red, x + 6, y + 3, w - 12, 2);
  text(ctx, '北岭晨报', x + 6, y + 7, '#5a5040');
  fill(ctx, '#7d735d', x + 6, y + 16, w - 12, 1);
  if (s.headline) {
    ctx.font = FONT_8;
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const chars = s.headline;
    let row = '';
    let rowY = y + 20;
    for (const ch of chars) {
      if (ctx.measureText(row + ch).width > w - 14) {
        ctx.fillText(row, x + 7, rowY);
        row = ch;
        rowY += 9;
      } else {
        row += ch;
      }
    }
    if (row) ctx.fillText(row, x + 7, rowY);
  } else {
    // 待印：几条灰度占位线
    for (let i = 0; i < 3; i += 1) {
      fill(ctx, 'rgba(40, 34, 24, 0.30)', x + 7, y + 21 + i * 5, w - 20 - i * 8, 1);
    }
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawMap(ctx) {
  const x = 300;
  const y = 198;
  const w = 108;
  const h = 38;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(x + 2, y + 2, w, h);
  fill(ctx, '#b8ad8f', x, y, w, h);
  fill(ctx, '#c9bfa1', x + 1, y + 1, w - 2, h - 2);
  // 折痕
  fill(ctx, 'rgba(80, 70, 50, 0.25)', x + w / 2, y, 1, h);
  fill(ctx, 'rgba(80, 70, 50, 0.20)', x, y + h / 2, w, 1);
  // 等高线/道路
  ctx.strokeStyle = 'rgba(70, 60, 42, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 28);
  ctx.bezierCurveTo(x + 30, y + 18, x + 52, y + 30, x + 96, y + 16);
  ctx.moveTo(x + 8, y + 12);
  ctx.bezierCurveTo(x + 28, y + 8, x + 60, y + 20, x + 96, y + 8);
  ctx.stroke();
  // 河
  ctx.strokeStyle = 'rgba(55, 80, 95, 0.55)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 4);
  ctx.bezierCurveTo(x + 34, y + 16, x + 42, y + 24, x + 64, y + 36);
  ctx.stroke();
  // 南门与信号山
  fill(ctx, C.red, x + 50, y + 26, 2, 2);
  fill(ctx, '#3d4c58', x + 86, y + 12, 2, 2);
  text(ctx, '南门', x + 45, y + 30, 'rgba(40, 34, 24, 0.75)', FONT_8);
  text(ctx, '信号山', x + 74, y + 4, 'rgba(40, 34, 24, 0.75)', FONT_8);
  // 红色铅笔线
  ctx.strokeStyle = 'rgba(143, 47, 39, 0.55)';
  ctx.beginPath();
  ctx.moveTo(x + 52, y + 27);
  ctx.lineTo(x + 86, y + 13);
  ctx.stroke();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawDossier(ctx) {
  const x = 146;
  const y = 198;
  fill(ctx, '#5a4a34', x, y + 3, 26, 14);
  fill(ctx, '#6b5940', x + 1, y, 26, 14);
  fill(ctx, '#c9bfa1', x + 3, y + 2, 22, 9);
  fill(ctx, '#3a2f22', x + 4, y + 4, 10, 1);
  fill(ctx, '#3a2f22', x + 4, y + 7, 15, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCup(ctx, t) {
  const x = 284;
  const y = 198;
  // 影子
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 8, y + 17, 11, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // 杯身
  fill(ctx, '#20262a', x, y + 3, 16, 13);
  fill(ctx, '#3a444a', x + 1, y + 3, 14, 2);
  fill(ctx, '#c9bfa1', x + 2, y + 3, 12, 1);
  // 把手
  ctx.strokeStyle = '#20262a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 18, y + 9, 4, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // 热气
  ctx.strokeStyle = 'rgba(200, 220, 225, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 2; i += 1) {
    const px = x + 5 + i * 5;
    ctx.beginPath();
    ctx.moveTo(px, y + 2);
    ctx.bezierCurveTo(px - 2, y - 4, px + 3, y - 8, px, y - 13 - Math.sin(t + i) * 1);
    ctx.stroke();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawAshtray(ctx, t) {
  const x = 258;
  const y = 218;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 8, y + 5, 9, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1d1f';
  ctx.beginPath();
  ctx.ellipse(x + 8, y, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2e31';
  ctx.beginPath();
  ctx.ellipse(x + 8, y - 1, 6, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // 烟
  ctx.strokeStyle = 'rgba(200, 220, 225, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 7, y - 2);
  ctx.bezierCurveTo(x + 4, y - 10, x + 12, y - 14, x + 8, y - 22);
  ctx.stroke();
  // 烟头
  fill(ctx, '#c9bfa1', x + 5, y - 3, 4, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawPen(ctx) {
  ctx.save();
  ctx.translate(224, 224);
  ctx.rotate(-0.35);
  fill(ctx, '#0b0b0c', 0, 0, 28, 2);
  fill(ctx, C.brass, 20, 0, 6, 2);
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawDust(ctx, t) {
  for (let i = 0; i < 14; i += 1) {
    const x = 36 + rand(i + 10) * 100 + Math.sin(t * 0.4 + i) * 3;
    const y = 186 + ((rand(i + 30) * 46 - t * (2 + rand(i) * 3)) % 46 + 46) % 46;
    const alpha = 0.06 + rand(i + 40) * 0.10;
    ctx.fillStyle = `rgba(255, 220, 160, ${alpha})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawVignette(ctx) {
  const g = ctx.createRadialGradient(240, 130, 90, 240, 130, 310);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(0.65, 'rgba(0, 0, 0, 0.18)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 270);
}
