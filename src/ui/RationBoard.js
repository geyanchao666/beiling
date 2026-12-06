// @ts-check

/**
 * 第 2 天的桌面配给板：把政策纸 / 煤签拖进签收处，数字实时变，盖章后不可撤回。
 * 它只负责交互与预览；真正改状态仍由 DayScene 调 GameState。
 *
 * 布局：
 *   左：3 张粮政策纸 / 4 张煤去处签
 *   右上：签收处（拖入后停在这里）
 *   右中：今日账（粮/煤天数与阵营变化，跟着拖拽实时更新）
 *   右下：盖章
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d8cfb4';
const PAPER_LIGHT = '#e4dabc';
const PAPER_DARK = '#b9ad8d';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const EMBER = '#8f2f27';
const BRASS = '#a8833f';
const BRASS_LIGHT = '#d8b566';

const BOARD = { x: 18, y: 24, w: 444, h: 220 };
const HEAD = { x: 30, y: 30, w: 420, h: 38 };
const SLIP_X = 30;
const SLIP_W = 258;
const SLIP_H = 32;
const SLIP_GAP = 6;
const SLOT = { x: 306, y: 76, w: 142, h: 58 };
const PREVIEW = { x: 306, y: 140, w: 142, h: 72 };
const STAMP = { x: 318, y: 216, w: 118, h: 24 };

const STAT_LABELS = { trust: '信任', order: '秩序', supply: '物资', truth: '真相' };
const FACTION_LABELS = {
  garrison: '守军',
  workers: '工人',
  relief: '援军',
  press: '报馆',
  capital: '首都',
  council: '商会',
};

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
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
function text(ctx, value, x, y, color, font = FONT_8, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   sub?: string,
 *   effect?: { food?: number, coal?: number, stats?: Record<string, number>, factions?: Record<string, number> },
 * }} BoardOption
 */

export class RationBoard {
  constructor() {
    this.visible = false;
    this.mode = /** @type {'ration'|'coal'} */ ('ration');
    this.t = 0;
    this.day = 1;
    this.time = '05:40';
    this.current = {
      foodDays: 9,
      coalDays: 13,
      stats: { trust: 50, order: 55, supply: 50, truth: 10 },
      factions: {},
    };
    /** @type {BoardOption[]} */
    this.options = [];
    /** @type {((option: BoardOption) => void) | null} */
    this.onPick = null;

    this.selected = '';
    this.hover = '';
    this.dragging = false;
    this.dragId = '';
    this.dragPos = { x: 0, y: 0 };
    this.dragStart = { x: 0, y: 0 };
    this.moved = false;
    this.overSlot = false;

    this.stamping = false;
    this.stampT = 0;
    this.stamped = false;
    this.fired = false;
  }

  /**
   * @param {{
   *   mode: 'ration'|'coal',
   *   day: number,
   *   time: string,
   *   current: { foodDays: number, coalDays: number, stats: Record<string, number>, factions: Record<string, number> },
   *   options: BoardOption[],
   *   onPick: (option: BoardOption) => void,
   * }} opts
   */
  open({ mode, day, time, current, options, onPick }) {
    this.mode = mode;
    this.day = day;
    this.time = time;
    this.current = current;
    this.options = options;
    this.onPick = onPick;
    this.visible = true;
    this.t = 0;
    this.selected = '';
    this.hover = '';
    this.dragging = false;
    this.dragId = '';
    this.overSlot = false;
    this.stamping = false;
    this.stampT = 0;
    this.stamped = false;
    this.fired = false;
  }

  close() {
    this.visible = false;
    this.dragging = false;
    this.stamping = false;
  }

  /** 开板动画结束后才接操作，避免连点直接拖走。 */
  ready() {
    return this.visible && this.t >= 0.35 && !this.stamped;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.stamping) {
      this.stampT += dt;
      if (!this.fired && this.stampT >= 0.24) {
        this.fired = true;
        const option = this.options.find((o) => o.id === this.selected);
        const pick = this.onPick;
        this.visible = false;
        this.stamping = false;
        this.onPick = null;
        if (pick && option) pick(option);
      }
    }
  }

  /** 当前每一张牌在桌面上的位置。 */
  tokens() {
    const top = this.options.length <= 3 ? [78, 116, 154] : [74, 112, 150, 188];
    return this.options.map((option, i) => ({
      id: option.id,
      x: SLIP_X,
      y: top[i] ?? 74,
      w: SLIP_W,
      h: SLIP_H,
    }));
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  tokenAt(x, y) {
    const tokens = this.tokens();
    for (let i = 0; i < tokens.length; i += 1) {
      const t = tokens[i];
      if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return i;
    }
    return -1;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  slotAt(x, y) {
    return x >= SLOT.x && x <= SLOT.x + SLOT.w && y >= SLOT.y && y <= SLOT.y + SLOT.h;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  stampAt(x, y) {
    return x >= STAMP.x && x <= STAMP.x + STAMP.w && y >= STAMP.y && y <= STAMP.y + STAMP.h;
  }

  /**
   * 按下：签收处/盖章直接处理，牌开始拖。
   * @param {{ x: number, y: number }} p
   * @returns {'stamp'|'token'|'none'}
   */
  down(p) {
    if (!this.ready()) return 'none';
    if (this.stampAt(p.x, p.y)) {
      this.confirm();
      return 'stamp';
    }
    const i = this.tokenAt(p.x, p.y);
    if (i >= 0) {
      const option = this.options[i];
      if (!option) return 'none';
      this.dragging = true;
      this.dragId = option.id;
      this.dragPos = { x: p.x, y: p.y };
      this.dragStart = { x: p.x, y: p.y };
      this.moved = false;
      this.hover = option.id;
      return 'token';
    }
    return 'none';
  }

  /** @param {{ x: number, y: number }} p */
  move(p) {
    if (!this.ready()) return;
    this.hover = '';
    if (this.stampAt(p.x, p.y)) this.hover = 'stamp';
    const i = this.tokenAt(p.x, p.y);
    if (i >= 0) this.hover = this.options[i]?.id ?? '';
    if (this.dragging) {
      this.dragPos = { x: p.x, y: p.y };
      if (Math.abs(p.x - this.dragStart.x) + Math.abs(p.y - this.dragStart.y) > 4) this.moved = true;
      this.overSlot = this.slotAt(p.x, p.y);
    }
  }

  /**
   * 松手：落在签收处就选中；原地松手也算点选。
   * @param {{ x: number, y: number }} p
   * @returns {'selected'|'returned'|'none'}
   */
  up(p) {
    if (!this.dragging) return 'none';
    const id = this.dragId;
    const moved = this.moved;
    this.dragging = false;
    this.overSlot = false;
    if (this.slotAt(p.x, p.y)) {
      this.select(id);
      return 'selected';
    }
    if (!moved) {
      this.select(id);
      return 'selected';
    }
    return 'returned';
  }

  /** @param {number} i */
  pick(i) {
    if (!this.ready()) return;
    const option = this.options[i];
    if (option) this.select(option.id);
  }

  /** @param {string} id */
  select(id) {
    if (!this.ready()) return;
    if (!this.options.some((o) => o.id === id)) return;
    this.selected = id;
    this.dragging = false;
    this.overSlot = false;
  }

  /** 盖章：先落印，印到纸面后才回调。 */
  confirm() {
    if (!this.ready() || !this.selected) return;
    this.stamped = true;
    this.stamping = true;
    this.stampT = 0;
  }

  /**
   * @param {string} id
   * @returns {{
   *   id: string,
   *   foodDays: number,
   *   coalDays: number,
   *   deltas: { key: string, label: string, from: number, to: number, delta: number }[],
   * } | null}
   */
  project(id) {
    const option = this.options.find((o) => o.id === id);
    if (!option) return null;
    const effect = option.effect ?? {};
    const deltas = [];
    for (const [key, label] of Object.entries(STAT_LABELS)) {
      const from = this.current.stats?.[key] ?? 0;
      const delta = effect.stats?.[key] ?? 0;
      if (delta !== 0) deltas.push({ key, label, from, to: clamp(from + delta), delta });
    }
    for (const [key, label] of Object.entries(FACTION_LABELS)) {
      const from = this.current.factions?.[key] ?? 0;
      const delta = effect.factions?.[key] ?? 0;
      if (delta !== 0) deltas.push({ key, label, from, to: clamp(from + delta), delta });
    }
    deltas.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    return {
      id,
      foodDays: clamp(this.current.foodDays + (effect.food ?? 0), 0, 99),
      coalDays: clamp(this.current.coalDays + (effect.coal ?? 0), 0, 99),
      deltas: deltas.slice(0, 3),
    };
  }

  /** 拖拽/悬停/选中时显示谁的账。 */
  previewId() {
    if (this.dragging) return this.dragId;
    if (this.selected) return this.selected;
    if (this.hover) return this.hover;
    return '';
  }

  snapshot() {
    const option = this.options.find((o) => o.id === this.selected);
    return {
      visible: this.visible,
      mode: this.mode,
      day: this.day,
      selected: this.selected,
      hover: this.hover,
      dragging: this.dragging,
      dragId: this.dragId,
      overSlot: this.overSlot,
      options: this.options.map((o) => o.id),
      tokens: this.tokens(),
      slot: { ...SLOT },
      stamp: { ...STAMP },
      preview: this.project(this.previewId()),
      canStamp: Boolean(option) && !this.stamped,
      stamping: this.stamping,
      stamped: this.stamped,
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = ease(this.t / 0.35);

    // 压暗办公室，留台灯的一团暖光
    fill(ctx, `rgba(2, 4, 7, ${0.64 * p})`, 0, 0, 480, 270);
    const lamp = ctx.createRadialGradient(150, 26, 8, 150, 26, 250);
    lamp.addColorStop(0, `rgba(255, 200, 116, ${0.11 * p})`);
    lamp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, 480, 270);

    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate(BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2 + (1 - p) * 6);
    const scale = 0.975 + 0.025 * p;
    ctx.scale(scale, scale);
    ctx.translate(-(BOARD.x + BOARD.w / 2), -(BOARD.y + BOARD.h / 2));

    this.drawDesk(ctx);
    this.drawHeader(ctx);
    this.drawSlot(ctx);
    this.drawPreview(ctx);
    this.drawStamp(ctx);
    this.drawTokens(ctx);
    if (this.dragging) this.drawDragged(ctx);
    if (this.stamping) this.drawSeal(ctx);

    ctx.restore();

    const pulse = 0.5 + Math.sin(this.t * 3) * 0.22;
    text(
      ctx,
      this.mode === 'ration'
        ? '拖一张政策纸到签收处 · 1/2/3 点选 · 盖章后不可撤回'
        : '拖一张煤签给去处 · 1/2/3/4 点选 · 盖章后不可撤回',
      240,
      250,
      `rgba(232, 223, 200, ${pulse * p})`,
      FONT_8,
      'center',
    );
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawDesk(ctx) {
    const { x, y, w, h } = BOARD;
    fill(ctx, 'rgba(0, 0, 0, 0.50)', x + 8, y + 10, w, h);
    fill(ctx, 'rgba(0, 0, 0, 0.26)', x + 16, y + 16, w, h);

    // 皮边 + 深绿呢面
    fill(ctx, '#2c1c12', x - 4, y - 4, w + 8, h + 8);
    fill(ctx, '#4a2e1c', x - 4, y - 4, w + 8, 1);
    fill(ctx, '#1a0f08', x - 4, y + h + 3, w + 8, 1);
    fill(ctx, '#202a24', x, y, w, h);
    fill(ctx, 'rgba(255, 255, 255, 0.035)', x, y, w, 1);
    fill(ctx, 'rgba(0, 0, 0, 0.22)', x, y + h - 2, w, 2);

    // 呢面纤维
    for (let i = 0; i < 90; i += 1) {
      const nx = x + 4 + rand(i) * (w - 8);
      const ny = y + 4 + rand(i + 200) * (h - 8);
      fill(ctx, rand(i + 40) > 0.5 ? 'rgba(255, 255, 255, 0.025)' : 'rgba(0, 0, 0, 0.06)', nx, ny, 1, 1);
    }

    // 缝线
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(190, 160, 96, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
    ctx.restore();

    // 铜角钉
    for (const [cx, cy] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
      fill(ctx, '#6f5525', cx - 2, cy - 2, 4, 4);
      fill(ctx, BRASS_LIGHT, cx - 1, cy - 1, 2, 2);
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawHeader(ctx) {
    const { x, y, w, h } = HEAD;
    fill(ctx, 'rgba(0, 0, 0, 0.28)', x + 2, y + 3, w, h);
    fill(ctx, PAPER, x, y, w, h);
    fill(ctx, PAPER_LIGHT, x + 1, y + 1, w - 2, 1);
    fill(ctx, PAPER_DARK, x, y + h - 1, w, 1);

    text(ctx, this.mode === 'ration' ? '北岭城防委员会 · 配给令' : '北岭城防委员会 · 煤调拨', x + 8, y + 5, INK, FONT_12);
    text(ctx, `第 ${this.day} 天 · ${this.time}`, x + w - 8, y + 7, INK_SOFT, FONT_8, 'right');

    fill(ctx, EMBER, x + 8, y + 19, w - 16, 1);
    text(
      ctx,
      this.mode === 'ration'
        ? '粮只够几天。今天公布哪一版？'
        : '最后一批煤。给谁，谁就能撑过这一夜。',
      x + 8,
      y + 23,
      INK,
      FONT_8,
    );
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawSlot(ctx) {
    const { x, y, w, h } = SLOT;
    const hot = this.dragging && this.overSlot;

    // 凹槽
    fill(ctx, 'rgba(0, 0, 0, 0.42)', x + 2, y + 3, w, h);
    fill(ctx, '#16120c', x, y, w, h);
    fill(ctx, 'rgba(0, 0, 0, 0.35)', x, y, w, 3);
    fill(ctx, 'rgba(0, 0, 0, 0.35)', x, y, 3, h);

    // 铜边
    ctx.strokeStyle = hot ? EMBER : 'rgba(168, 131, 63, 0.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = hot ? 'rgba(210, 120, 92, 0.85)' : 'rgba(216, 181, 102, 0.28)';
    ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    ctx.restore();

    if (hot) {
      const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w / 2);
      glow.addColorStop(0, 'rgba(180, 74, 48, 0.18)');
      glow.addColorStop(1, 'rgba(180, 74, 48, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x, y, w, h);
    }

    const option = this.options.find((o) => o.id === this.selected);
    if (!option) {
      text(ctx, '签收处', x + w / 2, y + 8, hot ? '#e0a06a' : 'rgba(216, 181, 102, 0.55)', FONT_8, 'center');
      text(
        ctx,
        this.dragging ? '松手放在这里' : '把纸拖到这里',
        x + w / 2,
        y + h / 2 - 1,
        hot ? '#e8c08a' : 'rgba(200, 190, 160, 0.34)',
        FONT_8,
        'center',
      );
      return;
    }

    // 选中的纸缩小后压在槽里
    const sw = w - 14;
    const sh = h - 20;
    const sx = x + 7;
    const sy = y + 12;
    fill(ctx, 'rgba(0, 0, 0, 0.35)', sx + 2, sy + 2, sw, sh);
    fill(ctx, PAPER_LIGHT, sx, sy, sw, sh);
    fill(ctx, PAPER_DARK, sx, sy + sh - 1, sw, 1);
    text(ctx, option.label, sx + 6, sy + 4, INK, FONT_12);
    const preview = this.project(option.id);
    if (preview) {
      text(ctx, this.summary(preview), sx + 6, sy + 20, INK_SOFT, FONT_8);
    }
    fill(ctx, 'rgba(143, 47, 39, 0.65)', sx, sy, 2, sh);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawPreview(ctx) {
    const { x, y, w, h } = PREVIEW;
    fill(ctx, 'rgba(0, 0, 0, 0.30)', x + 2, y + 3, w, h);
    fill(ctx, PAPER, x, y, w, h);
    fill(ctx, PAPER_LIGHT, x + 1, y + 1, w - 2, 1);
    fill(ctx, PAPER_DARK, x, y + h - 1, w, 1);
    fill(ctx, EMBER, x + 6, y + 12, w - 12, 1);

    text(ctx, '今日账', x + 6, y + 2, INK, FONT_8);
    const previewId = this.previewId();
    const state = previewId && previewId !== this.selected ? '正在看' : this.selected ? '已落纸' : '预览';
    text(ctx, state, x + w - 6, y + 2, INK_SOFT, FONT_8, 'right');

    const preview = this.project(previewId);
    if (!preview) {
      text(ctx, '把一张纸放到签收处，', x + 8, y + 20, INK_SOFT, FONT_8);
      text(ctx, '数字会跟着变。', x + 8, y + 32, INK_SOFT, FONT_8);
      text(ctx, '盖章之后不能再改。', x + 8, y + 50, 'rgba(90, 80, 64, 0.72)', FONT_8);
      return;
    }

    this.drawNumberRow(ctx, '粮', this.current.foodDays, preview.foodDays, '天', x + 7, y + 16);
    this.drawNumberRow(ctx, '煤', this.current.coalDays, preview.coalDays, '天', x + 7, y + 28);
    line(ctx, x + 6, y + 41, x + w - 6, y + 41, 'rgba(80, 68, 48, 0.28)', 1);

    if (!preview.deltas.length) {
      text(ctx, '阵营不变', x + 8, y + 46, INK_SOFT, FONT_8);
      return;
    }
    for (let i = 0; i < preview.deltas.length; i += 1) {
      const d = preview.deltas[i];
      const dy = y + 45 + i * 9;
      text(ctx, d.label, x + 8, dy, INK_SOFT, FONT_8);
      const color = d.delta > 0 ? '#5f6f3a' : EMBER;
      text(ctx, `${d.from}→${d.to}`, x + w - 8, dy, color, FONT_8, 'right');
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} label
   * @param {number} from
   * @param {number} to
   * @param {string} unit
   * @param {number} x
   * @param {number} y
   */
  drawNumberRow(ctx, label, from, to, unit, x, y) {
    text(ctx, label, x, y, INK, FONT_8);
    text(ctx, String(from), x + 18, y, INK_SOFT, FONT_8);
    text(ctx, '→', x + 32, y, INK_SOFT, FONT_8);
    const color = to > from ? '#5f6f3a' : to < from ? EMBER : INK;
    text(ctx, String(to), x + 44, y, color, FONT_8);
    text(ctx, unit, x + 58, y, INK_SOFT, FONT_8);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawStamp(ctx) {
    const { x, y, w, h } = STAMP;
    const enabled = Boolean(this.selected) && !this.stamped;
    const hot = enabled && this.hover === 'stamp';

    ctx.save();
    ctx.globalAlpha *= enabled ? 1 : 0.4;

    fill(ctx, 'rgba(0, 0, 0, 0.35)', x + 2, y + 3, w, h);
    fill(ctx, hot ? '#7a2a22' : '#5c211b', x, y, w, h);
    fill(ctx, '#8f3a2e', x, y, w, 1);
    fill(ctx, '#3a130f', x, y + h - 1, w, 1);
    ctx.strokeStyle = 'rgba(216, 181, 102, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // 圆印
    const cx = x + 15;
    const cy = y + h / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230, 190, 120, 0.8)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230, 190, 120, 0.45)';
    ctx.stroke();
    text(ctx, '印', cx, cy - 6, 'rgba(240, 206, 150, 0.9)', FONT_8, 'center');

    const label = this.stamped ? '已盖章' : enabled ? '盖章确认' : '先放一张纸';
    text(ctx, label, x + 30, y + 8, enabled ? '#f0dfb8' : '#c9b48c', FONT_12);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawTokens(ctx) {
    const tokens = this.tokens();
    for (let i = 0; i < tokens.length; i += 1) {
      const t = tokens[i];
      const option = this.options[i];
      if (!option) continue;
      const isSelected = this.selected === option.id;
      const isHover = this.hover === option.id && !this.dragging;
      const isDragged = this.dragging && this.dragId === option.id;

      if (isDragged || isSelected) {
        // 纸已经拿走了，原位只留一个空纸影
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = isSelected ? 'rgba(216, 207, 180, 0.32)' : 'rgba(216, 207, 180, 0.24)';
        ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
        ctx.restore();
        continue;
      }

      this.drawSlip(ctx, option, t.x, t.y + (isHover ? -1 : 0), t.w, t.h, {
        selected: isSelected,
        hover: isHover,
        index: i + 1,
        coal: this.mode === 'coal',
      });
    }
  }

  /** 盖章落下的红印：从大到小压实，随即进入后果画面。 @param {CanvasRenderingContext2D} ctx */
  drawSeal(ctx) {
    const p = ease(this.stampT / 0.2);
    const cx = SLOT.x + SLOT.w / 2;
    const cy = SLOT.y + SLOT.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.10);
    const scale = 1.45 - 0.45 * p;
    ctx.scale(scale, scale);
    ctx.globalAlpha *= 0.35 + 0.55 * p;
    ctx.strokeStyle = '#b33a2c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '已签', 0, -6, '#b33a2c', FONT_12, 'center');
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawDragged(ctx) {
    const option = this.options.find((o) => o.id === this.dragId);
    if (!option) return;
    // 拖起来时缩成一张小纸，别盖住签收处和今日账
    const w = 200;
    const h = 28;
    const x = this.dragPos.x - w / 2;
    const y = this.dragPos.y - h / 2;
    ctx.save();
    ctx.globalAlpha *= 0.92;
    fill(ctx, 'rgba(0, 0, 0, 0.40)', x + 3, y + 4, w, h);
    this.drawSlip(ctx, option, x, y, w, h, {
      selected: false,
      hover: true,
      index: this.options.indexOf(option) + 1,
      coal: this.mode === 'coal',
    });
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {BoardOption} option
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {{ selected: boolean, hover: boolean, index: number, coal: boolean }} state
   */
  drawSlip(ctx, option, x, y, w, h, state) {
    // 纸影
    fill(ctx, 'rgba(0, 0, 0, 0.32)', x + 2, y + 3, w, h);
    fill(ctx, state.hover || state.selected ? PAPER_LIGHT : PAPER, x, y, w, h);
    fill(ctx, 'rgba(255, 255, 255, 0.18)', x + 1, y + 1, w - 2, 1);
    fill(ctx, PAPER_DARK, x, y + h - 1, w, 1);

    // 纸边：一条压暗的毛边，几个小缺口
    fill(ctx, 'rgba(120, 108, 84, 0.30)', x + w - 2, y + 1, 2, h - 2);
    for (let i = 0; i < 4; i += 1) {
      fill(ctx, '#202a24', x + w - 2, y + 4 + i * 7, 2, 2);
    }

    // 左侧编号签
    fill(ctx, state.selected ? '#7a2a22' : '#8f2f27', x, y, 18, h);
    fill(ctx, 'rgba(255, 255, 255, 0.14)', x, y, 18, 1);
    text(ctx, String(state.index), x + 9, y + h / 2 - 6, '#f0dfb8', FONT_12, 'center');
    fill(ctx, 'rgba(80, 60, 40, 0.35)', x + 18, y, 1, h);

    text(ctx, option.label, x + 24, y + 2, INK, FONT_12);

    const effect = option.effect ?? {};
    const hint = effect.food != null ? `粮 ${signed(effect.food)}` : effect.coal != null ? `煤 ${signed(effect.coal)}` : '';
    if (hint) text(ctx, hint, x + w - 8, y + 3, state.coal ? EMBER : INK_SOFT, FONT_8, 'right');

    if (option.sub) text(ctx, option.sub, x + 24, y + 17, INK_SOFT, FONT_8);

    if (state.coal) {
      // 煤签上的两个煤块
      fill(ctx, '#2b2622', x + w - 18, y + 18, 5, 5);
      fill(ctx, '#3d3630', x + w - 13, y + 20, 4, 4);
      fill(ctx, 'rgba(255, 255, 255, 0.18)', x + w - 17, y + 18, 2, 1);
    }

    if (state.selected) {
      fill(ctx, 'rgba(143, 47, 39, 0.10)', x, y, w, h);
      fill(ctx, EMBER, x + w - 2, y, 2, h);
    }

    // 纸纹
    for (let i = 0; i < 5; i += 1) {
      fill(ctx, 'rgba(105, 88, 61, 0.05)', x + 22 + rand(i + state.index * 11) * (w - 34), y + 4 + rand(i + 70) * (h - 8), 1 + rand(i + 33) * 6, 1);
    }
  }

  /**
   * @param {{ foodDays: number, coalDays: number, deltas: { delta: number }[] }} preview
   */
  summary(preview) {
    const parts = [`粮 ${preview.foodDays}`, `煤 ${preview.coalDays}`];
    return parts.join(' · ');
  }
}

/** @param {number} n */
function signed(n) {
  return n > 0 ? `+${n}` : String(n);
}
