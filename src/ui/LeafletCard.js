// @ts-check

/**
 * 第 4 天的传单道具：一张落在桌上的纸。
 * 点击拿起；拿起后可撕掉或放回。撕掉只是玩家的动作，不改数值，
 * 但 `flags.leafletTorn` 会记住。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d8cfb4';
const PAPER_LIGHT = '#e4dabc';
const PAPER_DARK = '#b9ad8d';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const EMBER = '#8f2f27';

const CARD = { x: 96, y: 44, w: 288, h: 174 };
const TEAR = { x: 296, y: 226, w: 84, h: 24 };
const KEEP = { x: 190, y: 226, w: 96, h: 24 };

const LINES = [
  '北岭已被围三十天。',
  '南境愿给北岭自治。',
  '开城者，既往不咎。',
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

/** @param {CanvasRenderingContext2D} ctx */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_12, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

export class LeafletCard {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.held = false;
    this.tearing = 0;
    this.torn = false;
    this.fired = false;
    /** @type {((torn: boolean) => void) | null} */
    this.onDone = null;
  }

  /** @param {{ onDone: (torn: boolean) => void }} opts */
  open({ onDone }) {
    this.visible = true;
    this.t = 0;
    this.held = false;
    this.tearing = 0;
    this.torn = false;
    this.fired = false;
    this.onDone = onDone;
  }

  close() {
    this.visible = false;
    this.onDone = null;
  }

  ready() {
    return this.visible && this.t >= 0.35 && !this.torn;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.tearing > 0) {
      this.tearing += dt;
      if (this.tearing >= 0.45) this.#fire(true);
    }
  }

  /** @param {boolean} torn */
  #fire(torn) {
    if (this.fired) return;
    this.fired = true;
    this.torn = torn;
    const done = this.onDone;
    this.visible = false;
    this.onDone = null;
    if (done) done(torn);
  }

  /** @param {number} x @param {number} y */
  #inBox(x, y, box) {
    return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  }

  /** @param {number} x @param {number} y @returns {'pick'|'tear'|'keep'|'none'} */
  click(x, y) {
    if (!this.ready()) return 'none';
    if (!this.held) {
      if (this.#inBox(x, y, CARD)) {
        this.held = true;
        return 'pick';
      }
      return 'none';
    }
    if (this.#inBox(x, y, TEAR)) {
      this.tearing = 0.001;
      return 'tear';
    }
    if (this.#inBox(x, y, KEEP)) {
      this.#fire(false);
      return 'keep';
    }
    if (this.#inBox(x, y, CARD)) {
      this.tearing = 0.001;
      return 'tear';
    }
    return 'none';
  }

  snapshot() {
    return {
      visible: this.visible,
      held: this.held,
      tearing: this.tearing,
      torn: this.torn,
      card: { ...CARD },
      tearButton: { ...TEAR },
      keepButton: { ...KEEP },
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = ease(this.t / 0.35);
    fill(ctx, `rgba(2, 4, 7, ${0.58 * p})`, 0, 0, 480, 270);
    const lamp = ctx.createRadialGradient(150, 30, 8, 150, 30, 250);
    lamp.addColorStop(0, `rgba(255, 200, 116, ${0.10 * p})`);
    lamp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, 480, 270);

    ctx.save();
    ctx.globalAlpha *= p;

    if (this.tearing > 0) {
      const gap = 2 + 34 * ease(this.tearing / 0.45);
      ctx.save();
      ctx.beginPath();
      ctx.rect(CARD.x - gap - 4, CARD.y - 6, CARD.w / 2 + 4, CARD.h + 12);
      ctx.clip();
      ctx.translate(-gap, 0);
      this.drawPaper(ctx, CARD.x, CARD.y - 4, false);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(CARD.x + CARD.w / 2 + gap - 4, CARD.y - 6, CARD.w / 2 + 8, CARD.h + 12);
      ctx.clip();
      ctx.translate(gap, 0);
      this.drawPaper(ctx, CARD.x, CARD.y - 4, false);
      ctx.restore();
    } else {
      this.drawPaper(ctx, CARD.x, CARD.y - (this.held ? 6 : 0), this.held);
    }

    ctx.restore();

    if (!this.held && this.tearing === 0) {
      const pulse = 0.5 + Math.sin(this.t * 3) * 0.2;
      text(ctx, '点击拿起', 240, 232, `rgba(232, 223, 200, ${pulse * p})`, FONT_8, 'center');
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {boolean} held
   */
  drawPaper(ctx, x, y, held) {
    const { w, h } = CARD;

    // 纸影：拿起来时更远、更淡
    fill(ctx, `rgba(0, 0, 0, ${held ? 0.30 : 0.42})`, x + (held ? 8 : 4), y + (held ? 10 : 6), w, h);
    fill(ctx, PAPER, x, y, w, h);
    fill(ctx, PAPER_LIGHT, x + 1, y + 1, w - 2, 1);
    fill(ctx, PAPER_DARK, x, y + h - 1, w, 1);

    // 撕口毛边
    for (let i = 0; i < 9; i += 1) {
      const tw = 3 + (i % 3) * 2;
      fill(ctx, 'rgba(32, 42, 36, 0.42)', x + w - 1, y + 4 + i * 18, tw, 2);
    }

    // 报头红条
    fill(ctx, EMBER, x + 12, y + 10, w - 24, 2);
    text(ctx, '南境告北岭同胞书', x + 14, y + 15, INK, FONT_12);
    text(ctx, '传单 · 无署名', x + w - 14, y + 19, INK_SOFT, FONT_8, 'right');

    // 正文
    for (let i = 0; i < LINES.length; i += 1) {
      text(ctx, LINES[i], x + 20, y + 56 + i * 24, INK, FONT_12);
    }

    // 落款与红线
    fill(ctx, 'rgba(143, 47, 39, 0.55)', x + 20, y + 132, w - 40, 1);
    text(ctx, '南境前线', x + 20, y + 140, INK_SOFT, FONT_8);
    text(ctx, '雪落在纸上，墨还没干。', x + w - 20, y + 140, INK_SOFT, FONT_8, 'right');

    // 纸纹
    for (let i = 0; i < 16; i += 1) {
      const rx = x + 8 + ((i * 37) % (w - 16));
      const ry = y + 10 + ((i * 53) % (h - 20));
      fill(ctx, 'rgba(105, 88, 61, 0.05)', rx, ry, 1 + (i % 5), 1);
    }

    if (held && this.tearing === 0) {
      this.drawButton(ctx, TEAR, '撕掉', true);
      this.drawButton(ctx, KEEP, '放回桌上', false);
      const pulse = 0.55 + Math.sin(this.t * 4) * 0.2;
      text(ctx, '撕掉它，还是留着？', 240, 254, `rgba(232, 223, 200, ${pulse})`, FONT_8, 'center');
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x:number, y:number, w:number, h:number }} box
   * @param {string} label
   * @param {boolean} danger
   */
  drawButton(ctx, box, label, danger) {
    fill(ctx, 'rgba(0, 0, 0, 0.35)', box.x + 2, box.y + 3, box.w, box.h);
    fill(ctx, danger ? '#5c211b' : '#2b3a30', box.x, box.y, box.w, box.h);
    fill(ctx, danger ? '#8f3a2e' : '#4e604f', box.x, box.y, box.w, 1);
    ctx.strokeStyle = danger ? 'rgba(230, 160, 120, 0.55)' : 'rgba(190, 210, 180, 0.40)';
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    text(ctx, label, box.x + box.w / 2, box.y + 7, danger ? '#f0dfb8' : '#dfe8d6', FONT_12, 'center');
  }
}
