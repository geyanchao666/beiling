// @ts-check

/**
 * 值班室桌上的短波电台。木箱、黄铜刻度、耳机、波形窗。
 * 不是全屏面板：上半扇窗和台灯还看得见。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const BOX = { x: 62, y: 64, w: 356, h: 172 };
const TRACK = { x: 96, y: 196, w: 288, h: 14 };
const LISTEN = { x: 300, y: 222, w: 66, h: 18 };
const CLOSE = { x: 374, y: 222, w: 38, h: 18 };
const EAST_FREQ = 10;

/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

export class RadioSet {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.freq = 3;
    this.listened = false;
    this.eastHeard = false;
    this.hover = '';
    /** @type {(() => void) | null} */
    this.onEast = null;
  }

  /** @param {{ onEast?: () => void }} [opts] */
  open(opts = {}) {
    this.visible = true;
    this.t = 0;
    this.freq = 3;
    this.listened = false;
    this.eastHeard = false;
    this.hover = '';
    this.onEast = opts.onEast ?? null;
  }

  close() {
    this.visible = false;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  /** @param {number} x @param {number} y */
  move(x, y) {
    if (!this.visible) return;
    this.hover = this.#hit(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'tune' | 'listen' | 'close' | 'none'}
   */
  click(x, y) {
    if (!this.visible) return 'none';
    if (x >= TRACK.x && x <= TRACK.x + TRACK.w && y >= TRACK.y - 10 && y <= TRACK.y + TRACK.h + 4) {
      const next = clamp(Math.round(1 + ((x - TRACK.x) / TRACK.w) * 9), 1, 10);
      if (next !== this.freq) {
        this.freq = next;
        this.listened = false;
        this.eastHeard = false;
      }
      return 'tune';
    }
    if (x >= LISTEN.x && x <= LISTEN.x + LISTEN.w && y >= LISTEN.y && y <= LISTEN.y + LISTEN.h) {
      return this.listen();
    }
    if (x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h) {
      return 'close';
    }
    return 'none';
  }

  /** 听当前频段；调到最东边才算找到先遣队。 */
  listen() {
    if (!this.visible) return 'none';
    this.listened = true;
    if (this.freq === EAST_FREQ && !this.eastHeard) {
      this.eastHeard = true;
      this.onEast?.();
    }
    return 'listen';
  }

  /** @param {number} x @param {number} y */
  #hit(x, y) {
    if (x >= TRACK.x && x <= TRACK.x + TRACK.w && y >= TRACK.y - 10 && y <= TRACK.y + TRACK.h + 4) return 'tune';
    if (x >= LISTEN.x && x <= LISTEN.x + LISTEN.w && y >= LISTEN.y && y <= LISTEN.y + LISTEN.h) return 'listen';
    if (x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h) return 'close';
    return '';
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const t = this.t;

    fill(ctx, 'rgba(2, 4, 7, 0.40)', 0, 0, 480, 270);

    // 桌面上的一圈暖光
    const glow = ctx.createRadialGradient(250, 170, 20, 250, 170, 230);
    glow.addColorStop(0, 'rgba(224, 158, 74, 0.14)');
    glow.addColorStop(1, 'rgba(224, 158, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 40, 480, 230);

    const { x, y, w, h } = BOX;
    fill(ctx, 'rgba(0, 0, 0, 0.46)', x + 8, y + 9, w, h);
    fill(ctx, '#241811', x, y, w, h);
    fill(ctx, '#3b2a1d', x + 2, y + 2, w - 4, h - 4);
    fill(ctx, '#4a3524', x + 4, y + 4, w - 8, 3);
    fill(ctx, '#1b120d', x + 4, y + h - 7, w - 8, 3);

    // 木纹
    for (let i = 0; i < 18; i += 1) {
      const yy = y + 10 + i * 8;
      fill(ctx, i % 3 === 0 ? 'rgba(20, 12, 8, 0.22)' : 'rgba(108, 78, 48, 0.12)', x + 8, yy, w - 16, 1);
    }

    // 内面板
    fill(ctx, '#121b1c', x + 14, y + 14, w - 28, 116);
    fill(ctx, '#1b2627', x + 16, y + 16, w - 32, 112);
    fill(ctx, 'rgba(150, 178, 172, 0.10)', x + 16, y + 16, w - 32, 1);
    for (const [sx, sy] of [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]]) {
      fill(ctx, '#8d6b3c', sx - 1, sy - 1, 3, 3);
      fill(ctx, '#d5ad67', sx, sy, 1, 1);
    }

    // 左：频率刻度盘
    const cx = 126;
    const cy = 139;
    const r = 42;
    ctx.save();
    ctx.strokeStyle = '#6e552f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#2a2015';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0d1414';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.fill();

    // 刻度
    for (let i = 1; i <= 10; i += 1) {
      const a = -Math.PI * 0.78 + (i - 1) / 9 * Math.PI * 1.56;
      const inner = r - (i % 2 === 0 ? 12 : 8);
      ctx.strokeStyle = i === EAST_FREQ ? 'rgba(214, 132, 66, 0.9)' : 'rgba(176, 184, 166, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }

    // 指针
    const pa = -Math.PI * 0.78 + ((this.freq - 1) / 9) * Math.PI * 1.56;
    ctx.strokeStyle = '#d9b06a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(pa) * (r - 8), cy + Math.sin(pa) * (r - 8));
    ctx.stroke();
    ctx.fillStyle = '#1a120c';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9a7742';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    text(ctx, `频率 ${this.freq}`, TRACK.x, TRACK.y - 12, '#c9a05a', FONT_8);

    // 右：波形窗
    const wx = 190;
    const wy = 82;
    const ww = 206;
    const wh = 78;
    fill(ctx, '#070d0d', wx, wy, ww, wh);
    ctx.strokeStyle = '#5f4a2b';
    ctx.lineWidth = 1;
    ctx.strokeRect(wx + 0.5, wy + 0.5, ww - 1, wh - 1);
    // 网格
    for (let gx = 10; gx < ww; gx += 20) fill(ctx, 'rgba(90, 130, 112, 0.12)', wx + gx, wy + 4, 1, wh - 8);
    for (let gy = 10; gy < wh; gy += 18) fill(ctx, 'rgba(90, 130, 112, 0.10)', wx + 4, wy + gy, ww - 8, 1);

    const tuned = this.freq === EAST_FREQ;
    const amp = tuned ? 5 : this.freq >= 7 ? 8 : 13;
    ctx.strokeStyle = tuned ? 'rgba(220, 168, 96, 0.78)' : 'rgba(120, 160, 138, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= ww - 12; i += 2) {
      const noise = tuned
        ? Math.sin(i * 0.12 + t * 2.0) * amp * 0.35 + (Math.sin(i * 0.7 + t * 9) > 0.92 ? 2 : 0)
        : Math.sin(i * 0.34 + t * 7 + this.freq) * amp * (Math.sin(i * 1.7 + t * 13) > 0.35 ? 1 : 0.25);
      const yy = wy + wh / 2 + noise;
      if (i === 0) ctx.moveTo(wx + 8, yy);
      else ctx.lineTo(wx + 8 + i, yy);
    }
    ctx.stroke();

    // 信号灯
    const lit = this.listened && this.freq >= 7;
    fill(ctx, '#2a1a10', wx + ww - 18, wy + 6, 8, 8);
    fill(ctx, lit ? (tuned ? '#e8b45e' : '#b85a3a') : '#3a2a1c', wx + ww - 17, wy + 7, 6, 6);
    if (lit) {
      const lg = ctx.createRadialGradient(wx + ww - 14, wy + 10, 1, wx + ww - 14, wy + 10, 14);
      lg.addColorStop(0, tuned ? 'rgba(255, 196, 110, 0.28)' : 'rgba(220, 100, 60, 0.22)');
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(wx + ww - 28, wy - 4, 28, 28);
    }

    // 文字回执
    let line = '静电。什么也没有。';
    if (this.listened) {
      if (this.freq === 5) line = '首都台：城防消息，暂不播报。';
      else if (this.freq === 7) line = '北线：呼号断断续续，像被雪压住。';
      else if (this.freq === 9) line = '南境：重复一串数字。听不清。';
      else if (tuned) line = this.eastHeard ? '东边山口：先遣队，不满编，没有日期。' : '东缘空白频段。再听一次。';
      else line = '只有静电。';
    }
    text(ctx, line, wx + 8, wy + wh - 14, tuned && this.listened ? '#e8c88a' : '#9fb6a6', FONT_8);

    // 频率滑轨
    fill(ctx, '#0d1414', TRACK.x, TRACK.y, TRACK.w, TRACK.h);
    ctx.strokeStyle = '#5d492d';
    ctx.strokeRect(TRACK.x + 0.5, TRACK.y + 0.5, TRACK.w - 1, TRACK.h - 1);
    for (let i = 0; i <= 9; i += 1) {
      fill(ctx, 'rgba(190, 190, 165, 0.45)', TRACK.x + 6 + i * ((TRACK.w - 12) / 9), TRACK.y + 3, 1, i % 3 === 0 ? 8 : 4);
    }
    const knobX = TRACK.x + 6 + ((this.freq - 1) / 9) * (TRACK.w - 12);
    fill(ctx, '#b88a4a', knobX - 3, TRACK.y - 3, 7, TRACK.h + 6);
    fill(ctx, '#edd09a', knobX - 1, TRACK.y - 1, 3, 2);

    // 按钮
    this.#button(ctx, LISTEN, '收听', this.hover === 'listen');
    this.#button(ctx, CLOSE, '合上', this.hover === 'close');

    text(ctx, '点击刻度调频 · 调到最东边，再听', x + 16, y + h - 16, 'rgba(220, 196, 150, 0.62)', FONT_8);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number,w:number,h:number}} r
   * @param {string} label
   * @param {boolean} active
   */
  #button(ctx, r, label, active) {
    fill(ctx, active ? '#7a4f2a' : '#2f2117', r.x, r.y, r.w, r.h);
    ctx.strokeStyle = active ? '#d8a85c' : '#6c5334';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    text(ctx, label, r.x + r.w / 2, r.y + 5, active ? '#f0d39a' : '#c9ad7e', FONT_8, 'center');
  }

  snapshot() {
    return {
      visible: this.visible,
      freq: this.freq,
      listened: this.listened,
      eastHeard: this.eastHeard,
    };
  }
}
