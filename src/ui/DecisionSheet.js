// @ts-check

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';

const X = 28;
const W = 424;

/** 3 行保持第一幕原位；4/5 行向上长，底边仍留 4px。 */
const LAYOUTS = {
  3: { y: 110, h: 156, rowTop: [162, 190, 218], rowH: 28, footer: 247 },
  4: { y: 82, h: 184, rowTop: [130, 160, 190, 220], rowH: 28, footer: 252 },
  5: { y: 56, h: 210, rowTop: [108, 136, 164, 192, 220], rowH: 24, footer: 252 },
};

/**
 * 桌面上的配给令/调拨单。三行选项，点行或按 1/2/3。
 * 不是全屏面板：上半扇窗和屋子始终可见。
 */
export class DecisionSheet {
  constructor() {
    this.visible = false;
    this.header = '';
    this.day = '';
    this.prompt = '';
    /** @type {{ id: string, label: string, sub?: string }[]} */
    this.options = [];
    this.hover = -1;
    this.index = 0;
    this.blink = 0;
    this.layout = LAYOUTS[3];
    /** @type {((option: { id: string, label: string, sub?: string }) => void) | null} */
    this.onPick = null;
  }

  /**
   * @param {{
   *   header: string,
   *   day: string,
   *   prompt: string,
   *   options: { id: string, label: string, sub?: string }[],
   *   onPick: (option: { id: string, label: string, sub?: string }) => void,
   * }} opts
   */
  open(opts) {
    this.header = opts.header;
    this.day = opts.day;
    this.prompt = opts.prompt;
    this.options = opts.options;
    this.layout = LAYOUTS[this.options.length] ?? LAYOUTS[3];
    this.onPick = opts.onPick;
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
    if (x < X || x > X + W) return -1;
    for (let i = 0; i < this.options.length; i += 1) {
      const top = this.layout.rowTop[i];
      if (y >= top && y < top + this.layout.rowH) return i;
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

  snapshot() {
    return {
      visible: this.visible,
      index: this.index,
      header: this.header,
      prompt: this.prompt,
      options: this.options.map((option) => option.id),
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const { y: Y, h: H, rowTop, rowH, footer } = this.layout;

    // 纸的阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(X + 4, Y + 4, W, H);

    // 纸面
    ctx.fillStyle = '#d8cfb4';
    ctx.fillRect(X, Y, W, H);
    ctx.strokeStyle = '#7d735d';
    ctx.lineWidth = 1;
    ctx.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);

    // 报头红线
    ctx.fillStyle = '#8f2f27';
    ctx.fillRect(X + 12, Y + 6, W - 24, 2);

    ctx.font = FONT_12;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4a4030';
    ctx.fillText(this.header, X + 14, Y + 10);
    ctx.textAlign = 'right';
    ctx.fillText(this.day, X + W - 14, Y + 10);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1c1812';
    ctx.fillText(this.prompt, X + 14, Y + 26);

    // 分隔线
    ctx.fillStyle = 'rgba(80, 70, 50, 0.35)';
    ctx.fillRect(X + 12, Y + 44, W - 24, 1);

    for (let i = 0; i < this.options.length; i += 1) {
      const opt = this.options[i];
      const top = rowTop[i];
      const active = i === this.hover || i === this.index;

      if (active) {
        ctx.fillStyle = 'rgba(143, 47, 39, 0.10)';
        ctx.fillRect(X + 6, top, W - 12, rowH);
        ctx.fillStyle = '#8f2f27';
        ctx.fillRect(X + 6, top, 2, rowH);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#4a4030';
      ctx.fillText(String(i + 1), X + 14, top + 2);
      ctx.fillStyle = '#1c1812';
      ctx.fillText(opt.label, X + 28, top + 1);

      if (opt.sub) {
        ctx.fillStyle = '#4a4030';
        ctx.fillText(opt.sub, X + 28, top + (rowH >= 28 ? 14 : 13));
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(74, 64, 48, 0.55)';
    const keys = this.options.map((_, i) => String(i + 1)).join(' / ');
    ctx.fillText(this.options.length ? `${keys} 或点击` : '', X + W / 2, footer);
    ctx.textAlign = 'left';
  }
}
