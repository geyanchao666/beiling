// @ts-check

/**
 * 第 2 天的配给簿：翻开在桌上的账本。
 * 左页是账面（报表口径 20/25/15），右页是铅笔写下的实存（9/13/11）。
 * 它只负责让玩家看清数字；配给决定由 RationBoard 的 token 板承接。
 */

const FONT_16 = '16px "Fusion Pixel 8px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d6c8a7';
const PAPER_LIGHT = '#e2d7b8';
const PAPER_DARK = '#b9ad8d';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const PRINT = '#6b5b45';
const GRAPHITE = '#3a3730';
const RED = '#8f2f27';

/** 上报数（报表口径）。真实库存来自 GameState，两者刻意不一致。 */
const REPORT = { food: 20, coal: 25, ammo: 15 };

const BOOK = { x: 72, y: 46, w: 336, h: 186 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_12, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

export class RationLedger {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.day = 1;
    this.foodDays = 10;
    this.coalDays = 14;
    this.ammoDays = 12;
  }

  /**
   * @param {{ day: number, foodDays: number, coalDays: number, ammoDays: number }} opts
   */
  open({ day, foodDays, coalDays, ammoDays }) {
    this.day = day;
    this.foodDays = foodDays;
    this.coalDays = coalDays;
    this.ammoDays = ammoDays;
    this.visible = true;
    this.t = 0;
  }

  close() {
    this.visible = false;
  }

  /** 开页动画结束后才接点击，避免连点跳过。 */
  ready() {
    return this.visible && this.t >= 0.35;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  snapshot() {
    return {
      visible: this.visible,
      day: this.day,
      foodDays: this.foodDays,
      coalDays: this.coalDays,
      ammoDays: this.ammoDays,
      report: { ...REPORT },
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = ease(this.t / 0.35);

    // 压暗办公室，但留出窗和灯的位置
    fill(ctx, `rgba(2, 4, 7, ${0.58 * p})`, 0, 0, 480, 270);
    const lamp = ctx.createRadialGradient(150, 30, 8, 150, 30, 250);
    lamp.addColorStop(0, `rgba(255, 200, 116, ${0.10 * p})`);
    lamp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, 480, 270);

    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate(BOOK.x + BOOK.w / 2, BOOK.y + BOOK.h / 2 + (1 - p) * 6);
    const scale = 0.97 + 0.03 * p;
    ctx.scale(scale, scale);
    ctx.translate(-(BOOK.x + BOOK.w / 2), -(BOOK.y + BOOK.h / 2));

    this.drawBook(ctx);
    ctx.restore();

    const pulse = 0.5 + Math.sin(this.t * 3) * 0.22;
    text(ctx, '点击定今天的配给', 240, 244, `rgba(232, 223, 200, ${pulse * p})`, FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawBook(ctx) {
    const { x, y, w, h } = BOOK;
    const mid = x + 168;

    // 桌影与书壳
    fill(ctx, 'rgba(0, 0, 0, 0.50)', x + 8, y + 10, w, h);
    fill(ctx, 'rgba(0, 0, 0, 0.28)', x + 16, y + 17, w, h);
    fill(ctx, '#2b1a10', x - 5, y - 5, w + 10, h + 10);
    fill(ctx, '#4a2e1c', x - 5, y - 5, w + 10, 1);
    fill(ctx, '#1b0f08', x - 5, y + h + 4, w + 10, 1);

    // 纸叠侧边
    for (let i = 3; i >= 1; i -= 1) {
      fill(ctx, i === 3 ? '#9f9478' : i === 2 ? '#b3a888' : '#c6ba98', x + 1, y + 2 + i * 1.4, w - 2, h - 1);
    }

    // 左右页
    fill(ctx, PAPER, x, y, 165, h);
    fill(ctx, PAPER_LIGHT, x + 171, y, w - 171, h);
    line(ctx, x, y + 0.5, x + w, y + 0.5, 'rgba(70, 55, 36, 0.45)', 1);
    line(ctx, x, y + h - 0.5, x + w, y + h - 0.5, 'rgba(70, 55, 36, 0.38)', 1);

    // 书脊：中间压暗，左右页根部的弧光
    const spine = ctx.createLinearGradient(x + 150, 0, x + 188, 0);
    spine.addColorStop(0, 'rgba(60, 45, 28, 0)');
    spine.addColorStop(0.5, 'rgba(45, 33, 20, 0.42)');
    spine.addColorStop(1, 'rgba(60, 45, 28, 0)');
    ctx.fillStyle = spine;
    ctx.fillRect(x + 150, y, 38, h);
    line(ctx, mid, y + 2, mid, y + h - 2, 'rgba(40, 28, 16, 0.35)', 1);

    // 纸纹
    for (let i = 0; i < 26; i += 1) {
      fill(ctx, 'rgba(105, 88, 61, 0.045)', x + 6 + rand(i) * 152, y + 6 + rand(i + 30) * (h - 12), 1 + rand(i + 60) * 9, 1);
    }
    for (let i = 0; i < 22; i += 1) {
      fill(ctx, 'rgba(105, 88, 61, 0.04)', x + 178 + rand(i + 90) * 150, y + 6 + rand(i + 130) * (h - 12), 1 + rand(i + 160) * 8, 1);
    }

    // 右下角卷页
    ctx.fillStyle = PAPER_DARK;
    ctx.beginPath();
    ctx.moveTo(x + w - 13, y + h);
    ctx.lineTo(x + w, y + h - 13);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    line(ctx, x + w - 13, y + h - 0.5, x + w - 0.5, y + h - 13, 'rgba(70, 55, 36, 0.35)', 1);

    this.drawLeftPage(ctx, x, y, h);
    this.drawRightPage(ctx, x, y, h);
    this.drawPencil(ctx, x + 282, y + 164);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawLeftPage(ctx, x, y, h) {
    // 红色页边线
    line(ctx, x + 18.5, y + 9, x + 18.5, y + h - 9, 'rgba(143, 47, 39, 0.42)', 1);

    text(ctx, '配给簿', x + 26, y + 12, INK, FONT_12, 'left');
    text(ctx, `第 ${this.day} 天 · 05:45`, x + 26, y + 29, INK_SOFT, FONT_8, 'left');
    line(ctx, x + 24, y + 43, x + 154, y + 43, 'rgba(143, 47, 39, 0.55)', 1);

    text(ctx, '账面', x + 94, y + 49, INK_SOFT, FONT_8, 'left');
    text(ctx, '实存', x + 124, y + 49, INK_SOFT, FONT_8, 'left');
    line(ctx, x + 24, y + 61, x + 154, y + 61, 'rgba(80, 68, 48, 0.25)', 1);

    const rows = [
      { label: '粮', report: REPORT.food, real: this.foodDays, ry: y + 66 },
      { label: '煤', report: REPORT.coal, real: this.coalDays, ry: y + 94 },
      { label: '弹', report: REPORT.ammo, real: this.ammoDays, ry: y + 122 },
    ];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      text(ctx, row.label, x + 26, row.ry + 2, INK, FONT_12, 'left');
      text(ctx, String(row.report), x + 94, row.ry + 3, PRINT, FONT_12, 'left');
      text(ctx, String(row.real), x + 124, row.ry - 3, GRAPHITE, FONT_16, 'left');
      line(ctx, x + 24, row.ry + 27, x + 154, row.ry + 27, 'rgba(80, 68, 48, 0.22)', 1);
    }

    // 粮的实存被铅笔圈住：这本书真正想让人看见的数字。
    ctx.save();
    ctx.strokeStyle = 'rgba(58, 55, 48, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x + 134, y + 75, 17, 10, -0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(58, 55, 48, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x + 135, y + 74, 19, 9, 0.04, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawRightPage(ctx, x, y) {
    text(ctx, '备注', x + 194, y + 12, INK, FONT_12, 'left');
    line(ctx, x + 192, y + 28, x + 330, y + 28, 'rgba(80, 68, 48, 0.30)', 1);

    const notes = [
      { label: '南门', value: '两个连' },
      { label: '难民', value: '仍在进城' },
      { label: '明晨', value: '各减一天' },
    ];
    for (let i = 0; i < notes.length; i += 1) {
      const ny = y + 40 + i * 22;
      text(ctx, notes[i].label, x + 194, ny, INK_SOFT, FONT_12, 'left');
      text(ctx, notes[i].value, x + 234, ny, INK, FONT_12, 'left');
    }

    // 铅笔账：明早还剩多少
    const nextFood = Math.max(0, this.foodDays - 1);
    text(ctx, `粮 ${this.foodDays} - 1 = ${nextFood}`, x + 194, y + 112, GRAPHITE, FONT_12, 'left');
    line(ctx, x + 194, y + 126, x + 194 + 88, y + 126, 'rgba(58, 55, 48, 0.35)', 1);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawPencil(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.30);

    fill(ctx, 'rgba(40, 27, 19, 0.28)', -38, 4, 86, 4);

    fill(ctx, '#c9a24a', -42, -2, 74, 5);
    fill(ctx, '#e6c877', -42, -2, 74, 1);
    fill(ctx, '#8a6a2e', -42, 3, 74, 1);
    fill(ctx, '#8f8f86', 32, -2, 8, 5);
    fill(ctx, '#a8a8a0', 32, -2, 8, 1);
    fill(ctx, '#b3564a', 40, -2, 7, 5);
    fill(ctx, '#d98476', 40, -2, 7, 1);

    ctx.fillStyle = '#d8c6a4';
    ctx.beginPath();
    ctx.moveTo(-42, -2);
    ctx.lineTo(-52, 0.5);
    ctx.lineTo(-42, 3);
    ctx.closePath();
    ctx.fill();
    fill(ctx, '#26211c', -52, -0.4, 4, 2);

    ctx.restore();
  }
}
