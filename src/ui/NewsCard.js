// @ts-check

/**
 * 每天早上的报纸卡：320×200，桌上的纸，不是全屏面板。
 * 固定版式：报头 + 昨日头版 + 两条世界新闻 + 一封来信 + “战局”页签。
 * 第 1–3 天只读；玩家只在头版日改头版。
 */

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d8cfb4';
const PAPER_LIGHT = '#e5dcc1';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const RED = '#8f2f27';

const CARD = { x: 80, y: 35, w: 320, h: 200 };
const TIMELINE_BOX = { x: CARD.x + CARD.w - 58, y: CARD.y + CARD.h - 24, w: 46, h: 16 };

/** 与 OpeningScene 的 OPTIONS 保持一致的昨日头版。 */
const OPENING_HEADLINES = {
  hope: '城防稳固，援军在路上',
  partial: '南门告急，市民勿慌',
  silent: '照常出报，只字不提',
};

export class NewsCard {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.day = 1;
    this.edition = 1;
    this.headline = OPENING_HEADLINES.partial;
    /** @type {{ label: string, text: string }[]} */
    this.world = [];
    /** @type {{ label: string, text: string }} */
    this.letter = { label: '来信', text: '' };
    this.headlineLabel = '头版 · 第 1 天';
  }

  /**
   * @param {{
   *   day: number,
   *   edition?: number,
   *   opening: string | null,
   *   headline?: string,
   *   headlineLabel?: string,
   *   world: { label: string, text: string }[],
   *   letter: { label: string, text: string },
   * }} opts
   */
  open({ day, edition = 1, opening, headline, headlineLabel, world, letter }) {
    this.day = day;
    this.edition = edition;
    this.headlineLabel = headlineLabel ?? `头版 · 第 ${edition} 天`;
    this.headline = headline || OPENING_HEADLINES[opening ?? 'partial'] || OPENING_HEADLINES.partial;
    this.world = world;
    this.letter = letter;
    this.visible = true;
    this.t = 0;
  }

  close() {
    this.visible = false;
  }

  ready() {
    return this.visible && this.t >= 0.35;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'timeline' | 'close' | null}
   */
  hitTest(x, y) {
    if (!this.visible) return null;
    if (
      x >= TIMELINE_BOX.x && x <= TIMELINE_BOX.x + TIMELINE_BOX.w &&
      y >= TIMELINE_BOX.y && y <= TIMELINE_BOX.y + TIMELINE_BOX.h
    ) {
      return 'timeline';
    }
    return 'close';
  }

  snapshot() {
    return {
      visible: this.visible,
      day: this.day,
      edition: this.edition,
      headline: this.headline,
      world: this.world.map((item) => ({ ...item })),
      letter: { ...this.letter },
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = Math.min(1, this.t / 0.35);
    const lift = (1 - p) * 4;

    // 压暗办公室，但留出灯和窗
    fill(ctx, `rgba(2, 4, 7, ${0.46 * p})`, 0, 0, 480, 270);

    const { x, y, w, h } = CARD;
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate(0, lift);

    // 纸叠与阴影
    fill(ctx, 'rgba(0, 0, 0, 0.48)', x + 6, y + 8, w, h);
    fill(ctx, '#a89c7e', x + 2, y + 4, w - 2, h);
    fill(ctx, '#bdb191', x + 1, y + 2, w - 1, h);
    fill(ctx, PAPER, x, y, w, h);
    fill(ctx, PAPER_LIGHT, x + 2, y + 2, w - 4, 1);
    line(ctx, x, y + h - 0.5, x + w, y + h - 0.5, 'rgba(70, 55, 36, 0.42)', 1);

    // 纸纹
    for (let i = 0; i < 26; i += 1) {
      fill(ctx, 'rgba(105, 88, 61, 0.045)', x + 6 + rand(i) * (w - 12), y + 6 + rand(i + 40) * (h - 12), 1 + rand(i + 80) * 9, 1);
    }

    this.drawMasthead(ctx, x, y, w);
    this.drawHeadline(ctx, x, y, w);

    // 战局页签
    const box = TIMELINE_BOX;
    fill(ctx, 'rgba(143, 47, 39, 0.10)', box.x, box.y, box.w, box.h);
    ctx.strokeStyle = 'rgba(143, 47, 39, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    text(ctx, '战局', box.x + box.w / 2, box.y + 3, RED, FONT_8, 'center');

    const pulse = 0.55 + Math.sin(this.t * 3) * 0.15;
    text(ctx, '点击继续', x + 14, y + h - 18, `rgba(74, 64, 48, ${pulse})`, FONT_8, 'left');
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawMasthead(ctx, x, y, w) {
    text(ctx, '北岭晨报', x + 14, y + 6, INK, FONT_24, 'left');
    text(ctx, `第 ${this.day} 天 · 晨报`, x + w - 14, y + 14, INK_SOFT, FONT_8, 'right');
    fill(ctx, RED, x + 14, y + 32, w - 28, 2);
    line(ctx, x + 14, y + 36, x + w - 14, y + 36, 'rgba(80, 64, 44, 0.35)', 1);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawHeadline(ctx, x, y, w) {
    text(ctx, this.headlineLabel, x + 14, y + 40, RED, FONT_8, 'left');
    text(ctx, this.headline, x + 14, y + 50, INK, FONT_24, 'left');
    line(ctx, x + 14, y + 78, x + w - 14, y + 78, 'rgba(80, 64, 44, 0.32)', 1);

    // 报纸照片：南门城墙，程序化半调
    const px = x + 14;
    const py = y + 84;
    const pw = 92;
    const ph = 42;
    fill(ctx, 'rgba(90, 80, 64, 0.35)', px - 2, py - 2, pw + 4, ph + 4);
    fill(ctx, PAPER_LIGHT, px - 1, py - 1, pw + 2, ph + 2);
    fill(ctx, '#6f7373', px, py, pw, ph);
    fill(ctx, '#8b8d86', px, py, pw, 14);
    for (let i = 0; i < 5; i += 1) {
      fill(ctx, i % 2 === 0 ? '#5a5e5e' : '#777a76', px, py + 25 + i * 3, pw, 2);
    }
    // 城墙垛口
    for (let i = 0; i < 7; i += 1) fill(ctx, '#4b4f4d', px + 6 + i * 12, py + 20, 8, 5);
    fill(ctx, '#3f4241', px + 4, py + 26, pw - 8, 9);
    // 雪点（半调）
    for (let i = 0; i < 34; i += 1) {
      ctx.fillStyle = rand(i + this.day * 13) > 0.55 ? 'rgba(232, 230, 218, 0.55)' : 'rgba(30, 32, 30, 0.35)';
      ctx.fillRect(px + 2 + Math.floor(rand(i + 7) * (pw - 4)), py + 2 + Math.floor(rand(i + 31) * (ph - 4)), 1, 1);
    }
    // 旗
    fill(ctx, '#3d4140', px + 68, py + 10, 1, 10);
    fill(ctx, '#2f4f62', px + 69, py + 10, 7, 4);
    line(ctx, px, py + ph + 0.5, px + pw, py + ph + 0.5, 'rgba(30, 28, 22, 0.35)', 1);
    text(ctx, '南门 · 本报', px + pw / 2, py + ph + 3, INK_SOFT, FONT_8, 'center');

    // 世界新闻两则
    const wx = x + 118;
    text(ctx, '世界', wx, y + 84, RED, FONT_8, 'left');
    let wy = y + 98;
    for (const item of this.world.slice(0, 2)) {
      text(ctx, item.label, wx, wy, INK, FONT_8, 'left');
      text(ctx, item.text, wx + 30, wy, INK_SOFT, FONT_8, 'left');
      wy += 12;
    }

    // 天气小栏：右栏留白里的一块报纸常设信息
    const wb = { x: x + 240, y: y + 84, w: 60, h: 52 };
    ctx.strokeStyle = 'rgba(80, 64, 44, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(wb.x + 0.5, wb.y + 0.5, wb.w - 1, wb.h - 1);
    text(ctx, '天气', wb.x + 6, wb.y + 4, RED, FONT_8, 'left');
    text(ctx, '雪', wb.x + 6, wb.y + 16, INK, FONT_12, 'left');
    text(ctx, '零下十二度', wb.x + 6, wb.y + 33, INK_SOFT, FONT_8, 'left');

    // 来信
    text(ctx, this.letter.label, x + 14, y + 140, RED, FONT_8, 'left');
    text(ctx, this.letter.text, x + 40, y + 140, INK_SOFT, FONT_8, 'left');
    line(ctx, x + 14, y + 154, x + w - 14, y + 154, 'rgba(80, 64, 44, 0.28)', 1);
    text(ctx, '本报：北岭城防委员会后院 · 印刷间', x + 14, y + 160, 'rgba(90, 80, 64, 0.65)', FONT_8, 'left');
  }
}

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_8, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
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
