// @ts-check

/**
 * 过场里“会动的东西”。
 *
 * 底片是 AI 静帧，人物和光必须由这一层补上，
 * 否则整段只是会推镜的幻灯片。
 */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 探照灯：从塔楼/城墙扫过天空，灯柱本身有体积。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{
 *   x:number, y:number, angle:number, sweep?:number, speed?:number,
 *   length?:number, width?:number, alpha?:number, rgb?:string, phase?:number,
 * }} o
 */
export function drawSearchlight(ctx, t, o) {
  const sweep = o.sweep ?? 0.28;
  const speed = o.speed ?? 0.32;
  const length = o.length ?? 300;
  const width = o.width ?? 0.18;
  const alpha = o.alpha ?? 0.09;
  const rgb = o.rgb ?? '198, 224, 232';
  const a = o.angle + Math.sin(t * speed + (o.phase ?? 0)) * sweep;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(a);
  const g = ctx.createLinearGradient(0, 0, length, 0);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(0.35, `rgba(${rgb}, ${alpha * 0.55})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, -length * width);
  ctx.lineTo(length, length * width);
  ctx.closePath();
  ctx.fill();

  // 灯芯，给冷光一个落点
  ctx.strokeStyle = `rgba(${rgb}, ${alpha * 1.6})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(length * 0.7, 0);
  ctx.stroke();

  ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.7, alpha * 5)})`;
  ctx.fillRect(-1, -1, 3, 3);
  ctx.restore();
}

/**
 * 塔楼/民居里没熄的灯。像素化会把暖色压掉，这里补回来。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{x:number,y:number,g?:number}[]} points
 * @param {number} [seed]
 */
export function drawWarmWindows(ctx, t, points, seed = 0) {
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const flick = 0.55 + Math.sin(t * (1.2 + rand(i + seed) * 1.6) + i * 2.1) * 0.3;
    const g = p.g ?? 0;
    if (g > 0) {
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, g);
      grad.addColorStop(0, `rgba(255, 176, 92, ${0.16 * flick})`);
      grad.addColorStop(1, 'rgba(255, 176, 92, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - g, p.y - g, g * 2, g * 2);
    }
    ctx.fillStyle = `rgba(255, 197, 122, ${0.35 + flick * 0.55})`;
    const w = rand(i + 90 + seed) > 0.7 ? 2 : 1;
    ctx.fillRect(p.x, p.y, w, 2);
    ctx.fillStyle = `rgba(120, 62, 26, ${0.35 * flick})`;
    ctx.fillRect(p.x, p.y + 2, w, 1);
  }
}

/**
 * 旗帜。不是贴图，旗面有连续的波。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x 旗杆顶端
 * @param {number} y
 * @param {number} t
 * @param {{w?:number,h?:number,dir?:1|-1,torn?:boolean,alpha?:number}} [o]
 */
export function drawFlag(ctx, x, y, t, o = {}) {
  const w = o.w ?? 24;
  const h = o.h ?? 13;
  const dir = o.dir ?? 1;
  const torn = o.torn ?? false;
  const alpha = o.alpha ?? 1;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // 旗杆
  ctx.fillStyle = '#2a2119';
  ctx.fillRect(-1, -4, 2, h + 22);
  ctx.fillStyle = 'rgba(210, 190, 150, 0.25)';
  ctx.fillRect(-1, -4, 1, h + 22);

  // 旗面：三条竖带，越靠外摆幅越大
  const steps = 4;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const wave = Math.sin(t * 3.1 - u * 3.4) * (1 + u * 2.4);
    top.push({ x: 2 + u * w, y: 1 + wave * 0.9 });
    bottom.push({ x: 2 + u * w, y: 1 + h + wave * 1.6 });
  }
  ctx.beginPath();
  ctx.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i += 1) ctx.lineTo(top[i].x, top[i].y);
  if (torn) {
    // 缺口
    const bx = top[steps].x;
    ctx.lineTo(bx + 2, (top[steps].y + bottom[steps].y) * 0.5);
    ctx.lineTo(bx - 1, bottom[steps].y - 3);
    ctx.lineTo(bx - 4, bottom[steps].y);
  } else {
    ctx.lineTo(bottom[steps].x, bottom[steps].y);
  }
  for (let i = bottom.length - 1; i >= 0; i -= 1) ctx.lineTo(bottom[i].x, bottom[i].y);
  ctx.closePath();
  ctx.fillStyle = '#6f2a24';
  ctx.fill();

  // 布面折痕
  ctx.strokeStyle = 'rgba(32, 12, 10, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < steps; i += 1) {
    ctx.beginPath();
    ctx.moveTo(top[i].x, top[i].y + 1);
    ctx.lineTo(bottom[i].x - 1, bottom[i].y - 1);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220, 150, 110, 0.18)';
  ctx.beginPath();
  ctx.moveTo(top[1].x, top[1].y + 1);
  ctx.lineTo(top[3].x, top[3].y + 1);
  ctx.stroke();
  ctx.restore();
}

/**
 * 一个会走路的兵：头盔、大衣、步枪、呼吸。
 * 脚底在 (x,y)，默认朝右；dir=-1 朝左。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} t
 * @param {{
 *   scale?:number, dir?:1|-1, phase?:number, lantern?:boolean,
 *   alpha?:number, rifle?:boolean, coat?:string,
 * }} [o]
 */
export function drawSoldier(ctx, x, y, t, o = {}) {
  const s = o.scale ?? 1;
  const dir = o.dir ?? 1;
  const phase = o.phase ?? t * 3.2;
  const alpha = o.alpha ?? 1;
  const stride = Math.sin(phase) * 3.1;
  const lift = Math.max(0, Math.cos(phase)) * 1.4;
  const bob = Math.abs(Math.sin(phase)) * 1.1;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y - bob);
  ctx.scale(s * dir, s);
  ctx.lineCap = 'butt';

  // 雪地影子
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 1, 12, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 后腿
  ctx.strokeStyle = '#05080b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-2, -15);
  ctx.lineTo(-4 - stride * 0.55, -7);
  ctx.lineTo(-5 - stride, 0);
  ctx.stroke();
  // 前腿
  ctx.strokeStyle = '#0b1116';
  ctx.beginPath();
  ctx.moveTo(2, -15);
  ctx.lineTo(3 + stride * 0.55, -7);
  ctx.lineTo(4 + stride, -lift);
  ctx.stroke();
  // 靴子
  ctx.fillStyle = '#040607';
  ctx.fillRect(-7 - stride, -1, 5, 2);
  ctx.fillRect(2 + stride, -1 - lift, 5, 2);

  // 背包
  ctx.fillStyle = '#070b0e';
  ctx.fillRect(-11, -27, 6, 12);
  ctx.fillStyle = 'rgba(60, 82, 92, 0.22)';
  ctx.fillRect(-11, -27, 6, 1);

  // 大衣
  ctx.fillStyle = o.coat ?? '#0a1015';
  ctx.beginPath();
  ctx.moveTo(-7, -30);
  ctx.lineTo(4, -31);
  ctx.lineTo(9, -26);
  ctx.lineTo(8, -14);
  ctx.lineTo(3, -11);
  ctx.lineTo(-5, -12);
  ctx.lineTo(-9, -20);
  ctx.closePath();
  ctx.fill();
  // 下摆分叉
  ctx.fillStyle = '#05090c';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(1, -12);
  ctx.lineTo(4, -11);
  ctx.lineTo(2, -23);
  ctx.closePath();
  ctx.fill();
  // 冷光边
  ctx.strokeStyle = 'rgba(145, 180, 194, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-7, -29);
  ctx.lineTo(-9, -20);
  ctx.moveTo(-5, -11);
  ctx.lineTo(3, -11);
  ctx.stroke();

  // 步枪：斜扛在肩上
  if (o.rifle !== false) {
    ctx.strokeStyle = '#151c21';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -30);
    ctx.lineTo(-8, -20);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160, 184, 190, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(9, -30);
    ctx.lineTo(-7, -20.5);
    ctx.stroke();
    ctx.fillStyle = '#211710';
    ctx.fillRect(7, -31, 4, 3);
  }

  // 摆臂
  const armSwing = Math.sin(phase + Math.PI) * 2;
  ctx.strokeStyle = '#0b1116';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, -27);
  ctx.lineTo(6 + armSwing, -21);
  ctx.lineTo(5 + armSwing, -16);
  ctx.stroke();

  // 头/钢盔
  ctx.fillStyle = '#070c10';
  ctx.beginPath();
  ctx.arc(1, -35, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d1418';
  ctx.beginPath();
  ctx.arc(1, -36, 4.6, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-4, -36, 10, 1);
  ctx.fillStyle = 'rgba(150, 180, 190, 0.18)';
  ctx.fillRect(-2, -37, 5, 1);

  // 提灯：给夜间巡逻一个暖色焦点
  if (o.lantern) {
    const glowPulse = 0.72 + Math.sin(t * 4.2 + phase) * 0.12;
    const lx = 8 + armSwing;
    const ly = -15;
    ctx.fillStyle = `rgba(255, 176, 82, ${0.82 * glowPulse})`;
    ctx.fillRect(lx, ly, 2, 2);
    const g = ctx.createRadialGradient(lx + 1, ly + 1, 0, lx + 1, ly + 1, 22);
    g.addColorStop(0, `rgba(255, 170, 74, ${0.26 * glowPulse})`);
    g.addColorStop(1, 'rgba(255, 170, 74, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 22, ly - 22, 46, 46);
  }

  // 哈气
  const breathP = (t * 0.55 + (o.phase ?? 0) * 0.2) % 1;
  if (breathP < 0.35) {
    ctx.fillStyle = `rgba(220, 232, 230, ${0.10 * (1 - breathP / 0.35)})`;
    ctx.beginPath();
    ctx.ellipse(6, -34, 3 + breathP * 4, 1.6 + breathP * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 一列行军的人。远近两排，脚底有雪屑。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{
 *   x0:number, y:number, count?:number, dir?:1|-1, speed?:number,
 *   spacing?:number, scale?:number, startAt?:number, lantern?:boolean,
 * }} o
 */
export function drawMarchingColumn(ctx, t, o) {
  const count = o.count ?? 6;
  const dir = o.dir ?? -1;
  const speed = o.speed ?? 26;
  const spacing = o.spacing ?? 21;
  const scale = o.scale ?? 0.9;
  const startAt = o.startAt ?? 0;
  const travel = Math.max(0, t - startAt) * speed;

  // 后排：更暗、更小，给队伍厚度
  for (let i = count - 1; i >= 0; i -= 1) {
    const x = o.x0 + dir * (travel + i * spacing + 7);
    if (x < -40 || x > 520) continue;
    drawSoldier(ctx, x, o.y - 4, t, {
      scale: scale * 0.82,
      dir,
      phase: t * 3.3 + i * 0.85,
      alpha: 0.48,
      rifle: true,
      coat: '#070c10',
    });
  }

  // 前排
  for (let i = 0; i < count; i += 1) {
    const x = o.x0 + dir * (travel + i * spacing);
    if (x < -40 || x > 520) continue;
    drawSoldier(ctx, x, o.y, t, {
      scale,
      dir,
      phase: t * 3.3 + i * 0.85,
      lantern: o.lantern && i === 0,
      rifle: true,
    });
    // 踢起的雪屑
    const kick = Math.abs(Math.sin(t * 3.3 + i * 0.85));
    if (kick > 0.6) {
      ctx.fillStyle = 'rgba(218, 232, 233, 0.20)';
      const kx = x - dir * (4 + kick * 8);
      ctx.fillRect(kx, o.y - 2 - kick * 4, 1, 1);
      ctx.fillRect(kx - dir * 3, o.y - 1 - kick * 2, 1, 1);
    }
  }
}

/**
 * 乌鸦：从天上横穿，翅膀在扇。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{y?:number, count?:number, speed?:number, alpha?:number, seed?:number}} [o]
 */
export function drawCrows(ctx, t, o = {}) {
  const count = o.count ?? 5;
  const speed = o.speed ?? 14;
  const alpha = o.alpha ?? 0.7;
  const baseY = o.y ?? 64;
  const seed = o.seed ?? 0;
  for (let i = 0; i < count; i += 1) {
    const span = 620;
    const x = 520 - ((t * speed + i * 97 + rand(i + seed) * 120) % span);
    const y = baseY + Math.sin(t * 0.9 + i * 1.6) * (5 + rand(i) * 12) + rand(i + 4) * 30;
    const flap = Math.sin(t * 9 + i * 1.9);
    const size = 2.2 + rand(i + 8) * 1.6;
    ctx.save();
    ctx.globalAlpha *= alpha * (0.55 + rand(i + 2) * 0.45);
    ctx.strokeStyle = '#0a0f13';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - size, y - flap * 2);
    ctx.lineTo(x, y);
    ctx.lineTo(x + size, y - flap * 2);
    ctx.stroke();
    ctx.fillStyle = '#0a0f13';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
  }
}

/**
 * 火车烟：硬边像素团，不用大块半透明椭圆。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{
 *   x:number, y:number, count?:number, rise?:number, drift?:number,
 *   speed?:number, size?:number, light?:boolean,
 * }} o
 */
export function drawSteamPlume(ctx, t, o) {
  const count = o.count ?? 9;
  const rise = o.rise ?? 86;
  const drift = o.drift ?? 24;
  const speed = o.speed ?? 0.12;
  const base = o.size ?? 5;
  for (let i = 0; i < count; i += 1) {
    const p = (t * speed + i / count) % 1;
    const x = o.x + Math.sin(t * 0.6 + i * 1.9) * 3 + p * drift;
    const y = o.y - p * rise;
    const r = base + p * base * 1.9;
    const a = (1 - p) * 0.22;
    ctx.fillStyle = `rgba(64, 78, 84, ${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(126, 142, 146, ${a * 0.45})`;
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    if (o.light) {
      ctx.fillStyle = `rgba(230, 152, 80, ${a * 0.35})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

/**
 * 信号灯：挂在杆上被风吹得摆，红光一明一暗。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} t
 * @param {{alpha?:number, rgb?:string}} [o]
 */
export function drawSignalLamp(ctx, x, y, t, o = {}) {
  const alpha = o.alpha ?? 1;
  const rgb = o.rgb ?? '218, 62, 44';
  const swing = Math.sin(t * 1.7) * 0.22;
  const pulse = 0.55 + Math.sin(t * 2.6) * 0.22;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // 杆和横臂
  ctx.fillStyle = '#161a1c';
  ctx.fillRect(x, y - 34, 2, 42);
  ctx.save();
  ctx.translate(x + 1, y - 30);
  ctx.rotate(swing);
  ctx.fillStyle = '#161a1c';
  ctx.fillRect(0, 0, 14, 2);
  // 灯体
  ctx.fillStyle = '#0a0c0d';
  ctx.fillRect(11, 1, 6, 7);
  ctx.fillStyle = `rgba(${rgb}, ${0.75 + pulse * 0.25})`;
  ctx.fillRect(13, 3, 2, 3);
  // 光晕
  const g = ctx.createRadialGradient(14, 4, 0, 14, 4, 28);
  g.addColorStop(0, `rgba(${rgb}, ${0.20 * pulse})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-14, -24, 56, 56);
  ctx.restore();

  ctx.restore();
}

/**
 * 战壕前景：两侧的壕壁、底部的沙袋和一支靠在壕沿上的步枪。
 * 底图是开阔雪地，这一层负责把“他们在战壕里”说清楚，
 * 而不是靠台词解释。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {{alpha?:number}} [o]
 */
export function drawTrenchForeground(ctx, t, o = {}) {
  const alpha = o.alpha ?? 1;
  ctx.save();
  ctx.globalAlpha *= alpha;

  // 两侧壕壁：只压边缘，不挡两张脸
  const left = ctx.createLinearGradient(0, 0, 68, 0);
  left.addColorStop(0, 'rgba(2, 6, 9, 0.88)');
  left.addColorStop(0.55, 'rgba(2, 6, 9, 0.38)');
  left.addColorStop(1, 'rgba(2, 6, 9, 0)');
  ctx.fillStyle = left;
  ctx.fillRect(0, 25, 68, 220);

  const right = ctx.createLinearGradient(480, 0, 412, 0);
  right.addColorStop(0, 'rgba(2, 6, 9, 0.88)');
  right.addColorStop(0.55, 'rgba(2, 6, 9, 0.38)');
  right.addColorStop(1, 'rgba(2, 6, 9, 0)');
  ctx.fillStyle = right;
  ctx.fillRect(412, 25, 68, 220);

  // 壕壁不是一条直线，给它一点被挖开的土沿
  ctx.fillStyle = 'rgba(3, 7, 10, 0.62)';
  ctx.beginPath();
  ctx.moveTo(0, 25);
  ctx.lineTo(54, 25);
  ctx.lineTo(42, 72);
  ctx.lineTo(50, 118);
  ctx.lineTo(34, 164);
  ctx.lineTo(46, 205);
  ctx.lineTo(30, 245);
  ctx.lineTo(0, 245);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(480, 25);
  ctx.lineTo(426, 25);
  ctx.lineTo(440, 74);
  ctx.lineTo(430, 122);
  ctx.lineTo(446, 168);
  ctx.lineTo(434, 208);
  ctx.lineTo(450, 245);
  ctx.lineTo(480, 245);
  ctx.closePath();
  ctx.fill();
  // 土沿上的雪
  ctx.fillStyle = 'rgba(198, 218, 222, 0.20)';
  for (let i = 0; i < 12; i += 1) {
    const y = 36 + i * 17;
    ctx.fillRect(38 + rand(i + 61) * 12, y, 2, 1);
    ctx.fillRect(438 + rand(i + 71) * 12, y, 2, 1);
  }

  // 底部沙袋：两排，前排更暗，像镜头贴着壕沿
  for (let row = 0; row < 2; row += 1) {
    const y = 212 + row * 12;
    for (let i = -1; i < 11; i += 1) {
      const x = i * 50 + (row ? 24 : 0) + Math.sin(i * 2.1 + row) * 2;
      const w = 46 + ((i + 2) % 3) * 4;
      const h = 14;
      ctx.fillStyle = row === 0 ? '#111a1f' : '#0a1216';
      ctx.beginPath();
      ctx.moveTo(x + 5, y);
      ctx.quadraticCurveTo(x, y, x, y + 5);
      ctx.lineTo(x, y + h - 4);
      ctx.quadraticCurveTo(x, y + h, x + 5, y + h);
      ctx.lineTo(x + w - 5, y + h);
      ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - 4);
      ctx.lineTo(x + w, y + 5);
      ctx.quadraticCurveTo(x + w, y, x + w - 5, y);
      ctx.closePath();
      ctx.fill();
      // 袋口的积雪和鼓包
      ctx.fillStyle = 'rgba(198, 218, 222, 0.22)';
      ctx.fillRect(x + 4, y + 1, w - 8, 1);
      ctx.fillStyle = 'rgba(146, 168, 174, 0.10)';
      ctx.fillRect(x + 7, y + 2, w - 15, 1);
      ctx.fillStyle = 'rgba(210, 226, 228, 0.30)';
      ctx.fillRect(x + 10 + rand(i + row * 7) * (w - 22), y, 2, 1);
      // 缝线
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(x + Math.round(w * 0.46), y + 3, 1, h - 4);
    }
  }

  // 靠在壕沿上的步枪：给左前景一个实物
  ctx.strokeStyle = '#151d22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, 244);
  ctx.lineTo(58, 198);
  ctx.stroke();
  ctx.fillStyle = '#2a1c12';
  ctx.beginPath();
  ctx.moveTo(34, 244);
  ctx.lineTo(42, 244);
  ctx.lineTo(48, 228);
  ctx.lineTo(42, 226);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 188, 196, 0.18)';
  ctx.fillRect(56, 196, 3, 1);

  // 画面外一盆炭火的暖光：冷蓝里唯一的热源，也让背景的第三个人有落点
  const pulse = 0.72 + Math.sin(t * 3.1) * 0.12;
  const g = ctx.createRadialGradient(250, 246, 0, 250, 246, 96);
  g.addColorStop(0, `rgba(255, 146, 58, ${0.14 * pulse})`);
  g.addColorStop(0.45, `rgba(255, 130, 48, ${0.05 * pulse})`);
  g.addColorStop(1, 'rgba(255, 130, 48, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(154, 150, 192, 96);

  // 近处沙袋上的雪粒
  for (let i = 0; i < 18; i += 1) {
    const x = 20 + rand(i + 31) * 440;
    const y = 226 + rand(i + 47) * 18;
    ctx.fillStyle = `rgba(220, 232, 232, ${0.08 + rand(i + 9) * 0.16})`;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.restore();
}

/**
 * 嘴边的哈气。两个人的节奏错开，别像同一台机器。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} x
 * @param {number} y
 * @param {number} [phase]
 * @param {1|-1} [dir]
 */
export function drawBreath(ctx, t, x, y, phase = 0, dir = 1) {
  const p = (t * 0.38 + phase) % 1;
  if (p > 0.62) return;
  const q = p / 0.62;
  ctx.save();
  for (let i = 0; i < 3; i += 1) {
    const d = q * (8 + i * 4.5);
    ctx.fillStyle = `rgba(218, 232, 232, ${(1 - q) * (0.26 - i * 0.05)})`;
    ctx.beginPath();
    ctx.ellipse(x + dir * d, y - q * 2 - i, 1.5 + q * 2.4, 1 + q * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 老兵嘴角的烟：一点橙红，一缕细烟。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} x
 * @param {number} y
 * @param {number} [alpha]
 */
export function drawCigarette(ctx, t, x, y, alpha = 1) {
  const pulse = 0.68 + Math.sin(t * 4.1) * 0.18 + Math.sin(t * 11.7) * 0.08;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(205, 196, 176, 0.55)';
  ctx.fillRect(x - 2, y, 3, 1);
  ctx.fillStyle = `rgba(255, 132, 54, ${0.78 * pulse})`;
  ctx.fillRect(x, y, 1, 1);
  const g = ctx.createRadialGradient(x + 0.5, y + 0.5, 0, x + 0.5, y + 0.5, 10);
  g.addColorStop(0, `rgba(255, 130, 50, ${0.20 * pulse})`);
  g.addColorStop(1, 'rgba(255, 130, 50, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 9, y - 9, 20, 20);
  for (let i = 0; i < 4; i += 1) {
    const p = (t * 0.24 + i * 0.23) % 1;
    const sx = x + Math.sin(t * 0.8 + i * 1.3) * 2 - p * 5;
    const sy = y - p * 24;
    ctx.fillStyle = `rgba(188, 200, 200, ${(1 - p) * 0.09})`;
    ctx.fillRect(sx, sy, 1, 1);
  }
  ctx.restore();
}

/**
 * 沙盘上的推进箭头：虚线在走，箭头在压近。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawMapMoves(ctx, t) {
  const red = '184, 54, 42';
  const blue = '70, 116, 150';
  const arrows = [
    { x1: 272, y1: 66, x2: 268, y2: 104, c: red },
    { x1: 424, y1: 148, x2: 364, y2: 148, c: red },
    { x1: 246, y1: 226, x2: 246, y2: 198, c: red },
    { x1: 246, y1: 252, x2: 246, y2: 218, c: blue },
  ];
  for (let i = 0; i < arrows.length; i += 1) {
    const a = arrows[i];
    const isBlue = a.c === blue;
    const phase = (t * 0.22 + i * 0.17) % 1;
    const x2 = a.x1 + (a.x2 - a.x1) * (isBlue ? clamp(phase * 1.4, 0, 1) : 1);
    const y2 = a.y1 + (a.y2 - a.y1) * (isBlue ? clamp(phase * 1.4, 0, 1) : 1);
    ctx.save();
    ctx.globalAlpha *= isBlue ? 0.55 + Math.sin(t * 3.2) * 0.12 : 0.62;
    ctx.strokeStyle = `rgba(${a.c}, 0.9)`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -t * (isBlue ? 9 : 14);
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 箭头
    const ang = Math.atan2(y2 - a.y1, x2 - a.x1);
    ctx.fillStyle = `rgba(${a.c}, 0.95)`;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.5) * 7, y2 - Math.sin(ang - 0.5) * 7);
    ctx.lineTo(x2 - Math.cos(ang + 0.5) * 7, y2 - Math.sin(ang + 0.5) * 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 被围的城：三道脉冲圈，像呼吸
  for (let k = 0; k < 3; k += 1) {
    const p = (t * 0.16 + k / 3) % 1;
    ctx.strokeStyle = `rgba(178, 52, 40, ${(1 - p) * 0.16})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(246, 138, 56 + p * 34, 38 + p * 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
