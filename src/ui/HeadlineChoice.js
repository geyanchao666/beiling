// @ts-check

import { wrapText } from './text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const STRIP_W = 142;
const STRIP_H = 64;
const GAP = 10;
const X0 = (480 - STRIP_W * 3 - GAP * 2) / 2;
const Y0 = 184;

/**
 * 桌面上的三张头版校样。点哪张，明天就印哪张。
 * 不是全屏面板：窗和屋子始终留在画面里。
 */
export class HeadlineChoice {
  constructor() {
    /** @type {{ id: string, headline: string, sub?: string }[]} */
    this.options = [];
    this.prompt = '';
    this.visible = false;
    this.hover = -1;
    this.index = 0;
    this.blink = 0;
    /** @type {((option: { id: string, headline: string, sub?: string }) => void) | null} */
    this.onPick = null;
  }

  /**
   * @param {string} prompt
   * @param {{ id: string, headline: string, sub?: string }[]} options
   * @param {(option: { id: string, headline: string, sub?: string }) => void} onPick
   */
  open(prompt, options, onPick) {
    this.prompt = prompt;
    this.options = options;
    this.onPick = onPick;
    this.visible = true;
    this.hover = -1;
    this.index = 0;
    this.blink = 0;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.blink += dt;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  setHover(x, y) {
    if (!this.visible) return;
    this.hover = this.hitTest(x, y);
    if (this.hover >= 0) this.index = this.hover;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  hitTest(x, y) {
    if (!this.visible) return -1;
    const yTop = Y0 - 2;
    if (y < yTop || y > Y0 + STRIP_H + 2) return -1;
    for (let i = 0; i < this.options.length; i += 1) {
      const sx = X0 + i * (STRIP_W + GAP);
      if (x >= sx && x <= sx + STRIP_W) return i;
    }
    return -1;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  clickAt(x, y) {
    const i = this.hitTest(x, y);
    if (i < 0) return false;
    this.index = i;
    this.confirm();
    return true;
  }

  confirm() {
    if (!this.visible) return;
    const option = this.options[this.index];
    if (!option) return;
    this.visible = false;
    const pick = this.onPick;
    this.onPick = null;
    if (pick) pick(option);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;

    // 只在纸片后面压一层很薄的暗色，不盖住窗。
    const grad = ctx.createLinearGradient(0, 160, 0, 260);
    grad.addColorStop(0, 'rgba(2, 4, 7, 0)');
    grad.addColorStop(0.35, 'rgba(2, 4, 7, 0.52)');
    grad.addColorStop(1, 'rgba(2, 4, 7, 0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 160, 480, 110);

    ctx.font = FONT_12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f0b45a';
    ctx.fillText(this.prompt, 240, 164);

    for (let i = 0; i < this.options.length; i += 1) {
      const opt = this.options[i];
      const active = i === this.hover || i === this.index;
      const lift = active ? -2 : 0;
      const x = X0 + i * (STRIP_W + GAP);
      const y = Y0 + lift;

      // 纸片阴影
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(x + 3, y + 3, STRIP_W, STRIP_H);

      // 纸
      ctx.fillStyle = active ? '#e3dac0' : '#d3cab0';
      ctx.fillRect(x, y, STRIP_W, STRIP_H);
      ctx.strokeStyle = active ? '#f0b45a' : '#7d735d';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, STRIP_W - 1, STRIP_H - 1);

      // 报头红线
      ctx.fillStyle = '#8f2f27';
      ctx.fillRect(x + 6, y + 6, STRIP_W - 12, 2);
      ctx.font = FONT_8;
      ctx.fillStyle = '#6b5f4b';
      ctx.textAlign = 'left';
      ctx.fillText('北岭晨报 · 距解冻 30 天', x + 6, y + 11);

      // 标题：字距关掉，否则 10 个字的头版刚好会多出 1px 折行
      const custom = /** @type {{ bitmapTracking?: number }} */ (ctx);
      const prevTracking = custom.bitmapTracking;
      custom.bitmapTracking = 0;
      ctx.font = FONT_12;
      ctx.fillStyle = '#1c1812';
      const rows = wrapText(ctx, opt.headline, STRIP_W - 14).slice(0, 2);
      for (let r = 0; r < rows.length; r += 1) {
        ctx.fillText(rows[r], x + 7, y + 22 + r * 13);
      }
      custom.bitmapTracking = prevTracking;

      // 小字
      if (opt.sub) {
        ctx.font = FONT_8;
        ctx.fillStyle = '#5a5141';
        ctx.fillText(opt.sub, x + 7, y + 52);
      }

      // 序号与选中标记
      ctx.font = FONT_8;
      ctx.fillStyle = '#7d735d';
      ctx.textAlign = 'right';
      ctx.fillText(String(i + 1), x + STRIP_W - 7, y + 52);
      if (active) {
        ctx.fillStyle = '#8f2f27';
        ctx.textAlign = 'left';
        ctx.fillText('▸', x + 2, y + STRIP_H / 2 - 4);
      }
    }

    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(200, 210, 215, 0.65)';
    ctx.textAlign = 'center';
    ctx.fillText('1 / 2 / 3 或点击', 240, 254);
  }
}
