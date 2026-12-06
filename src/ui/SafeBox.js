// @ts-check

/**
 * 办公室角落的铁保险箱。黄铜转盘、厚门、里面压着蜡封条件。
 * 转三下开箱；不是密码谜题，重点是“打开”这个动作。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const BODY = { x: 120, y: 42, w: 240, h: 202 };
const DIAL = { x: 240, y: 132, r: 34 };
const CLOSE = { x: 382, y: 232, w: 40, h: 18 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string | CanvasGradient} color
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {number} x
 * @param {number} y
 * @param {string} color
 * @param {string} [font]
 * @param {CanvasTextAlign} [align]
 */
function text(ctx, value, x, y, color, font = FONT_8, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
  ctx.textAlign = 'left';
}

export class SafeBox {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.turns = 0;
    this.openT = 0;
    this.opened = false;
    this.hover = '';
    this.dialAngle = 0;
  }

  open() {
    this.visible = true;
    this.t = 0;
    this.turns = 0;
    this.openT = 0;
    this.opened = false;
    this.hover = '';
    this.dialAngle = 0;
  }

  close() {
    this.visible = false;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.opened) this.openT = Math.min(1, this.openT + dt / 0.55);
  }

  /** @param {number} x @param {number} y */
  move(x, y) {
    if (!this.visible) return;
    this.hover = this.#hit(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'dial' | 'close' | 'none'}
   */
  click(x, y) {
    if (!this.visible) return 'none';
    const what = this.#hit(x, y);
    if (what === 'dial' && !this.opened) {
      this.turns += 1;
      this.dialAngle += Math.PI * 0.62;
      if (this.turns >= 3) {
        this.opened = true;
        this.openT = 0;
      }
      return 'dial';
    }
    if (what === 'close') return 'close';
    return 'none';
  }

  /** @param {number} x @param {number} y */
  #hit(x, y) {
    const dx = x - DIAL.x;
    const dy = y - DIAL.y;
    if (!this.opened && dx * dx + dy * dy <= (DIAL.r + 8) * (DIAL.r + 8)) return 'dial';
    if (this.opened && x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h) return 'close';
    return '';
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    fill(ctx, 'rgba(2, 4, 7, 0.44)', 0, 0, 480, 270);

    // 台灯从左侧打来
    const glow = ctx.createRadialGradient(96, 130, 16, 96, 130, 250);
    glow.addColorStop(0, 'rgba(226, 164, 82, 0.16)');
    glow.addColorStop(1, 'rgba(226, 164, 82, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 20, 480, 250);

    const { x, y, w, h } = BODY;
    fill(ctx, 'rgba(0, 0, 0, 0.52)', x + 10, y + 12, w, h);
    fill(ctx, '#10171a', x, y, w, h);
    fill(ctx, '#222d2f', x + 3, y + 3, w - 6, h - 6);
    fill(ctx, '#2c393a', x + 4, y + 4, w - 8, 3);
    fill(ctx, '#0b1113', x + 4, y + h - 8, w - 8, 4);
    for (let i = 0; i < 8; i += 1) {
      fill(ctx, 'rgba(120, 140, 136, 0.06)', x + 10, y + 16 + i * 22, w - 20, 1);
    }

    // 箱脚
    fill(ctx, '#151c1d', x + 12, y + h - 2, 22, 10);
    fill(ctx, '#151c1d', x + w - 34, y + h - 2, 22, 10);

    // 门
    const doorW = 178;
    const doorX = x + 30;
    const doorY = y + 18;
    const doorH = h - 42;
    if (!this.opened) {
      fill(ctx, '#1a2426', doorX, doorY, doorW, doorH);
      fill(ctx, '#263335', doorX + 2, doorY + 2, doorW - 4, doorH - 4);
      fill(ctx, 'rgba(160, 180, 174, 0.10)', doorX + 2, doorY + 2, doorW - 4, 1);
      // 门缝与铆钉
      fill(ctx, '#0b1113', doorX + 3, doorY + 3, 2, doorH - 6);
      fill(ctx, '#0b1113', doorX + doorW - 5, doorY + 3, 2, doorH - 6);
      for (let i = 0; i < 8; i += 1) {
        const ry = doorY + 10 + i * 20;
        fill(ctx, '#0d1415', doorX + 9, ry, 3, 3);
        fill(ctx, '#0d1415', doorX + doorW - 12, ry, 3, 3);
      }
    } else {
      // 开着的门：向左外侧翻
      const p = clamp01(this.openT);
      const swing = 26 + p * 20;
      ctx.save();
      ctx.translate(doorX + doorW, doorY);
      ctx.transform(1, 0, -0.55 * p, 1, 0, 0);
      fill(ctx, '#151f21', -doorW, 0, doorW, doorH);
      fill(ctx, '#243133', -doorW + 3, 3, doorW - 6, doorH - 6);
      fill(ctx, 'rgba(170, 190, 184, 0.08)', -doorW + 3, 3, doorW - 6, 1);
      fill(ctx, '#0a1012', -doorW + 4, 4, 2, doorH - 8);
      ctx.restore();

      // 门后内腔
      fill(ctx, '#060b0d', doorX + 4, doorY + 4, doorW - 8, doorH - 8);
      fill(ctx, '#0b1315', doorX + 12, doorY + 14, doorW - 24, doorH - 28);
      // 层层纸张
      fill(ctx, '#b9ad8e', doorX + 24, doorY + 42, doorW - 48, doorH - 82);
      fill(ctx, '#d3c8a8', doorX + 27, doorY + 39, doorW - 54, doorH - 82);
      fill(ctx, '#e0d6b8', doorX + 30, doorY + 36, doorW - 60, doorH - 82);
      text(ctx, '南境正式条件', doorX + 38, doorY + 44, '#3a3022', FONT_12);
      text(ctx, '自治市；保留议会、警察。', doorX + 38, doorY + 62, 'rgba(58, 48, 34, 0.82)', FONT_8);
      text(ctx, '守军缴械；交出秦、韩。', doorX + 38, doorY + 74, 'rgba(58, 48, 34, 0.82)', FONT_8);
      text(ctx, '期限七十二小时。', doorX + 38, doorY + 86, 'rgba(110, 45, 38, 0.9)', FONT_8);
      // 蜡封：放在标题右侧，避开正文
      fill(ctx, '#7f2a25', doorX + doorW - 50, doorY + 42, 12, 12);
      fill(ctx, '#a33a30', doorX + doorW - 48, doorY + 44, 8, 8);

      // 内腔里的暖光
      const ig = ctx.createLinearGradient(doorX, doorY, doorX + doorW, doorY);
      ig.addColorStop(0, 'rgba(230, 164, 80, 0.10)');
      ig.addColorStop(1, 'rgba(230, 164, 80, 0)');
      ctx.fillStyle = ig;
      ctx.fillRect(doorX + 4, doorY + 4, doorW - 8, doorH - 8);
      void swing;
    }

    // 转盘与把手（开门后留在门上，画在右缘）
    if (!this.opened) {
      const dx = DIAL.x;
      const dy = DIAL.y;
      ctx.fillStyle = '#0c1213';
      ctx.beginPath();
      ctx.arc(dx, dy, DIAL.r + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c5b30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dx, dy, DIAL.r + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#b68a4b';
      ctx.beginPath();
      ctx.arc(dx, dy, DIAL.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9b06a';
      ctx.beginPath();
      ctx.arc(dx - 4, dy - 4, DIAL.r - 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90, 68, 38, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(dx, dy, DIAL.r - 6, 0, Math.PI * 2);
      ctx.stroke();
      // 指针
      ctx.strokeStyle = '#342415';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(this.dialAngle) * (DIAL.r - 10), dy + Math.sin(this.dialAngle) * (DIAL.r - 10));
      ctx.stroke();
      fill(ctx, '#2a1c11', dx - 3, dy - 3, 6, 6);
      // 把手
      fill(ctx, '#5f4a2e', doorX + doorW - 24, doorY + doorH / 2 - 12, 8, 24);
      fill(ctx, '#967444', doorX + doorW - 23, doorY + doorH / 2 - 11, 3, 22);
    }

    // 合页
    for (const hy of [y + 42, y + h - 52]) {
      fill(ctx, '#0c1213', x + 24, hy, 12, 16);
      fill(ctx, '#6d5736', x + 26, hy + 2, 8, 12);
    }

    // 底部铭牌
    fill(ctx, '#151d1e', x + 58, y + h - 26, 124, 12);
    text(ctx, '北岭城防委员会 · 机要', x + 64, y + h - 24, 'rgba(196, 174, 128, 0.62)', FONT_8);

    const hint = this.opened
      ? '条件已取出。纸上的期限不会停。'
      : `转盘：再转 ${3 - Math.min(this.turns, 3)} 下`;
    text(ctx, hint, 24, 248, this.opened ? '#d8b06a' : 'rgba(220, 200, 160, 0.66)', FONT_8);

    // 合上：开箱后才能走
    if (this.opened) {
      const active = this.hover === 'close';
      fill(ctx, active ? '#7a4f2a' : '#2f2117', CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h);
      ctx.strokeStyle = active ? '#d8a85c' : '#6c5334';
      ctx.lineWidth = 1;
      ctx.strokeRect(CLOSE.x + 0.5, CLOSE.y + 0.5, CLOSE.w - 1, CLOSE.h - 1);
      text(ctx, '合上', CLOSE.x + CLOSE.w / 2, CLOSE.y + 5, active ? '#f0d39a' : '#c9ad7e', FONT_8, 'center');
    }
  }

  snapshot() {
    return {
      visible: this.visible,
      turns: this.turns,
      opened: this.opened,
      openT: this.openT,
    };
  }
}
