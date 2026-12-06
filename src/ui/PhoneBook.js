// @ts-check

/**
 * 第 4 天的电话簿：桌上的小道具，不是全屏文档。
 * 玩家查号、拨号，由总机小满转接；可以打给商会/医院/报馆，
 * 每个号码给一句当天情报，然后合上簿子去做处置。
 * 商会第一次占线，第二次才通。
 */

import { wrapText } from './text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d8cfb4';
const PAPER_LIGHT = '#e5dcc1';
const PAPER_DARK = '#b9ad8d';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const RED = '#8f2f27';
const COVER = '#2b3a30';

const BOOK = { x: 66, y: 30, w: 348, h: 200 };
const LEFT = { x: 80, y: 42, w: 148, h: 174 };
const RIGHT = { x: 252, y: 42, w: 148, h: 174 };
const CLOSE = { x: 186, y: 236, w: 108, h: 22 };
const ROW_TOP = 98;
const ROW_H = 26;

/** @typedef {{ id: string, name: string, number: string, who: string, line: string, busyFirst?: boolean }} Contact */

/** @type {Contact[]} */
const CONTACTS = [
  {
    id: 'council',
    name: '商会',
    number: '217',
    who: '商会',
    line: '粮仓里还有六百袋。开仓可以，账得记在委员会头上。',
    busyFirst: true,
  },
  {
    id: 'hospital',
    name: '医院',
    number: '43',
    who: '医院',
    line: '煤只够三天。走廊里的伤员，已经盖两层被子了。',
  },
  {
    id: 'press',
    name: '报馆',
    number: '118',
    who: '报馆',
    line: '头版留着位置。传单登不登，你一句话。',
  },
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

export class PhoneBook {
  constructor() {
    this.visible = false;
    this.t = 0;
    /** @type {'select'|'dialing'|'talking'} */
    this.phase = 'select';
    this.hover = -1;
    this.hoverClose = false;
    /** @type {Set<string>} */
    this.contacted = new Set();
    this.busyHeard = false;
    this.timer = 0;
    /** @type {Contact | null} */
    this.contact = null;
    this.speaker = '';
    this.dialogue = '';
    /** @type {(() => void) | null} */
    this.onDone = null;
  }

  /** @param {{ onDone: () => void }} opts */
  open({ onDone }) {
    this.visible = true;
    this.t = 0;
    this.phase = 'select';
    this.hover = -1;
    this.hoverClose = false;
    this.contacted.clear();
    this.busyHeard = false;
    this.timer = 0;
    this.contact = null;
    this.speaker = '';
    this.dialogue = '';
    this.onDone = onDone;
  }

  close() {
    if (!this.visible) return;
    this.visible = false;
    const done = this.onDone;
    this.onDone = null;
    if (done) done();
  }

  ready() {
    return this.visible && this.t >= 0.35;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.phase === 'dialing') {
      this.timer -= dt;
      if (this.timer <= 0) this.#connect();
    }
  }

  #connect() {
    const c = this.contact;
    if (!c) return;
    if (c.busyFirst && !this.busyHeard) {
      this.busyHeard = true;
      this.speaker = '总机';
      this.dialogue = '小满：商会占线。';
    } else {
      this.contacted.add(c.id);
      this.speaker = c.who;
      this.dialogue = c.line;
    }
    this.phase = 'talking';
  }

  /** @param {number} i */
  pick(i) {
    if (!this.ready() || this.phase !== 'select') return;
    this.#dial(i);
  }

  /** @param {number} i */
  #dial(i) {
    const c = CONTACTS[i];
    if (!c) return;
    this.contact = c;
    this.phase = 'dialing';
    this.timer = 0.85;
    this.speaker = '总机';
    this.dialogue = '小满：要哪里？';
  }

  /** @param {number} x @param {number} y */
  #inBox(x, y, box) {
    return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  }

  /** @param {number} x @param {number} y */
  setHover(x, y) {
    if (!this.visible) return;
    this.hover = -1;
    this.hoverClose = this.#inBox(x, y, CLOSE);
    if (this.phase !== 'select') return;
    for (let i = 0; i < CONTACTS.length; i += 1) {
      if (y >= ROW_TOP + i * ROW_H && y < ROW_TOP + (i + 1) * ROW_H) {
        this.hover = i;
        break;
      }
    }
  }

  /** @param {number} x @param {number} y @returns {'dial'|'dismiss'|'close'|'none'} */
  click(x, y) {
    if (!this.ready()) return 'none';
    if (this.phase === 'talking') {
      this.phase = 'select';
      this.speaker = '';
      this.dialogue = '';
      return 'dismiss';
    }
    if (this.phase === 'dialing') return 'none';
    if (this.#inBox(x, y, CLOSE)) {
      this.close();
      return 'close';
    }
    for (let i = 0; i < CONTACTS.length; i += 1) {
      if (y >= ROW_TOP + i * ROW_H && y < ROW_TOP + (i + 1) * ROW_H) {
        this.#dial(i);
        return 'dial';
      }
    }
    return 'none';
  }

  /** 空格/回车：说完挂机；选号阶段合上簿子。 */
  advance() {
    if (!this.visible) return false;
    if (this.phase === 'talking') {
      this.phase = 'select';
      this.speaker = '';
      this.dialogue = '';
      return true;
    }
    if (this.phase === 'select' && this.ready()) {
      this.close();
      return true;
    }
    return true;
  }

  snapshot() {
    return {
      visible: this.visible,
      phase: this.phase,
      hover: this.hover,
      contacted: [...this.contacted],
      busyHeard: this.busyHeard,
      speaker: this.speaker,
      dialogue: this.dialogue,
      rows: CONTACTS.map((c, i) => ({
        id: c.id,
        name: c.name,
        number: c.number,
        y: ROW_TOP + i * ROW_H,
      })),
      closeButton: { ...CLOSE },
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = ease(this.t / 0.35);
    fill(ctx, `rgba(2, 4, 7, ${0.52 * p})`, 0, 0, 480, 270);
    const lamp = ctx.createRadialGradient(240, 20, 10, 240, 20, 260);
    lamp.addColorStop(0, `rgba(255, 200, 116, ${0.10 * p})`);
    lamp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, 480, 270);

    ctx.save();
    ctx.globalAlpha *= p;

    // 书影与皮封面
    fill(ctx, 'rgba(0, 0, 0, 0.42)', BOOK.x + 6, BOOK.y + 7, BOOK.w, BOOK.h);
    fill(ctx, COVER, BOOK.x - 3, BOOK.y - 3, BOOK.w + 6, BOOK.h + 6);
    fill(ctx, '#1e2b23', BOOK.x, BOOK.y, BOOK.w, BOOK.h);

    // 两页纸
    fill(ctx, PAPER, LEFT.x, LEFT.y, LEFT.w, LEFT.h);
    fill(ctx, PAPER, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h);
    fill(ctx, PAPER_LIGHT, LEFT.x + 1, LEFT.y + 1, LEFT.w - 2, 1);
    fill(ctx, PAPER_LIGHT, RIGHT.x + 1, RIGHT.y + 1, RIGHT.w - 2, 1);
    fill(ctx, PAPER_DARK, LEFT.x, LEFT.y + LEFT.h - 1, LEFT.w, 1);
    fill(ctx, PAPER_DARK, RIGHT.x, RIGHT.y + RIGHT.h - 1, RIGHT.w, 1);

    // 书脊阴影
    fill(ctx, 'rgba(45, 36, 24, 0.28)', 234, LEFT.y - 2, 20, LEFT.h + 4);
    fill(ctx, 'rgba(45, 36, 24, 0.16)', 238, LEFT.y, 4, LEFT.h);

    // 左页：号码
    fill(ctx, RED, LEFT.x + 10, LEFT.y + 8, LEFT.w - 20, 2);
    text(ctx, '北岭电话簿', LEFT.x + 10, LEFT.y + 14, INK);
    text(ctx, '总机 · 小满', LEFT.x + 10, LEFT.y + 32, INK_SOFT, FONT_8);
    text(ctx, '查号', LEFT.x + LEFT.w - 10, LEFT.y + 32, INK_SOFT, FONT_8, 'right');

    for (let i = 0; i < CONTACTS.length; i += 1) {
      const c = CONTACTS[i];
      const y = ROW_TOP + i * ROW_H;
      const hot = this.hover === i && this.phase === 'select';
      if (hot) {
        fill(ctx, 'rgba(143, 47, 39, 0.10)', LEFT.x + 4, y, LEFT.w - 8, ROW_H - 2);
        fill(ctx, RED, LEFT.x + 4, y, 2, ROW_H - 2);
      }
      // 号码签
      fill(ctx, 'rgba(90, 80, 64, 0.18)', LEFT.x + 10, y + 4, 34, 16);
      text(ctx, c.number, LEFT.x + 27, y + 6, INK, FONT_8, 'center');
      text(ctx, c.name, LEFT.x + 52, y + 4, INK);
      if (this.contacted.has(c.id)) {
        text(ctx, '已拨', LEFT.x + LEFT.w - 10, y + 7, 'rgba(143, 47, 39, 0.8)', FONT_8, 'right');
      } else {
        text(ctx, '—', LEFT.x + LEFT.w - 10, y + 7, 'rgba(90, 80, 64, 0.35)', FONT_8, 'right');
      }
    }

    text(ctx, '1 / 2 / 3 或点击', LEFT.x + LEFT.w / 2, LEFT.y + 158, 'rgba(74, 64, 48, 0.55)', FONT_8, 'center');

    // 右页：通话
    fill(ctx, RED, RIGHT.x + 10, RIGHT.y + 8, RIGHT.w - 20, 2);
    text(ctx, this.phase === 'select' ? '听筒' : '通话', RIGHT.x + 10, RIGHT.y + 14, INK);

    if (this.phase === 'select') {
      text(ctx, '拿起听筒，', RIGHT.x + 10, RIGHT.y + 44, INK);
      text(ctx, '拨一个号码。', RIGHT.x + 10, RIGHT.y + 60, INK);
      text(ctx, '问清楚，再决定。', RIGHT.x + 10, RIGHT.y + 96, INK_SOFT, FONT_8);
    } else {
      text(ctx, this.speaker, RIGHT.x + 10, RIGHT.y + 44, RED, FONT_8);
      ctx.font = FONT_8;
      const rows = wrapText(ctx, this.dialogue, RIGHT.w - 24).slice(0, 7);
      for (let i = 0; i < rows.length; i += 1) {
        text(ctx, rows[i], RIGHT.x + 10, RIGHT.y + 58 + i * 12, INK, FONT_8);
      }
      if (this.phase === 'dialing') {
        const blink = Math.sin(this.t * 12) > 0 ? 1 : 0.35;
        text(ctx, '嘟——', RIGHT.x + 10, RIGHT.y + 140, `rgba(90, 80, 64, ${blink})`, FONT_8);
      } else {
        const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
        text(ctx, '点击挂机', RIGHT.x + RIGHT.w - 10, RIGHT.y + 158, `rgba(74, 64, 48, ${pulse})`, FONT_8, 'right');
      }
    }

    // 合上按钮
    const closeHot = this.hoverClose && this.phase === 'select';
    fill(ctx, 'rgba(0, 0, 0, 0.35)', CLOSE.x + 2, CLOSE.y + 3, CLOSE.w, CLOSE.h);
    fill(ctx, closeHot ? '#3d5244' : COVER, CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h);
    fill(ctx, '#4e604f', CLOSE.x, CLOSE.y, CLOSE.w, 1);
    ctx.strokeStyle = closeHot ? 'rgba(230, 200, 140, 0.75)' : 'rgba(190, 210, 180, 0.40)';
    ctx.lineWidth = 1;
    ctx.strokeRect(CLOSE.x + 0.5, CLOSE.y + 0.5, CLOSE.w - 1, CLOSE.h - 1);
    text(ctx, '合上电话簿', CLOSE.x + CLOSE.w / 2, CLOSE.y + 6, '#dfe8d6', FONT_12, 'center');

    ctx.restore();
  }
}
