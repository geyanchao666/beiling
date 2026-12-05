// @ts-check

/**
 * 第二段：南门街头。
 * 电影分镜：前景看报的人 / 中景回城的败兵 / 后景城门与城墙。
 * 不写旁白。让“市民还相信报纸、败兵已经进城”同时出现在一个画面里。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d9cfb4';
const INK = '#1b1711';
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
function glow(ctx, cx, cy, r, color, innerAlpha) {
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
  g.addColorStop(0, color.replace('ALPHA', String(innerAlpha)));
  g.addColorStop(1, color.replace('ALPHA', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 */
export function drawStreetShot(ctx, t) {
  // 炮击时的一点点镜头震动
  const flash = Math.max(0, Math.sin(t * 0.58 - 0.6)) * (t > 0.7 && t < 12.4 ? 1 : 0);
  const shakeX = flash > 0.5 ? Math.sin(t * 81) * 0.9 : 0;
  const shakeY = flash > 0.5 ? Math.cos(t * 67) * 0.6 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 极慢的推镜：让街道有“正在逼近”的感觉
  const zoom = 1 + Math.min(0.042, t * 0.0045);
  ctx.translate(240, 142);
  ctx.scale(zoom, zoom);
  ctx.translate(-240, -142);

  drawSky(ctx, t, flash);
  drawFarSmoke(ctx, t, flash);
  drawWall(ctx, t);
  drawGate(ctx, t);
  drawBuildings(ctx, t);
  drawGround(ctx, t);

  // 雪雾：把城墙和人群之间拉开一层空气
  const haze = ctx.createLinearGradient(0, 118, 0, 238);
  haze.addColorStop(0, 'rgba(116, 146, 158, 0.10)');
  haze.addColorStop(0.48, 'rgba(96, 126, 138, 0.045)');
  haze.addColorStop(1, 'rgba(60, 82, 92, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-4, 118, 488, 122);

  drawStreetlamp(ctx, t);

  // 排队领配给的人：围着一只铁桶火盆
  drawQueue(ctx, t);
  drawFireBarrel(ctx, 157, 226, t);
  drawSandbags(ctx, 318, 204, t);
  drawSentry(ctx, 332, 198, t);

  // 军车先入画，再被人流挡住一半
  const truckP = ease(clamp((t - 1.5) / 8.8, 0, 1));
  drawAmbulance(ctx, 316 - truckP * 220, 184 + truckP * 34, t, 1.12);

  // 回城的败兵
  drawReturningColumn(ctx, t);

  // 看报的人与伤兵：前景两层，让画面有纵深
  drawForegroundReader(ctx, t);
  drawSeatedWounded(ctx, 424, 246, t);

  // 雪与呼吸
  drawSnow(ctx, t);
  drawBreath(ctx, 24, 198, t, 0.8);
  drawBreath(ctx, 100, 214, t + 1.7, 0.5);

  ctx.restore();

  // 画面四周压暗，中间留给城门
  const v = ctx.createRadialGradient(242, 148, 80, 242, 148, 300);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.7, 'rgba(0,0,0,0.16)');
  v.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 480, 270);

  // 胶片颗粒
  for (let i = 0; i < 64; i += 1) {
    const frame = Math.floor(t * 11);
    const x = Math.floor(rand(i * 3 + frame * 5) * 480);
    const y = Math.floor(rand(i * 7 + frame * 9) * 270);
    ctx.fillStyle = rand(i + frame) > 0.5 ? 'rgba(235, 228, 205, 0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 1, 1);
  }
}

// ---------------------------------------------------------------------------
// 天、烟、城墙
// ---------------------------------------------------------------------------

/** @param {CanvasRenderingContext2D} ctx */
function drawSky(ctx, t, flash) {
  const sky = ctx.createLinearGradient(0, 0, 0, 185);
  sky.addColorStop(0, '#040a10');
  sky.addColorStop(0.38, '#0b1720');
  sky.addColorStop(0.72, '#1b2b34');
  sky.addColorStop(1, '#445157');
  ctx.fillStyle = sky;
  ctx.fillRect(-4, -4, 488, 190);

  // 云层：横向扫笔，像冻住的烟
  for (let i = 0; i < 9; i += 1) {
    const y = 22 + i * 12;
    const w = 120 + rand(i + 2) * 190;
    const x = (rand(i + 4) * 480 + t * (1.6 + i * 0.15)) % 560 - 60;
    ctx.fillStyle = `rgba(${54 + i * 2}, ${66 + i * 2}, ${72 + i}, ${0.05 + rand(i) * 0.04})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, 7 + rand(i) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 城外炮火映在云底
  const fire = ctx.createRadialGradient(268, 106, 4, 268, 106, 130);
  fire.addColorStop(0, `rgba(255, 143, 62, ${0.11 + flash * 0.18})`);
  fire.addColorStop(0.45, `rgba(181, 77, 38, ${0.06 + flash * 0.09})`);
  fire.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fire;
  ctx.fillRect(100, 0, 340, 185);

  // 城门塔上的探照灯
  const sweep = Math.sin(t * 0.35 - 0.4) * 0.18;
  ctx.save();
  ctx.translate(410, 74);
  ctx.rotate(-0.75 + sweep);
  const beam = ctx.createLinearGradient(0, 0, 0, 180);
  beam.addColorStop(0, 'rgba(196, 218, 216, 0.14)');
  beam.addColorStop(0.6, 'rgba(160, 195, 198, 0.05)');
  beam.addColorStop(1, 'rgba(160, 195, 198, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(-28, 190);
  ctx.lineTo(26, 190);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawFarSmoke(ctx, t, flash) {
  // 城外烧着的什么，看不清，只有烟和火光
  for (let i = 0; i < 5; i += 1) {
    const x = 258 + i * 14 + Math.sin(t * 0.22 + i) * 8;
    const y = 110 - i * 10;
    ctx.fillStyle = `rgba(28, 35, 39, ${0.17 - i * 0.025})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 14 + i * 5, 25 + i * 9, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  // 火光边缘
  for (let i = 0; i < 4; i += 1) {
    const x = 250 + i * 17;
    const y = 152 + Math.sin(t * 7 + i) * 2;
    fill(ctx, `rgba(255, 135, 55, ${0.15 + flash * 0.25})`, x, y, 2, 2 + rand(i) * 3);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawWall(ctx, t) {
  const wallTop = 108;
  const wallBottom = 174;

  // 墙体
  const wall = ctx.createLinearGradient(0, wallTop, 0, wallBottom);
  wall.addColorStop(0, '#0a1116');
  wall.addColorStop(0.55, '#070d12');
  wall.addColorStop(1, '#04080b');
  ctx.fillStyle = wall;
  ctx.fillRect(-4, wallTop, 488, wallBottom - wallTop);
  // 砖缝
  for (let yy = wallTop + 5; yy < wallBottom; yy += 7) {
    line(ctx, -4, yy, 484, yy, 'rgba(112, 135, 145, 0.055)', 1);
  }
  for (let yy = wallTop + 8; yy < wallBottom; yy += 14) {
    for (let xx = -4 + ((yy / 14) % 2) * 9; xx < 484; xx += 18) {
      line(ctx, xx, yy, xx, yy + 7, 'rgba(112, 135, 145, 0.045)', 1);
    }
  }
  // 女儿墙 / 垛口
  for (let x = -4; x < 484; x += 19) {
    fill(ctx, '#070c10', x, wallTop - 9, 12, 9);
    fill(ctx, 'rgba(185, 206, 214, 0.16)', x, wallTop - 9, 12, 1);
    fill(ctx, 'rgba(185, 206, 214, 0.06)', x, wallTop - 9, 1, 9);
  }
  // 墙基积雪
  fill(ctx, 'rgba(190, 211, 219, 0.12)', -4, wallBottom - 2, 488, 2);

  // 两座角楼
  for (const [tx, side] of [[40, -1], [404, 1]]) {
    fill(ctx, '#05090d', tx, wallTop - 38, 38, 70);
    poly(ctx, [
      { x: tx - 7, y: wallTop - 37 },
      { x: tx + 19, y: wallTop - 58 },
      { x: tx + 45, y: wallTop - 37 },
    ], '#05090d');
    line(ctx, tx - 6, wallTop - 37, tx + 44, wallTop - 37, 'rgba(175, 200, 210, 0.18)', 1);
    // 窗
    for (let i = 0; i < 2; i += 1) {
      fill(ctx, `rgba(230, 170, 85, ${0.25 + Math.sin(t * 2 + i) * 0.04})`, tx + 10 + i * 14, wallTop - 26, 3, 5);
    }
    // 雪帽
    poly(ctx, [
      { x: tx + 2, y: wallTop - 52 },
      { x: tx + 19, y: wallTop - 60 },
      { x: tx + 36, y: wallTop - 52 },
      { x: tx + 30, y: wallTop - 49 },
      { x: tx + 19, y: wallTop - 55 },
      { x: tx + 8, y: wallTop - 49 },
    ], 'rgba(205, 220, 226, 0.22)');
    // 旗
    const wave = Math.sin(t * 1.7 + side) * 2;
    line(ctx, tx + 19, wallTop - 58, tx + 19, wallTop - 78, 'rgba(74, 58, 40, 0.9)', 1);
    poly(ctx, [
      { x: tx + 20, y: wallTop - 77 },
      { x: tx + 34 + wave, y: wallTop - 74 },
      { x: tx + 31 + wave, y: wallTop - 66 },
      { x: tx + 20, y: wallTop - 68 },
    ], 'rgba(53, 73, 86, 0.85)');
  }

  // 墙上的旧弹痕
  for (let i = 0; i < 18; i += 1) {
    const x = 50 + rand(i + 20) * 380;
    const y = wallTop + 8 + rand(i + 40) * 48;
    fill(ctx, 'rgba(0,0,0,0.28)', x, y, 1 + rand(i) * 2, 1);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawGate(ctx, t) {
  const gx = 228;
  const gw = 78;
  const top = 108;
  // 门楼
  fill(ctx, '#05090d', gx - 8, top - 44, gw + 16, 70);
  poly(ctx, [
    { x: gx - 18, y: top - 43 },
    { x: gx + gw / 2, y: top - 76 },
    { x: gx + gw + 18, y: top - 43 },
  ], '#05090d');
  line(ctx, gx - 17, top - 43, gx + gw + 17, top - 43, 'rgba(190, 212, 220, 0.20)', 1);
  // 雪顶
  poly(ctx, [
    { x: gx - 4, y: top - 66 },
    { x: gx + gw / 2, y: top - 75 },
    { x: gx + gw + 4, y: top - 66 },
    { x: gx + gw - 8, y: top - 63 },
    { x: gx + gw / 2, y: top - 70 },
    { x: gx + 8, y: top - 63 },
  ], 'rgba(210, 225, 230, 0.24)');
  // 门洞
  fill(ctx, '#020405', gx + 14, top - 34, gw - 28, 58);
  // 门洞里的暖光：门开着，里面是城
  const inside = ctx.createLinearGradient(0, top - 24, 0, top + 26);
  inside.addColorStop(0, 'rgba(255, 170, 74, 0.10)');
  inside.addColorStop(0.45, 'rgba(255, 160, 64, 0.20)');
  inside.addColorStop(1, 'rgba(255, 150, 54, 0.05)');
  ctx.fillStyle = inside;
  ctx.fillRect(gx + 16, top - 32, gw - 32, 54);
  // 半开的铁门
  poly(ctx, [
    { x: gx + 14, y: top - 34 },
    { x: gx + 26, y: top - 30 },
    { x: gx + 26, y: top + 20 },
    { x: gx + 14, y: top + 24 },
  ], '#0a0f12');
  for (let i = 0; i < 5; i += 1) {
    line(ctx, gx + 16 + i * 2, top - 31, gx + 16 + i * 2, top + 22, 'rgba(110, 130, 136, 0.10)', 1);
  }
  // 吊闸半升
  for (let i = 0; i < 8; i += 1) {
    line(ctx, gx + 26 + i * 6, top - 34, gx + 26 + i * 6, top - 17, 'rgba(42, 48, 48, 0.8)', 1);
    fill(ctx, 'rgba(42, 48, 48, 0.8)', gx + 25 + i * 6, top - 18, 2, 2);
  }
  // 门匾
  fill(ctx, '#2b2117', gx + 22, top - 50, 34, 15);
  line(ctx, gx + 23, top - 49, gx + 55, top - 49, 'rgba(180, 160, 124, 0.4)', 1);
  text(ctx, '南门', gx + 39, top - 48, 'rgba(226, 210, 174, 0.86)', FONT_12, 'center');
  // 门灯
  for (const lx of [gx + 6, gx + gw - 6]) {
    const a = 0.55 + Math.sin(t * 2.4 + lx) * 0.1;
    fill(ctx, `rgba(255, 190, 92, ${a})`, lx, top - 22, 2, 2);
    glow(ctx, lx + 1, top - 21, 20, `rgba(255, 174, 72, ALPHA)`, 0.14);
  }
  glow(ctx, gx + gw / 2, top + 10, 52, 'rgba(255, 160, 65, ALPHA)', 0.10);

  // 门洞外溢出的光：只用软光斑，不画硬边梯形
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const spill = ctx.createRadialGradient(gx + gw / 2, top + 50, 3, gx + gw / 2, top + 50, 92);
  spill.addColorStop(0, 'rgba(245, 158, 64, 0.15)');
  spill.addColorStop(0.45, 'rgba(235, 145, 55, 0.07)');
  spill.addColorStop(1, 'rgba(235, 145, 55, 0)');
  ctx.fillStyle = spill;
  ctx.fillRect(gx - 70, top - 10, gw + 140, 120);
  // 门缝里透出的几道暖光
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = `rgba(245, 170, 78, ${0.035 - i * 0.008})`;
    ctx.fillRect(gx + 26 + i * 12, top + 24, 2, 24 + i * 8);
  }
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawBuildings(ctx, t) {
  // 左侧街区
  drawBuildingBlock(ctx, -12, 74, 132, 106, t, 1);
  // 右侧街区
  drawBuildingBlock(ctx, 358, 70, 138, 110, t, 2);
  // 屋顶烟
  for (const [x, y, seed] of [[58, 64, 1], [396, 62, 2], [438, 66, 3]]) {
    for (let i = 0; i < 3; i += 1) {
      const sy = y - i * 9 - ((t * 5 + seed * 13) % 18);
      ctx.fillStyle = `rgba(52, 60, 62, ${0.08 - i * 0.015})`;
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(t + i) * 3, sy, 7 + i * 3, 5 + i * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawBuildingBlock(ctx, x, y, w, h, t, seed) {
  fill(ctx, '#080d12', x, y, w, h);
  // 屋顶
  poly(ctx, [
    { x: x - 6, y: y },
    { x: x + 18, y: y - 18 },
    { x: x + w - 18, y: y - 18 },
    { x: x + w + 6, y: y },
  ], '#0a1117');
  fill(ctx, 'rgba(190, 220, 222, 0.18)', x + 18, y - 18, w - 36, 1);
  fill(ctx, 'rgba(190, 220, 222, 0.10)', x - 5, y - 2, w + 10, 1);
  // 烟囱
  fill(ctx, '#05090c', x + w * 0.24, y - 34, 8, 20);
  fill(ctx, 'rgba(200, 218, 225, 0.18)', x + w * 0.24, y - 34, 8, 1);
  // 窗
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const wx = x + 16 + i * 24;
      const wy = y + 14 + j * 26;
      const warm = 0.20 + rand(i + j * 7 + seed * 10) * 0.38;
      fill(ctx, `rgba(231, 161, 72, ${warm})`, wx, wy, 6, 9);
      fill(ctx, 'rgba(255, 224, 158, 0.18)', wx, wy, 6, 1);
      if (rand(i * 3 + j) > 0.55) {
        // 窗里有人影
        fill(ctx, 'rgba(20, 18, 14, 0.55)', wx + 2, wy + 4, 2, 5);
      }
      // 窗帘
      fill(ctx, 'rgba(90, 42, 29, 0.45)', wx + 5, wy, 1, 9);
    }
  }
  // 檐下冰凌
  for (let i = 0; i < 5; i += 1) {
    const ix = x + 10 + i * 26;
    line(ctx, ix, y - 18, ix, y - 13 - rand(i + seed) * 5, 'rgba(180, 214, 220, 0.28)', 1);
  }
  // 店铺雨棚
  fill(ctx, 'rgba(55, 34, 24, 0.8)', x + 8, y + 72, w - 18, 4);
  fill(ctx, 'rgba(143, 47, 39, 0.35)', x + 10, y + 76, w - 22, 2);
  // 门洞暗部
  fill(ctx, '#030608', x + 20, y + h - 26, 18, 26);
  fill(ctx, 'rgba(235, 170, 80, 0.10)', x + 22, y + h - 24, 14, 20);
  // 雪花积边
  fill(ctx, 'rgba(210, 226, 230, 0.12)', x, y + 2, w, 1);
}

// ---------------------------------------------------------------------------
// 地面、灯、火
// ---------------------------------------------------------------------------

/** @param {CanvasRenderingContext2D} ctx */
function drawGround(ctx, t) {
  const g = ctx.createLinearGradient(0, 162, 0, 270);
  g.addColorStop(0, '#3d4a4f');
  g.addColorStop(0.42, '#2d393e');
  g.addColorStop(1, '#151d21');
  ctx.fillStyle = g;
  ctx.fillRect(-4, 162, 488, 112);

  // 雪泥边缘
  fill(ctx, 'rgba(220, 232, 232, 0.10)', -4, 169, 488, 2);
  // 城墙根部的雪堆
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = `rgba(205, 220, 225, ${0.035 + rand(i) * 0.03})`;
    ctx.beginPath();
    ctx.ellipse(20 + i * 40, 174 + rand(i + 3) * 8, 22 + rand(i) * 14, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 电车轨 / 车辙，向城门收束
  for (const off of [0, 11]) {
    ctx.strokeStyle = 'rgba(180, 197, 199, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-20 + off, 270);
    ctx.quadraticCurveTo(140 + off, 220, 262 + off, 176);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    ctx.strokeStyle = `rgba(195, 210, 211, ${0.045 + rand(i) * 0.04})`;
    ctx.beginPath();
    ctx.moveTo(30 + i * 44, 270);
    ctx.quadraticCurveTo(160 + i * 8, 222, 258, 178);
    ctx.stroke();
  }
  // 脚印
  for (let i = 0; i < 26; i += 1) {
    const x = 24 + rand(i + 9) * 430;
    const y = 180 + rand(i + 51) * 86;
    fill(ctx, 'rgba(220, 232, 232, 0.08)', x, y, 1, 2);
  }

  // 窗户和灯光的湿地反射
  for (const [x, y, w] of [[78, 184, 34], [390, 186, 38], [252, 190, 24]]) {
    const refl = ctx.createLinearGradient(0, y, 0, y + 50);
    refl.addColorStop(0, 'rgba(236, 172, 84, 0.14)');
    refl.addColorStop(1, 'rgba(236, 172, 84, 0)');
    ctx.fillStyle = refl;
    ctx.fillRect(x, y, w, 50);
    for (let i = 0; i < 4; i += 1) {
      fill(ctx, 'rgba(246, 190, 104, 0.09)', x + i * 8, y + rand(i) * 8, 2, 14);
    }
  }

  // 散落的纸
  for (let i = 0; i < 7; i += 1) {
    const x = 40 + rand(i + 60) * 410;
    const y = 190 + rand(i + 70) * 70;
    fill(ctx, 'rgba(216, 205, 181, 0.18)', x, y, 3, 2);
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawStreetlamp(ctx, t) {
  const x = 124;
  const baseY = 210;
  const topY = 126;
  fill(ctx, '#05090c', x - 2, topY, 4, baseY - topY);
  fill(ctx, '#05090c', x - 8, baseY - 2, 16, 4);
  // 灯罩
  poly(ctx, [{ x: x - 9, y: topY }, { x: x + 9, y: topY }, { x: x + 6, y: topY + 6 }, { x: x - 6, y: topY + 6 }], '#10161a');
  fill(ctx, 'rgba(255, 214, 145, 0.85)', x - 5, topY + 6, 10, 2);
  // 光锥
  const cone = ctx.createLinearGradient(0, topY + 8, 0, 268);
  cone.addColorStop(0, 'rgba(255, 207, 125, 0.14)');
  cone.addColorStop(0.5, 'rgba(255, 190, 95, 0.05)');
  cone.addColorStop(1, 'rgba(255, 190, 95, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x - 7, topY + 7);
  ctx.lineTo(x + 7, topY + 7);
  ctx.lineTo(x + 76, 270);
  ctx.lineTo(x - 104, 270);
  ctx.closePath();
  ctx.fill();
  // 灯罩下的暖光核
  glow(ctx, x, topY + 8, 58, 'rgba(255, 198, 110, ALPHA)', 0.22 + Math.sin(t * 4.3) * 0.012);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawFireBarrel(ctx, x, y, t) {
  fill(ctx, '#0b0d0d', x - 8, y - 10, 17, 15);
  fill(ctx, 'rgba(120, 73, 35, 0.5)', x - 8, y - 10, 17, 1);
  for (let i = 0; i < 5; i += 1) {
    const fx = x - 5 + i * 3;
    const fh = 4 + Math.sin(t * 11 + i * 1.7) * 3;
    fill(ctx, `rgba(255, ${120 + i * 12}, 42, ${0.5 + Math.sin(t * 9 + i) * 0.1})`, fx, y - 10 - fh, 2, fh);
  }
  glow(ctx, x + 1, y - 11, 40, 'rgba(255, 151, 63, ALPHA)', 0.14);
  for (let i = 0; i < 4; i += 1) {
    const sy = y - 18 - i * 7 - ((t * 6 + i * 9) % 11);
    ctx.fillStyle = `rgba(55, 59, 58, ${0.07 - i * 0.012})`;
    ctx.beginPath();
    ctx.ellipse(x + i * 2 + Math.sin(t + i) * 4, sy, 5 + i * 2, 4 + i, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSandbags(ctx, x, y, t) {
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 3; i += 1) {
      const bx = x + i * 13 - row * 5;
      const by = y - row * 6;
      ctx.fillStyle = row === 0 ? '#2d2e29' : '#252722';
      ctx.beginPath();
      ctx.ellipse(bx + 6, by, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      fill(ctx, 'rgba(196, 207, 199, 0.08)', bx + 1, by - 3, 9, 1);
    }
  }
  // 沙袋上的雪
  fill(ctx, 'rgba(215, 228, 230, 0.10)', x, y - 9, 32, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSentry(ctx, x, y, t) {
  const sway = Math.sin(t * 0.8) * 0.5;
  fill(ctx, '#0d1419', x, y - 24, 6, 22);
  fill(ctx, '#080d11', x - 3, y - 30, 12, 5);
  fill(ctx, '#080d11', x - 4, y - 28, 4, 3);
  line(ctx, x + 4, y - 26, x + 4, y - 6, 'rgba(15, 22, 27, 0.9)', 2);
  line(ctx, x + 5, y - 20, x + 12, y - 26, 'rgba(16, 24, 28, 0.9)', 2);
  // 步枪
  line(ctx, x + 14, y - 34, x + 11, y - 2, 'rgba(44, 36, 25, 0.9)', 2);
  line(ctx, x + 12, y - 24, x + 17, y - 22, 'rgba(44, 36, 25, 0.8)', 2);
  // 刺刀冷光
  line(ctx, x + 14, y - 34, x + 15, y - 42, 'rgba(190, 210, 212, 0.35)', 1);
  // 冷色轮廓
  line(ctx, x - 1 + sway, y - 24, x - 1 + sway, y - 4, 'rgba(170, 200, 210, 0.12)', 1);
}

// ---------------------------------------------------------------------------
// 人群
// ---------------------------------------------------------------------------

/** @param {CanvasRenderingContext2D} ctx */
function drawQueue(ctx, t) {
  // 手推车
  drawHandcart(ctx, 58, 226, t);
  // 领配给的人
  const people = [
    [88, 234, 19, 0, true],
    [104, 232, 18, 1, false],
    [120, 236, 21, 2, true],
    [138, 232, 18, 3, false],
    [176, 234, 20, 4, true],
    [195, 238, 18, 5, false],
    [214, 233, 19, 6, false],
    [230, 238, 17, 7, true],
  ];
  for (const [x, y, h, seed, bundle] of people) {
    drawCitizen(ctx, x, y, h, seed, t, {
      bundle,
      paper: seed % 3 === 2,
      turn: clamp((t - 3.5 - seed * 0.06) / 1.8, 0, 1),
      rim: 'rgba(230, 170, 90, 0.20)',
    });
  }
  // 右侧等消息的人
  for (let i = 0; i < 5; i += 1) {
    drawCitizen(ctx, 356 + i * 12, 230 + (i % 2) * 7, 18 + (i % 2), 20 + i, t, {
      turn: clamp((t - 3.2 - i * 0.1) / 1.8, 0, 1),
      shock: i === 0 ? clamp((t - 3.9) / 1.6, 0, 1) : 0,
      rim: 'rgba(235, 175, 92, 0.18)',
      paper: i === 1,
    });
  }
  // 新闻童
  drawNewsboy(ctx, 52, 220, t);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawCitizen(ctx, x, y, h, seed, t, opts = {}) {
  const turn = opts.turn ?? 0;
  const sway = Math.sin(t * 0.6 + seed) * 0.6;
  const coat = seed % 3 === 0 ? '#10171d' : seed % 3 === 1 ? '#151b20' : '#0d1318';
  const headX = x + sway + turn * 1.2;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 2, 7, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // 大衣
  fill(ctx, coat, x, y - h, 8 + (seed % 2), h - 2);
  // 下摆
  poly(ctx, [
    { x: x - 1, y: y - 2 },
    { x: x + 9, y: y - 2 },
    { x: x + 7, y: y + 2 },
    { x: x, y: y + 2 },
  ], coat);
  // 腿
  line(ctx, x + 3, y - 3, x + 1, y + 1, 'rgba(11, 16, 20, 0.95)', 2);
  line(ctx, x + 7, y - 3, x + 8, y + 1, 'rgba(11, 16, 20, 0.95)', 2);
  // 肩线：让人看起来是缩着脖子，不是在雪里插了根木桩
  poly(ctx, [
    { x: x - 1, y: y - h + 4 },
    { x: x + 3, y: y - h + 1 },
    { x: x + 9, y: y - h + 3 },
    { x: x + 11, y: y - h + 7 },
    { x: x - 2, y: y - h + 8 },
  ], coat);
  // 头
  fill(ctx, '#10161b', headX, y - h - 6, 7, 7);
  // 侧脸的一点暖色：不是正脸，只是被灯照到的一侧
  if (turn > 0.25) fill(ctx, 'rgba(166, 122, 88, 0.55)', headX + 6, y - h - 3, 2, 3);
  // 帽子 / 围巾
  if (seed % 3 === 0) {
    fill(ctx, '#080d11', headX - 2, y - h - 8, 12, 3);
    fill(ctx, '#080d11', headX + 1, y - h - 11, 6, 4);
  } else {
    fill(ctx, seed % 3 === 1 ? '#38221b' : '#1b252a', headX - 1, y - h - 7, 10, 3);
    fill(ctx, seed % 3 === 1 ? 'rgba(105, 52, 38, 0.85)' : 'rgba(50, 67, 72, 0.85)', headX + 1, y - h - 1, 6, 3);
  }
  // 手臂
  line(ctx, x + 1, y - h + 7, x - 2, y - 5, 'rgba(12, 18, 22, 0.95)', 2);
  line(ctx, x + 9, y - h + 7, x + 12, y - 6, 'rgba(12, 18, 22, 0.95)', 2);
  // 包袱 / 配给袋
  if (opts.bundle) {
    fill(ctx, '#3b3025', x + 8, y - h + 8, 9, 8);
    fill(ctx, 'rgba(190, 175, 145, 0.18)', x + 9, y - h + 8, 7, 1);
  }
  // 报纸：在夜色里压低明度，别像悬浮的 UI 卡
  if (opts.paper) {
    fill(ctx, 'rgba(190, 180, 155, 0.9)', x + 6, y - h + 3, 9, 11);
    fill(ctx, 'rgba(143,47,39,0.55)', x + 7, y - h + 5, 7, 1);
    fill(ctx, 'rgba(70,58,41,0.45)', x + 8, y - h + 8, 5, 1);
  }
  // 看到败兵后的反应：手抬到嘴边
  if (opts.shock > 0) {
    const s = opts.shock;
    line(ctx, x + 9, y - h + 8, x + 11, y - h + 1 - s * 2, 'rgba(12, 18, 22, 0.95)', 2);
    fill(ctx, 'rgba(164, 120, 88, 0.8)', x + 10, y - h - 2 - s * 2, 3, 3);
    fill(ctx, 'rgba(180, 170, 150, 0.55)', x + 8, y - h + 2, 5, 2);
  }
  // 冷色/暖色轮廓
  line(ctx, x - 1 + sway, y - h + 1, x - 1 + sway, y - 4, opts.rim ?? 'rgba(165, 195, 205, 0.12)', 1);
  line(ctx, headX + 7, y - h - 2, headX + 7, y - h + 4, 'rgba(170, 200, 210, 0.10)', 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawNewsboy(ctx, x, y, t) {
  fill(ctx, '#0f171c', x, y - 18, 6, 18);
  fill(ctx, '#080d11', x - 2, y - 23, 11, 5);
  fill(ctx, '#0f171c', x + 6, y - 14, 3, 8);
  fill(ctx, '#0f171c', x - 2, y - 8, 3, 8);
  // 报摊/怀里的报
  fill(ctx, PAPER, x + 7, y - 17, 17, 11);
  fill(ctx, 'rgba(143,47,39,0.75)', x + 8, y - 15, 15, 1);
  fill(ctx, 'rgba(70,58,41,0.55)', x + 9, y - 12, 10, 1);
  fill(ctx, 'rgba(70,58,41,0.55)', x + 9, y - 9, 8, 1);
  // 帽子
  fill(ctx, '#080d11', x - 1, y - 26, 9, 3);
  fill(ctx, '#080d11', x + 1, y - 29, 5, 3);
  // 冷光
  line(ctx, x - 1, y - 18, x - 1, y - 4, 'rgba(170, 200, 210, 0.12)', 1);
  // 哈气
  const puff = 0.45 + Math.sin(t * 2.3 + x) * 0.15;
  ctx.fillStyle = `rgba(225, 233, 230, ${0.05 * puff})`;
  ctx.beginPath();
  ctx.ellipse(x + 12, y - 24, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawHandcart(ctx, x, y, t) {
  fill(ctx, '#1b1712', x, y - 10, 30, 10);
  fill(ctx, '#2a2118', x + 2, y - 12, 26, 3);
  // 轮子
  for (const wx of [x + 7, x + 24]) {
    ctx.fillStyle = '#080a0b';
    ctx.beginPath();
    ctx.arc(wx, y + 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 180, 180, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(wx, y + 8, 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 车上的口袋
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = '#3b3025';
    ctx.beginPath();
    ctx.ellipse(x + 6 + i * 8, y - 14, 5, 4, 0.1, 0, Math.PI * 2);
    ctx.fill();
    fill(ctx, 'rgba(210, 225, 225, 0.12)', x + 3 + i * 8, y - 18, 6, 1);
  }
  // 车把
  line(ctx, x + 27, y - 7, x + 38, y - 15, 'rgba(40, 32, 23, 0.9)', 1);
}

// ---------------------------------------------------------------------------
// 败兵
// ---------------------------------------------------------------------------

/** @param {CanvasRenderingContext2D} ctx */
function drawReturningColumn(ctx, t) {
  const p = clamp((t - 1.4) / 7.8, 0, 1);
  const march = ease(p);
  const notice = clamp((t - 4.4) / 2.0, 0, 1);

  // 远处的第一批：从门洞里出来，小、慢
  for (let i = 0; i < 4; i += 1) {
    const sx = 258 + i * 9 - march * (16 + i * 5);
    const sy = 182 + i * 2 + march * (18 + i * 3);
    drawSoldier(ctx, sx, sy, 16 + (i % 2), t + i, {
      slump: 0.4,
      bandage: i === 0,
    });
  }

  // 旗手：旗子破了，但还举着
  const fx = 280 - march * 112;
  const fy = 186 + march * 30;
  drawSoldier(ctx, fx, fy, 27, t, { flag: true, slump: 0.25, torn: true });

  // 互相搀扶的两个人
  const wx = 300 - march * 108;
  const wy = 190 + march * 34;
  drawSoldier(ctx, wx, wy, 25, t + 1, { bandage: true, slump: 0.5, armOut: true });
  drawSoldier(ctx, wx + 11, wy + 2, 22, t + 2, { bandage: true, slump: 0.55, lean: true });

  // 后面还跟着人，脚步拖在雪里
  for (let i = 0; i < 6; i += 1) {
    const sx = 308 + (i % 3) * 10 - march * (86 + i * 8);
    const sy = 188 + Math.floor(i / 3) * 7 + march * (30 + i * 2);
    drawSoldier(ctx, sx, sy, 20 + (i % 3) * 2, t + i * 0.8, {
      bandage: i % 2 === 0,
      crutch: i === 3,
      slump: i % 2 === 0 ? 0.45 : 0.2,
      lean: i === 5,
    });
  }

  // 近处的一对：一个拖着一个。让“败”变成看得见的重量。
  const pairX = 238 - march * 32;
  const pairY = 240;
  drawSoldier(ctx, pairX, pairY, 40, t + 3, { bandage: true, slump: 0.55, armOut: true, sling: true, coat: '#151b20' });
  drawSoldier(ctx, pairX + 17, pairY + 4, 35, t + 4, { bandage: true, slump: 0.62, lean: true, crutch: true, coat: '#11171c' });
  drawBreath(ctx, pairX + 8, pairY - 28, t + 2, 0.55);

  // 人群开始回头。一个戴帽子的人把报纸放低了。
  if (notice > 0) {
    for (let i = 0; i < 3; i += 1) {
      const cx = 344 + i * 24;
      const cy = 224 + (i % 2) * 5;
      fill(ctx, `rgba(20, 24, 26, ${0.45 * notice})`, cx + 7, cy - 18, 2, 2);
    }
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSoldier(ctx, x, y, h, t, opts = {}) {
  const slump = opts.slump ?? 0.25;
  const sway = Math.sin(t * 2.2 + x) * 0.9;
  const body = opts.coat ?? '#111920';
  const step = Math.sin(t * 3.1 + x) * 2;
  const leanX = (opts.lean ? 2 : 0) + slump * 2;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 2, 7, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-slump * 0.04);

  // 大衣/身体
  fill(ctx, body, -2 + leanX, -h + 5, 8, h - 8);
  fill(ctx, 'rgba(32, 42, 47, 0.7)', -1 + leanX, -h + 7, 5, h - 12);
  // 肩
  fill(ctx, '#0a1116', -3 + leanX, -h + 5, 10, 4);
  // 头/钢盔
  ctx.fillStyle = '#0a1116';
  ctx.beginPath();
  ctx.arc(1.5 + leanX, -h + 1, 4.2, Math.PI, 0);
  ctx.fill();
  fill(ctx, '#0a1116', -3 + leanX, -h + 1, 9, 2);
  // 脸部的冷光轮廓
  line(ctx, 3 + leanX, -h + 2, 3 + leanX, -h + 4, 'rgba(180, 205, 210, 0.16)', 1);
  // 腿
  line(ctx, 0, -4, -1 + step, 2, 'rgba(12, 18, 22, 0.95)', 2);
  line(ctx, 3, -4, 5 - step, 2, 'rgba(12, 18, 22, 0.95)', 2);
  // 手臂
  line(ctx, -2 + leanX, -h + 8, -5, -h + 18, 'rgba(12, 18, 22, 0.95)', 2);
  line(ctx, 6 + leanX, -h + 8, 9, -h + 18, 'rgba(12, 18, 22, 0.95)', 2);
  if (opts.armOut) {
    line(ctx, 6, -h + 9, 14, -h + 14, 'rgba(18, 26, 30, 0.95)', 2);
  }
  if (opts.sling) {
    fill(ctx, 'rgba(218, 212, 194, 0.8)', -1, -h + 9, 8, 2);
    line(ctx, 7, -h + 10, 2, -h + 17, 'rgba(218, 212, 194, 0.6)', 1);
  }
  // 冷光边 + 城门方向的一点暖边
  line(ctx, -2 + leanX, -h + 5, -2 + leanX, -4, 'rgba(150, 185, 200, 0.20)', 1);
  line(ctx, 6 + leanX, -h + 6, 7 + leanX, -4, 'rgba(240, 180, 100, 0.24)', 1);
  line(ctx, -3 + leanX, -h + 2, 5 + leanX, -h + 2, 'rgba(240, 180, 100, 0.14)', 1);
  // 肩上的雪
  fill(ctx, 'rgba(220, 232, 232, 0.16)', -3 + leanX, -h + 4, 9, 1);
  // 绷带
  if (opts.bandage) {
    fill(ctx, 'rgba(221, 214, 196, 0.78)', -1 + leanX, -h + 1, 5, 2);
    fill(ctx, 'rgba(221, 214, 196, 0.45)', 4, -h + 6, 3, 2);
    fill(ctx, 'rgba(143, 47, 39, 0.25)', -1, -h + 4, 2, 1);
  }
  // 拐杖
  if (opts.crutch) {
    line(ctx, -5, -h + 7, -9, 2, 'rgba(82, 62, 42, 0.95)', 1);
    line(ctx, -9, 2, -6, 3, 'rgba(82, 62, 42, 0.85)', 1);
  }
  ctx.restore();

  // 破旗
  if (opts.flag) {
    line(ctx, x + 5, y, x + 5, y - h - 25, 'rgba(72, 56, 38, 0.98)', 2);
    const wave = Math.sin(t * 2.1) * 2;
    poly(ctx, [
      { x: x + 6, y: y - h - 24 },
      { x: x + 30 + wave, y: y - h - 20 },
      { x: x + 25 + wave, y: y - h - 10 },
      { x: x + 18, y: y - h - 12 },
      { x: x + 13, y: y - h - 7 },
      { x: x + 6, y: y - h - 10 },
    ], 'rgba(45, 66, 81, 0.96)');
    fill(ctx, 'rgba(196, 214, 220, 0.35)', x + 7, y - h - 22, 18, 1);
    fill(ctx, 'rgba(143, 47, 39, 0.65)', x + 7, y - h - 18, 11, 2);
    // 破口
    poly(ctx, [
      { x: x + 24 + wave, y: y - h - 20 },
      { x: x + 21 + wave, y: y - h - 11 },
      { x: x + 28 + wave, y: y - h - 14 },
    ], '#1a2a33');
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function drawStretcher(ctx, x, y, t) {
  // 两个担架兵
  drawSoldier(ctx, x - 10, y + 2, 22, t + 1, { slump: 0.5, bandage: true });
  drawSoldier(ctx, x + 42, y + 2, 21, t + 2, { slump: 0.38 });
  // 担架杆
  line(ctx, x - 10, y - 13, x + 44, y - 13, 'rgba(72, 56, 38, 0.98)', 2);
  line(ctx, x - 8, y - 12, x - 4, y - 5, 'rgba(72, 56, 38, 0.95)', 2);
  line(ctx, x + 40, y - 12, x + 36, y - 5, 'rgba(72, 56, 38, 0.95)', 2);
  // 白布和下面的人形
  fill(ctx, '#d3cdbc', x - 8, y - 18, 52, 8);
  fill(ctx, 'rgba(35, 40, 41, 0.55)', x - 1, y - 21, 34, 5);
  fill(ctx, 'rgba(224, 218, 202, 0.65)', x + 1, y - 23, 14, 3);
  fill(ctx, 'rgba(224, 218, 202, 0.5)', x + 24, y - 22, 12, 2);
  // 白布上的红十字
  fill(ctx, 'rgba(143, 47, 39, 0.9)', x + 17, y - 17, 8, 1);
  fill(ctx, 'rgba(143, 47, 39, 0.9)', x + 20, y - 20, 2, 7);
  // 布边的雪/褶
  fill(ctx, 'rgba(245, 247, 240, 0.18)', x - 7, y - 18, 48, 1);
  line(ctx, x + 2, y - 18, x + 2, y - 10, 'rgba(90, 83, 69, 0.2)', 1);
  // 担架兵的手
  fill(ctx, 'rgba(160, 118, 86, 0.7)', x - 8, y - 14, 3, 2);
  fill(ctx, 'rgba(160, 118, 86, 0.7)', x + 40, y - 14, 3, 2);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawAmbulance(ctx, x, y, t, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(34, 16, 44, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // 车厢
  fill(ctx, '#151d21', 0, -16, 54, 25);
  fill(ctx, '#0a1014', 0, -19, 56, 4);
  fill(ctx, 'rgba(200, 218, 225, 0.15)', 0, -19, 56, 1);
  // 红十字
  fill(ctx, '#d9d2c1', 8, -13, 18, 18);
  fill(ctx, RED, 14, -10, 6, 12);
  fill(ctx, RED, 11, -7, 12, 6);
  // 篷布里的伤员
  for (let i = 0; i < 4; i += 1) {
    fill(ctx, '#0a0e11', 30 + i * 5, -12, 5, 3);
  }
  // 驾驶室
  fill(ctx, '#0b1115', 54, -18, 22, 27);
  fill(ctx, '#141d23', 56, -14, 14, 9);
  fill(ctx, '#0a0e11', 56, -14, 14, 2);
  // 车轮
  for (const wx of [13, 45, 64]) {
    ctx.fillStyle = '#060809';
    ctx.beginPath();
    ctx.arc(wx, 11, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 170, 175, 0.18)';
    ctx.beginPath();
    ctx.arc(wx, 11, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 车灯
  const light = 0.55 + Math.sin(t * 4) * 0.06;
  fill(ctx, `rgba(248, 198, 104, ${light})`, 75, -9, 2, 2);
  glow(ctx, 78, -8, 26, 'rgba(248, 198, 104, ALPHA)', 0.13 * light);
  // 车顶的雪
  fill(ctx, 'rgba(212, 228, 230, 0.15)', 1, -19, 52, 1);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 前景
// ---------------------------------------------------------------------------

/** @param {CanvasRenderingContext2D} ctx */
function drawForegroundReader(ctx, t) {
  const x = 2;
  const y = 248;
  const h = 82;
  const lower = ease(clamp((t - 4.8) / 2.0, 0, 1));

  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath();
  ctx.ellipse(24, y + 2, 48, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 大衣/肩膀，背对镜头
  poly(ctx, [
    { x: x + 2, y: y - h + 24 },
    { x: x + 18, y: y - h + 15 },
    { x: x + 40, y: y - h + 22 },
    { x: x + 50, y: y - 2 },
    { x: x - 8, y: y - 2 },
    { x: x - 4, y: y - h + 42 },
  ], '#080c10');
  fill(ctx, '#11171c', x + 8, y - h + 27, 34, h - 29);
  // 大衣下摆的褶
  line(ctx, x + 2, y - h + 60, x + 1, y - 4, 'rgba(0,0,0,0.45)', 1);
  line(ctx, x + 14, y - h + 54, x + 16, y - 3, 'rgba(0,0,0,0.28)', 1);
  line(ctx, x + 34, y - h + 45, x + 39, y - 3, 'rgba(0,0,0,0.32)', 1);
  // 衣领
  poly(ctx, [
    { x: x + 10, y: y - h + 20 },
    { x: x + 22, y: y - h + 27 },
    { x: x + 30, y: y - h + 20 },
    { x: x + 37, y: y - h + 31 },
    { x: x + 20, y: y - h + 35 },
  ], '#1a2228');
  // 后脑/礼帽
  fill(ctx, '#090d11', x + 15, y - h + 3, 22, 17);
  fill(ctx, '#060a0d', x + 8, y - h + 17, 34, 4);
  fill(ctx, '#060a0d', x + 13, y - h - 2, 26, 6);
  fill(ctx, '#0d1216', x + 17, y - h + 4, 18, 3);
  // 耳朵的暖光
  fill(ctx, 'rgba(176, 134, 96, 0.55)', x + 13, y - h + 10, 3, 5);
  // 右肩暖光：城门和路灯都在这边
  line(ctx, x + 40, y - h + 23, x + 45, y - 7, 'rgba(246, 190, 106, 0.30)', 2);
  line(ctx, x + 18, y - h + 16, x + 38, y - h + 22, 'rgba(190, 210, 214, 0.12)', 1);
  line(ctx, x + 8, y - h + 28, x + 5, y - 8, 'rgba(150, 185, 198, 0.06)', 1);

  // 举着的报纸，头版朝外。市民还在读“援军”
  const py = y - h + 27 + lower * 11;
  ctx.save();
  ctx.translate(x + 42, py);
  ctx.rotate(-0.10 + lower * 0.24);
  fill(ctx, 'rgba(0,0,0,0.42)', 2, 3, 52, 32);
  fill(ctx, PAPER, 0, 0, 52, 32);
  fill(ctx, RED, 3, 4, 46, 1);
  text(ctx, '援军', 5, 8, INK, FONT_12, 'left');
  text(ctx, '在路上', 5, 21, INK, FONT_12, 'left');
  fill(ctx, 'rgba(70,58,41,0.42)', 5, 27, 30, 1);
  // 纸的折痕
  line(ctx, 26, 1, 26, 31, 'rgba(90, 74, 54, 0.18)', 1);
  ctx.restore();
  // 手：从袖口里露出来一点
  fill(ctx, 'rgba(158, 116, 86, 0.75)', x + 38, py + 30, 5, 5);
  fill(ctx, '#0a0e12', x + 35, py + 31, 6, 4);

  // 呼吸
  drawBreath(ctx, x + 26, y - h + 15, t, 0.8);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSeatedWounded(ctx, x, y, t) {
  const breathe = Math.sin(t * 1.4) * 0.6;
  // 木箱
  fill(ctx, '#221912', x - 12, y - 18, 38, 18);
  fill(ctx, '#35271a', x - 12, y - 18, 38, 2);
  line(ctx, x - 10, y - 16, x - 10, y - 1, 'rgba(92, 67, 42, 0.35)', 1);
  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 3, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // 身体：坐着，微微前倾
  poly(ctx, [
    { x: x - 4, y: y - 22 },
    { x: x + 10, y: y - 28 },
    { x: x + 20, y: y - 18 },
    { x: x + 18, y: y - 2 },
    { x: x - 2, y: y - 2 },
  ], '#0b1116');
  // 腿
  line(ctx, x + 2, y - 4, x + 11, y + 1, 'rgba(10, 15, 19, 0.95)', 4);
  line(ctx, x + 10, y + 1, x + 16, y + 1, 'rgba(10, 15, 19, 0.95)', 3);
  // 头
  fill(ctx, '#0b1116', x + 2, y - 40 + breathe, 13, 12);
  // 绷带
  fill(ctx, 'rgba(226, 219, 201, 0.9)', x + 1, y - 39 + breathe, 11, 3);
  fill(ctx, 'rgba(226, 219, 201, 0.55)', x + 11, y - 35 + breathe, 4, 3);
  fill(ctx, 'rgba(143, 47, 39, 0.25)', x + 3, y - 37 + breathe, 3, 1);
  // 手臂垂着
  line(ctx, x - 2, y - 24, x - 8, y - 8, 'rgba(11, 16, 20, 0.95)', 3);
  // 靠在箱子上的步枪
  line(ctx, x + 20, y - 30, x + 38, y + 2, 'rgba(49, 38, 25, 0.95)', 2);
  line(ctx, x + 22, y - 27, x + 30, y - 28, 'rgba(49, 38, 25, 0.9)', 2);
  // 冷光边 + 城门的暖边
  line(ctx, x + 1, y - 37, x + 1, y - 6, 'rgba(160, 190, 200, 0.15)', 1);
  line(ctx, x + 14, y - 38, x + 14, y - 26, 'rgba(160, 190, 200, 0.10)', 1);
  line(ctx, x - 3, y - 23, x + 1, y - 5, 'rgba(238, 178, 96, 0.22)', 1);
  // 肩上的雪
  fill(ctx, 'rgba(224, 234, 234, 0.18)', x - 2, y - 27, 10, 1);
  drawBreath(ctx, x - 1, y - 33, t + 0.9, 0.45);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawBlowingPaper(ctx, t) {
  if (t < 3.6) return;
  const p = clamp((t - 3.6) / 3.4, 0, 1);
  const x = 116 + p * 258;
  const y = 230 - Math.sin(p * Math.PI) * 25 + p * 22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.24 + p * 0.72);
  fill(ctx, 'rgba(0,0,0,0.22)', 2, 2, 29, 18);
  fill(ctx, PAPER, 0, 0, 29, 18);
  fill(ctx, RED, 3, 3, 23, 1);
  text(ctx, '援军', 4, 6, INK, FONT_8, 'left');
  text(ctx, '在路上', 4, 12, INK, FONT_8, 'left');
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawBreath(ctx, x, y, t, alpha) {
  const p = (t * 0.55) % 1;
  ctx.fillStyle = `rgba(225, 234, 232, ${0.07 * alpha * (1 - p)})`;
  ctx.beginPath();
  ctx.ellipse(x + p * 9, y - p * 5, 3 + p * 5, 2 + p * 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawSnow(ctx, t) {
  // 远景雪
  for (let i = 0; i < 95; i += 1) {
    const speed = 4 + rand(i + 200) * 7;
    const x = (rand(i + 300) * 480 + Math.sin(t * 0.6 + i) * 6 + t * 4) % 480;
    const y = (rand(i + 400) * 270 + t * speed) % 270;
    fill(ctx, `rgba(228, 238, 235, ${0.10 + rand(i + 500) * 0.22})`, x, y, 1, 1);
  }
  // 近景大雪花
  for (let i = 0; i < 24; i += 1) {
    const speed = 9 + rand(i + 700) * 10;
    const x = (rand(i + 800) * 480 + Math.sin(t * 0.8 + i * 2) * 10 + t * 6) % 480;
    const y = (rand(i + 900) * 270 + t * speed) % 270;
    const nearLamp = Math.hypot(x - 124, y - 150) < 90;
    fill(ctx, nearLamp ? 'rgba(255, 226, 172, 0.30)' : 'rgba(228, 238, 235, 0.24)', x, y, 2, 2);
  }
}
