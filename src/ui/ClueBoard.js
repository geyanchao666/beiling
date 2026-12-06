// @ts-check

/**
 * 软木线索板：五张人物卡 + 中央“正式条件”。
 * 红线只表示“知道核心秘密”，不是新的路线判定。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const BOARD = { x: 46, y: 30, w: 388, h: 212 };
const CLOSE = { x: 382, y: 232, w: 40, h: 18 };
const CENTER = { x: 240, y: 122 };

/** @type {{ key: 'qin'|'han'|'su'|'lu'|'wei', name: string, x: number, y: number, note: string }[]} */
const PEOPLE = [
  { key: 'qin', name: '秦戍', x: 96, y: 96, note: '南门守军' },
  { key: 'han', name: '韩廷', x: 96, y: 176, note: '首都特派' },
  { key: 'su', name: '苏敏', x: 336, y: 96, note: '报馆编辑' },
  { key: 'lu', name: '陆敬堂', x: 336, y: 176, note: '南境来人' },
  { key: 'wei', name: '魏克', x: 216, y: 196, note: '南境主战' },
];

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

export class ClueBoard {
  constructor() {
    this.visible = false;
    this.t = 0;
    /** @type {Record<string, boolean>} */
    this.knowledge = {};
    this.publicLevel = 0;
    this.context = '';
    this.selected = -1;
    this.hover = -1;
  }

  /**
   * @param {{ knowledge: Record<string, boolean>, publicLevel?: number, context?: string }} opts
   */
  open({ knowledge, publicLevel = 0, context = '' }) {
    this.visible = true;
    this.t = 0;
    this.knowledge = { ...knowledge };
    this.publicLevel = publicLevel;
    this.context = context;
    this.selected = -1;
    this.hover = -1;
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
    if (x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h) {
      this.hover = -2;
      return;
    }
    this.hover = this.#personAt(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'close' | 'card' | 'none'}
   */
  click(x, y) {
    if (!this.visible) return 'none';
    if (x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h) return 'close';
    const i = this.#personAt(x, y);
    if (i >= 0) {
      this.selected = i;
      return 'card';
    }
    return 'none';
  }

  /** @param {number} x @param {number} y */
  #personAt(x, y) {
    for (let i = 0; i < PEOPLE.length; i += 1) {
      const p = PEOPLE[i];
      if (x >= p.x - 42 && x <= p.x + 42 && y >= p.y - 22 && y <= p.y + 22) return i;
    }
    return -1;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    fill(ctx, 'rgba(2, 4, 7, 0.50)', 0, 0, 480, 270);

    const { x, y, w, h } = BOARD;
    // 木框 + 软木
    fill(ctx, 'rgba(0, 0, 0, 0.50)', x + 6, y + 8, w, h);
    fill(ctx, '#2a1c13', x, y, w, h);
    fill(ctx, '#4a3321', x + 3, y + 3, w - 6, h - 6);
    fill(ctx, '#8c6a45', x + 8, y + 8, w - 16, h - 16);
    fill(ctx, '#a07a50', x + 9, y + 9, w - 18, h - 18);
    for (let i = 0; i < 70; i += 1) {
      const rx = x + 14 + rand(i * 3) * (w - 28);
      const ry = y + 14 + rand(i * 5 + 9) * (h - 28);
      fill(ctx, rand(i + 2) > 0.5 ? 'rgba(70, 44, 24, 0.18)' : 'rgba(210, 176, 126, 0.16)', rx, ry, 1 + Math.floor(rand(i) * 3), 1);
    }

    // 中央条件卡
    fill(ctx, 'rgba(30, 20, 12, 0.35)', CENTER.x - 48, CENTER.y - 26, 96, 54);
    fill(ctx, '#e2d7b8', CENTER.x - 50, CENTER.y - 28, 96, 54);
    fill(ctx, '#f0e7cc', CENTER.x - 48, CENTER.y - 26, 92, 50);
    text(ctx, '正式条件', CENTER.x, CENTER.y - 20, '#5a241f', FONT_12, 'center');
    text(ctx, '自治 · 缴械', CENTER.x, CENTER.y - 3, 'rgba(70, 56, 38, 0.78)', FONT_8, 'center');
    text(ctx, '期限 72 小时', CENTER.x, CENTER.y + 10, 'rgba(110, 45, 38, 0.82)', FONT_8, 'center');
    // 图钉：卡角，别压在“72 小时”上
    fill(ctx, '#7f2a25', CENTER.x - 42, CENTER.y - 22, 4, 4);
    fill(ctx, '#c9503e', CENTER.x - 41, CENTER.y - 21, 2, 2);

    // 红线：已知者连到条件
    for (const p of PEOPLE) {
      const known = !!this.knowledge[p.key];
      if (!known) continue;
      ctx.strokeStyle = 'rgba(142, 38, 31, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CENTER.x + 48, CENTER.y + 4);
      ctx.quadraticCurveTo((CENTER.x + p.x) / 2, (CENTER.y + p.y) / 2 - 18, p.x, p.y - 10);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 92, 70, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 人物卡
    for (let i = 0; i < PEOPLE.length; i += 1) {
      const p = PEOPLE[i];
      const known = !!this.knowledge[p.key];
      const active = i === this.hover || i === this.selected;
      const cw = 84;
      const ch = 42;
      fill(ctx, 'rgba(20, 14, 8, 0.36)', p.x - cw / 2 + 2, p.y - ch / 2 + 3, cw, ch);
      fill(ctx, known ? '#e5dabd' : '#a99d84', p.x - cw / 2, p.y - ch / 2, cw, ch);
      fill(ctx, known ? '#efe6cb' : '#b8ac92', p.x - cw / 2 + 1, p.y - ch / 2 + 1, cw - 2, ch - 2);
      if (active) {
        ctx.strokeStyle = '#a54535';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - cw / 2 + 0.5, p.y - ch / 2 + 0.5, cw - 1, ch - 1);
      }
      text(ctx, p.name, p.x - 34, p.y - 18, known ? '#2a2118' : 'rgba(42, 33, 24, 0.68)', FONT_12);
      text(ctx, p.note, p.x - 34, p.y - 3, 'rgba(70, 56, 40, 0.72)', FONT_8);
      text(ctx, known ? '已知' : '未知', p.x + 30, p.y + 8, known ? '#8f2f27' : 'rgba(80, 66, 48, 0.6)', FONT_8, 'right');
      // 图钉
      fill(ctx, known ? '#8f2f27' : '#6f6048', p.x - 2, p.y - ch / 2 + 2, 4, 4);
      fill(ctx, known ? '#cf6650' : '#95856a', p.x - 1, p.y - ch / 2 + 3, 2, 2);
    }

    // 首都索粮的结果：不是 knowledge，只做这一天的上下文。
    if (this.context) {
      fill(ctx, 'rgba(20, 14, 8, 0.28)', 56, 220, 368, 12);
      fill(ctx, 'rgba(143, 47, 39, 0.50)', 56, 220, 2, 12);
      text(ctx, this.context, 62, 222, '#e0d3b4', FONT_8);
    }

    // 底部说明
    const sel = PEOPLE[this.selected];
    const publicText = ['不知情', '只听到传闻', '已经公开'][this.publicLevel] ?? '不知情';
    if (sel) {
      const known = !!this.knowledge[sel.key];
      const line = known
        ? `${sel.name}：知道核心秘密。${detailFor(sel.key)}`
        : `${sel.name}：还不知道。${detailFor(sel.key)}`;
      text(ctx, line, 56, 246, '#e0d3b4', FONT_8);
    } else {
      text(ctx, '红线：已经知道的人。点击人物卡看细节。', 56, 246, 'rgba(224, 211, 180, 0.72)', FONT_8);
    }
    text(ctx, `公众：${publicText}`, BOARD.x + BOARD.w - 10, BOARD.y + 12, '#d8b06a', FONT_8, 'right');

    // 合上
    const active = this.hover === -2;
    fill(ctx, active ? '#7a4f2a' : '#2f2117', CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h);
    ctx.strokeStyle = active ? '#d8a85c' : '#6c5334';
    ctx.lineWidth = 1;
    ctx.strokeRect(CLOSE.x + 0.5, CLOSE.y + 0.5, CLOSE.w - 1, CLOSE.h - 1);
    text(ctx, '合上', CLOSE.x + CLOSE.w / 2, CLOSE.y + 5, active ? '#f0d39a' : '#c9ad7e', FONT_8, 'center');
  }

  snapshot() {
    return {
      visible: this.visible,
      knowledge: { ...this.knowledge },
      publicLevel: this.publicLevel,
      context: this.context,
      selected: this.selected,
      people: PEOPLE.map((p) => p.key),
    };
  }
}

/** @param {string} key */
function detailFor(key) {
  if (key === 'qin') return '他手里有南门。';
  if (key === 'han') return '他背后是首都。';
  if (key === 'su') return '她手里有印机。';
  if (key === 'lu') return '他递来了条件。';
  return '他不知道全部。';
}

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
