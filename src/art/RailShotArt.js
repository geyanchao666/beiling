// @ts-check

/**
 * 第三段：北线铁路。
 * 城市唯一的北面铁路线被切断，援军进不来。
 * 不写旁白，用隧道、毁车、退下来的蓝衣士兵和红色信号弹讲。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';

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
function glow(ctx, cx, cy, r, rgb, alpha) {
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.35})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawRailShot(ctx, t) {
  fill(ctx, '#060a0e', 0, 0, 480, 270);

  // 极慢推镜：沿着铁轨看向隧道
  const zoom = 1 + Math.min(0.04, t * 0.0045);
  ctx.save();
  ctx.translate(240, 142);
  ctx.scale(zoom, zoom);
  ctx.translate(-240, -142);

  drawSky(ctx, t);
  drawMountains(ctx, t);
  drawTunnel(ctx, t);
  drawRails(ctx, t);
  drawWreck(ctx, t);
  drawBlueColumn(ctx, t);
  drawSignal(ctx, t);
  drawSnow(ctx, t);

  ctx.restore();

  // 压暗四周
  const v = ctx.createRadialGradient(248, 132, 70, 248, 132, 300);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.68, 'rgba(0,0,0,0.18)');
  v.addColorStop(1, 'rgba(0,0,0,0.66)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 480, 270);

  // 胶片颗粒
  for (let i = 0; i < 58; i += 1) {
    const frame = Math.floor(t * 10);
    const x = Math.floor(rand(i * 3 + frame * 5) * 480);
    const y = Math.floor(rand(i * 7 + frame * 9) * 270);
    ctx.fillStyle = rand(i + frame) > 0.5 ? 'rgba(235, 228, 205, 0.03)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(x, y, 1, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 185);
  sky.addColorStop(0, '#04090e');
  sky.addColorStop(0.45, '#0c1720');
  sky.addColorStop(0.82, '#22323b');
  sky.addColorStop(1, '#4b5559');
  ctx.fillStyle = sky;
  ctx.fillRect(-6, -6, 492, 195);

  // 低云
  for (let i = 0; i < 8; i += 1) {
    const y = 20 + i * 13;
    const w = 110 + rand(i + 3) * 200;
    const x = (rand(i + 8) * 540 + t * (1.2 + i * 0.1)) % 600 - 60;
    ctx.fillStyle = `rgba(${50 + i}, ${61 + i}, ${67 + i}, ${0.045 + rand(i) * 0.035})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, 7 + rand(i) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 红色信号弹留下的烟/光
  const flarePulse = 0.55 + Math.sin(t * 2.3) * 0.2;
  glow(ctx, 312, 78, 90, '205, 58, 42', 0.10 * flarePulse);
  for (let i = 0; i < 4; i += 1) {
    const x = 306 + i * 9;
    const y = 74 + i * 8;
    ctx.fillStyle = `rgba(170, 52, 38, ${0.08 - i * 0.015})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 12 + i * 5, 18 + i * 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 探照灯残光
  ctx.save();
  ctx.translate(402, 86);
  ctx.rotate(-1.0);
  const beam = ctx.createLinearGradient(0, 0, 0, 180);
  beam.addColorStop(0, 'rgba(180, 205, 208, 0.12)');
  beam.addColorStop(1, 'rgba(160, 190, 196, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(-24, 200);
  ctx.lineTo(24, 200);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawMountains(ctx, t) {
  // 远处山脊
  poly(ctx, [
    { x: -10, y: 120 }, { x: 42, y: 78 }, { x: 88, y: 108 },
    { x: 146, y: 66 }, { x: 210, y: 110 }, { x: 276, y: 78 },
    { x: 342, y: 104 }, { x: 400, y: 70 }, { x: 490, y: 116 },
    { x: 490, y: 200 }, { x: -10, y: 200 },
  ], '#0a1217');
  // 雪线
  poly(ctx, [
    { x: 24, y: 92 }, { x: 42, y: 78 }, { x: 62, y: 93 }, { x: 52, y: 96 }, { x: 42, y: 88 }, { x: 32, y: 96 },
  ], 'rgba(205, 221, 225, 0.18)');
  poly(ctx, [
    { x: 126, y: 82 }, { x: 146, y: 66 }, { x: 168, y: 84 }, { x: 156, y: 84 }, { x: 146, y: 76 }, { x: 136, y: 86 },
  ], 'rgba(205, 221, 225, 0.16)');
  poly(ctx, [
    { x: 380, y: 84 }, { x: 400, y: 70 }, { x: 422, y: 86 }, { x: 410, y: 84 }, { x: 400, y: 78 }, { x: 390, y: 88 },
  ], 'rgba(205, 221, 225, 0.14)');

  // 山脚雾
  const mist = ctx.createLinearGradient(0, 110, 0, 180);
  mist.addColorStop(0, 'rgba(115, 145, 155, 0.05)');
  mist.addColorStop(1, 'rgba(30, 44, 50, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(-6, 110, 492, 80);

  // 近处山体/护坡
  poly(ctx, [
    { x: -10, y: 170 }, { x: 70, y: 116 }, { x: 156, y: 138 },
    { x: 206, y: 160 }, { x: 206, y: 270 }, { x: -10, y: 270 },
  ], '#080f14');
  poly(ctx, [
    { x: 300, y: 160 }, { x: 372, y: 130 }, { x: 470, y: 158 },
    { x: 490, y: 270 }, { x: 300, y: 270 },
  ], '#080f14');
  // 雪坡
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = `rgba(190, 210, 216, ${0.04 + rand(i) * 0.03})`;
    ctx.beginPath();
    ctx.ellipse(50 + i * 30, 182 + rand(i) * 20, 28, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawTunnel(ctx, t) {
  const tx = 218;
  const ty = 108;
  // 隧道口石砌
  poly(ctx, [
    { x: tx - 16, y: ty + 78 },
    { x: tx - 10, y: ty - 6 },
    { x: tx + 54, y: ty - 18 },
    { x: tx + 108, y: ty - 4 },
    { x: tx + 116, y: ty + 76 },
  ], '#05090d');
  // 内壁
  poly(ctx, [
    { x: tx + 2, y: ty + 70 },
    { x: tx + 8, y: ty + 8 },
    { x: tx + 50, y: ty - 2 },
    { x: tx + 96, y: ty + 8 },
    { x: tx + 102, y: ty + 68 },
  ], '#010203');
  // 拱顶石
  for (let i = 0; i < 7; i += 1) {
    line(ctx, tx - 8 + i * 18, ty - 6, tx + 2 + i * 16, ty + 8, 'rgba(130, 150, 154, 0.09)', 1);
  }
  // 钢轨从隧道里延伸出来
  for (const off of [-17, 17]) {
    line(ctx, tx + 52 + off, ty + 62, 240 + off * 2.2, 270, 'rgba(104, 112, 112, 0.30)', 2);
  }
  // 隧道口的红灯
  const pulse = 0.55 + Math.sin(t * 3.2) * 0.2;
  fill(ctx, `rgba(210, 58, 42, ${pulse})`, tx + 102, ty + 14, 2, 2);
  glow(ctx, tx + 103, ty + 15, 18, '205, 58, 42', 0.18 * pulse);
  // 洞口涌出的黑烟
  for (let i = 0; i < 6; i += 1) {
    const sx = tx + 20 + i * 12;
    const sy = ty + 42 - i * 5 - ((t * 5 + i * 7) % 16);
    ctx.fillStyle = `rgba(20, 26, 29, ${0.10 - i * 0.01})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 10 + i * 4, 14 + i * 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 站牌
  fill(ctx, '#2a2419', tx + 42, ty - 48, 52, 16);
  line(ctx, tx + 43, ty - 47, tx + 93, ty - 47, 'rgba(180, 158, 118, 0.4)', 1);
  text(ctx, '北隧道', tx + 68, ty - 46, 'rgba(226, 210, 174, 0.82)', FONT_12, 'center');
  line(ctx, tx + 68, ty - 32, tx + 68, ty + 2, 'rgba(80, 64, 43, 0.7)', 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawRails(ctx, t) {
  // 道砟/雪地
  const ground = ctx.createLinearGradient(0, 174, 0, 270);
  ground.addColorStop(0, '#2e3a3f');
  ground.addColorStop(1, '#0d1418');
  ctx.fillStyle = ground;
  ctx.fillRect(-6, 174, 492, 100);
  // 枕木
  for (let i = 0; i < 10; i += 1) {
    const y = 178 + i * 10;
    const spread = 16 + i * 5;
    ctx.fillStyle = `rgba(29, 24, 17, ${0.35 + i * 0.03})`;
    ctx.fillRect(240 - spread, y, spread * 2, 2);
    fill(ctx, 'rgba(200, 220, 222, 0.045)', 240 - spread, y - 1, spread * 2, 1);
  }
  // 铁轨高光
  for (const off of [-1, 1]) {
    line(ctx, 240 + off * 26, 174, 240 + off * 86, 270, 'rgba(190, 206, 208, 0.18)', 2);
    line(ctx, 240 + off * 24, 174, 240 + off * 82, 270, 'rgba(80, 90, 92, 0.22)', 1);
  }
  // 散落的雪
  for (let i = 0; i < 30; i += 1) {
    const x = 120 + rand(i + 30) * 240;
    const y = 190 + rand(i + 60) * 70;
    fill(ctx, 'rgba(220, 232, 232, 0.09)', x, y, 1, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawWreck(ctx, t) {
  // 翻倒的车厢/机车，车头扎在雪里，左侧脱轨
  ctx.save();
  ctx.translate(106, 184);
  ctx.rotate(-0.08);

  // 车底下的雪堆和一段被压弯的钢轨，别让它像浮在空中
  fill(ctx, 'rgba(198, 218, 222, 0.06)', -18, 3, 126, 7);
  fill(ctx, 'rgba(220, 234, 234, 0.08)', -8, 5, 78, 2);
  line(ctx, -26, 2, 64, 0, 'rgba(128, 140, 142, 0.20)', 1);
  line(ctx, -24, 4, 62, 2, 'rgba(70, 80, 82, 0.32)', 1);
  line(ctx, 84, 2, 118, 9, 'rgba(128, 140, 142, 0.18)', 1);

  // 车厢主体
  fill(ctx, '#0d1317', 0, -28, 86, 28);
  fill(ctx, '#151d21', 4, -32, 76, 5);
  fill(ctx, '#090e12', 0, -4, 86, 6);
  // 车顶的雪和通风口
  fill(ctx, 'rgba(210, 226, 228, 0.19)', 4, -32, 76, 1);
  fill(ctx, '#0a0f13', 24, -37, 12, 5);
  fill(ctx, 'rgba(190, 208, 212, 0.10)', 24, -37, 12, 1);
  // 车窗
  for (let i = 0; i < 3; i += 1) {
    fill(ctx, 'rgba(190, 145, 73, 0.10)', 10 + i * 24, -23, 12, 9);
    fill(ctx, 'rgba(240, 180, 92, 0.18)', 11 + i * 24, -22, 1, 7);
  }
  // 铆钉/裂口
  for (let i = 0; i < 7; i += 1) {
    fill(ctx, 'rgba(140, 152, 150, 0.13)', 7 + i * 11, -6, 1, 1);
  }
  line(ctx, 38, -28, 42, -12, 'rgba(0,0,0,0.55)', 1);
  line(ctx, 42, -12, 40, -4, 'rgba(0,0,0,0.5)', 1);

  // 断裂的车钩/轮子
  ctx.fillStyle = '#040607';
  for (const wx of [18, 68]) {
    ctx.beginPath();
    ctx.arc(wx, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(140, 152, 150, 0.12)';
  for (const wx of [18, 68]) {
    ctx.beginPath();
    ctx.arc(wx, -1, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // 脱落的一只轮子
  ctx.fillStyle = '#050708';
  ctx.beginPath();
  ctx.arc(90, 8, 6, 0, Math.PI * 2);
  ctx.fill();
  line(ctx, 90, 2, 90, 14, 'rgba(0,0,0,0.55)', 1);

  // 火光/烟
  const flame = 0.6 + Math.sin(t * 7) * 0.15;
  fill(ctx, `rgba(255, 130, 48, ${0.45 * flame})`, 76, -18, 3, 8);
  glow(ctx, 78, -15, 36, '255, 130, 48', 0.10 * flame);
  for (let i = 0; i < 5; i += 1) {
    const sx = 70 + i * 8;
    const sy = -34 - i * 9 - ((t * 6 + i * 8) % 15);
    ctx.fillStyle = `rgba(35, 40, 40, ${0.10 - i * 0.014})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 8 + i * 4, 10 + i * 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 散落的枕木/铁片
  for (let i = 0; i < 5; i += 1) {
    line(ctx, 150 + i * 12, 220 + i * 3, 176 + i * 12, 216 + i * 3, 'rgba(54, 43, 29, 0.7)', 2);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawBlueColumn(ctx, t) {
  // 从隧道里退下来的蓝衣友军。不是敌军，是打残了的自己人。
  const p = clamp((t - 1.4) / 5.4, 0, 1);
  const march = ease(p);
  for (let i = 0; i < 7; i += 1) {
    const phase = t + i * 0.9;
    const x = 268 - march * (38 + i * 9) + (i % 3) * 5;
    const y = 196 + march * (24 + i * 2) + Math.floor(i / 3) * 6;
    drawRetreatSoldier(ctx, x, y, 23 + (i % 2) * 3, phase, {
      bandage: i % 3 === 0,
      crutch: i === 4,
      flag: i === 0,
      slump: i % 2 ? 0.2 : 0.5,
    });
  }
  // 一个靠在铁轨边坐下的伤兵
  drawRetreatSoldier(ctx, 318, 214, 26, t + 3, { bandage: true, slump: 0.7, sitting: true });

  // 蓝色残旗
  const fx = 276 - march * 44;
  const fy = 186 + march * 25;
  line(ctx, fx + 4, fy, fx + 4, fy - 58, 'rgba(70, 56, 38, 0.95)', 2);
  const wave = Math.sin(t * 1.8) * 2;
  poly(ctx, [
    { x: fx + 5, y: fy - 57 },
    { x: fx + 34 + wave, y: fy - 52 },
    { x: fx + 28 + wave, y: fy - 42 },
    { x: fx + 18, y: fy - 44 },
    { x: fx + 10, y: fy - 39 },
    { x: fx + 5, y: fy - 42 },
  ], 'rgba(45, 68, 84, 0.95)');
  fill(ctx, 'rgba(185, 207, 215, 0.30)', fx + 6, fy - 55, 23, 1);
  fill(ctx, 'rgba(143, 47, 39, 0.55)', fx + 6, fy - 50, 12, 2);

  // 一个担架/伤兵被拖在后面
  line(ctx, 346 - march * 30, 222, 382 - march * 30, 222, 'rgba(80, 62, 42, 0.8)', 1);
  fill(ctx, 'rgba(198, 192, 175, 0.35)', 348 - march * 30, 220, 32, 3);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawRetreatSoldier(ctx, x, y, h, t, opts = {}) {
  const slump = opts.slump ?? 0.3;
  const step = Math.sin(t * 3.2 + x) * 2;
  const lean = opts.sitting ? 0 : (opts.bandage ? 2 : 1) + slump * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 2, 7, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  if (opts.sitting) ctx.rotate(-0.18);
  // 蓝灰军大衣
  fill(ctx, '#121b22', -2 + lean, -h + 5, 8, h - (opts.sitting ? 12 : 8));
  fill(ctx, 'rgba(36, 54, 66, 0.7)', -1 + lean, -h + 7, 5, h - 14);
  // 肩
  fill(ctx, '#0a1116', -3 + lean, -h + 5, 10, 4);
  // 头盔
  ctx.fillStyle = '#0a1116';
  ctx.beginPath();
  ctx.arc(1.5 + lean, -h + 1, 4.2, Math.PI, 0);
  ctx.fill();
  fill(ctx, '#0a1116', -3 + lean, -h + 1, 9, 2);
  // 冷光轮廓
  line(ctx, -2 + lean, -h + 5, -2 + lean, -4, 'rgba(150, 185, 200, 0.18)', 1);
  line(ctx, 6 + lean, -h + 6, 7 + lean, -4, 'rgba(110, 160, 185, 0.20)', 1);
  // 腿
  if (!opts.sitting) {
    line(ctx, 0, -4, -1 + step, 2, 'rgba(12, 18, 22, 0.95)', 2);
    line(ctx, 3, -4, 5 - step, 2, 'rgba(12, 18, 22, 0.95)', 2);
  } else {
    line(ctx, 2, -8, 11, -2, 'rgba(12, 18, 22, 0.95)', 3);
  }
  // 手臂
  line(ctx, -2 + lean, -h + 8, -5, -h + 17, 'rgba(12, 18, 22, 0.95)', 2);
  line(ctx, 6 + lean, -h + 8, 9, -h + 17, 'rgba(12, 18, 22, 0.95)', 2);
  // 绷带
  if (opts.bandage) {
    fill(ctx, 'rgba(220, 214, 198, 0.8)', -1 + lean, -h + 1, 5, 2);
    fill(ctx, 'rgba(220, 214, 198, 0.5)', 4, -h + 6, 3, 2);
  }
  // 拐杖
  if (opts.crutch) {
    line(ctx, -5, -h + 7, -9, 2, 'rgba(80, 62, 42, 0.95)', 1);
    line(ctx, -9, 2, -6, 3, 'rgba(80, 62, 42, 0.9)', 1);
  }
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSignal(ctx, t) {
  // 红信号灯，像在说：这条路封了
  const x = 404;
  const y = 174;
  line(ctx, x, y, x, y - 48, 'rgba(45, 38, 26, 0.95)', 2);
  fill(ctx, '#0a0d0e', x - 4, y - 58, 9, 12);
  const pulse = 0.55 + Math.sin(t * 2.8) * 0.25;
  fill(ctx, `rgba(210, 58, 42, ${pulse})`, x - 1, y - 54, 3, 3);
  glow(ctx, x, y - 52, 28, '210, 58, 42', 0.16 * pulse);
  // 雪落在灯罩上
  fill(ctx, 'rgba(220, 232, 232, 0.20)', x - 4, y - 58, 9, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSnow(ctx, t) {
  for (let i = 0; i < 85; i += 1) {
    const speed = 4 + rand(i + 200) * 9;
    const x = (rand(i + 300) * 480 + Math.sin(t * 0.7 + i) * 6 + t * 4) % 480;
    const y = (rand(i + 400) * 270 + t * speed) % 270;
    fill(ctx, `rgba(226, 236, 233, ${0.10 + rand(i + 500) * 0.24})`, x, y, 1, 1);
  }
  for (let i = 0; i < 16; i += 1) {
    const x = (rand(i + 800) * 480 + Math.sin(t + i * 2) * 8 + t * 6) % 480;
    const y = (rand(i + 900) * 270 + t * (9 + rand(i) * 8)) % 270;
    fill(ctx, 'rgba(228, 238, 235, 0.22)', x, y, 2, 2);
  }
}
