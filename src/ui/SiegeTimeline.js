// @ts-check

/**
 * 30 天战局总览：只读叠层，不是可玩日。
 * 前 16 天是背景（4 段 × 4 天），后 14 天是游戏里你真正走的日。
 * 点上面的日子看当天一句；← → 换日；Esc / 收起关闭。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER = '#d6cbb0';
const PAPER_DARK = '#c9bd9f';
const INK = '#1d1912';
const INK_SOFT = '#5a5040';
const RED = '#8f2f27';
const BLUE = '#2f4f62';
const AMBER = '#b9813a';

const PANEL = { x: 20, y: 16, w: 440, h: 232 };
const CLOSE_BOX = { x: 392, y: 26, w: 52, h: 14 };
const CELL_W = 11;
const CELL_H = 16;
const CELL_GAP = 2;
const CELL_X0 = 46;
const CELL_Y = 70;
const DETAIL = { x: 28, y: 104, w: 424, h: 122 };
const MAP = { x: 32, y: 110, w: 150, h: 106 };

/** @typedef {{ siegeDay: number, gameDay: number | null, phase: string, text: string }} SiegeEntry */

/** 30 个日条目。1–16 只在这里和电话/旧报里出现；17–30 对应游戏第 1–14 天。 */
export const SIEGE_DAYS = Object.freeze(
  /** @type {SiegeEntry[]} */ ([
    { siegeDay: 1, gameDay: null, phase: '合围', text: '南境合围。三万难民从南门涌入。' },
    { siegeDay: 2, gameDay: null, phase: '合围', text: '临时配给：每人每天四百克。' },
    { siegeDay: 3, gameDay: null, phase: '合围', text: '南门工事没修完，先摆沙袋。' },
    { siegeDay: 4, gameDay: null, phase: '合围', text: '七千守军，要守二十六万人。' },
    { siegeDay: 5, gameDay: null, phase: '炮击', text: '第一次炮击。南门两个连减员。' },
    { siegeDay: 6, gameDay: null, phase: '炮击', text: '商会囤粮，粮价一天三涨。' },
    { siegeDay: 7, gameDay: null, phase: '炮击', text: '首都来电：守住就有援军。' },
    { siegeDay: 8, gameDay: null, phase: '炮击', text: '援军在北线集结，没有日期。' },
    { siegeDay: 9, gameDay: null, phase: '援军', text: '铁路只剩夜间通车。' },
    { siegeDay: 10, gameDay: null, phase: '援军', text: '粮仓的账第一次对不上。' },
    { siegeDay: 11, gameDay: null, phase: '援军', text: '北线援军集结，但不满编。' },
    { siegeDay: 12, gameDay: null, phase: '援军', text: '南境把主攻藏在南线。' },
    { siegeDay: 13, gameDay: null, phase: '断粮', text: '铁路被盯上。夜车开始误点。' },
    { siegeDay: 14, gameDay: null, phase: '断粮', text: '粮仓实数降到十天，报表没改。' },
    { siegeDay: 15, gameDay: null, phase: '断粮', text: '城里第一次出现白旗风声。' },
    { siegeDay: 16, gameDay: null, phase: '断粮', text: '韩廷要一场大捷。援军仍无日期。' },
    { siegeDay: 17, gameDay: 1, phase: '第一幕', text: '头版。第一声炮。' },
    { siegeDay: 18, gameDay: 2, phase: '第一幕', text: '配给令：账面与实数。' },
    { siegeDay: 19, gameDay: 3, phase: '第一幕', text: '南门试探。预备队往哪放？' },
    { siegeDay: 20, gameDay: 4, phase: '第一幕', text: '传单第一次写“自治”。' },
    { siegeDay: 21, gameDay: 5, phase: '第一幕', text: '最后一批煤，给谁？' },
    { siegeDay: 22, gameDay: 6, phase: '第二幕', text: '南门白旗。谈判的门开了一条缝。' },
    { siegeDay: 23, gameDay: 7, phase: '第二幕', text: '两版头版，只能上一版。' },
    { siegeDay: 24, gameDay: 8, phase: '第二幕', text: '条件落到纸上。告诉谁？' },
    { siegeDay: 25, gameDay: 9, phase: '第二幕', text: '旧报被翻出来。全城在问。' },
    { siegeDay: 26, gameDay: 10, phase: '第三幕', text: '医院爆满，药不够。' },
    { siegeDay: 27, gameDay: 11, phase: '第三幕', text: '援军、期限、通牒，一起到。' },
    { siegeDay: 28, gameDay: 12, phase: '第三幕', text: '总攻开始。每条路都要付钱。' },
    { siegeDay: 29, gameDay: 13, phase: '第三幕', text: '最后一夜。电话还能打一次。' },
    { siegeDay: 30, gameDay: 14, phase: '第三幕', text: '解冻。最后一版。' },
  ]),
);

const SEGMENTS = [
  { start: 1, end: 4, label: '合围' },
  { start: 5, end: 8, label: '炮击' },
  { start: 9, end: 12, label: '援军' },
  { start: 13, end: 16, label: '断粮' },
  { start: 17, end: 30, label: '你在城里 17–30' },
];

/** 开局的四句困境：玩家第一天就该知道自己在什么局里。 */
const SITUATION = ['敌军三面合围', '友军北线后撤', '粮煤弹药见底', '北岭是敌后孤城'];

/** 14 个可玩日，每 2 天换一个视角；30 天围城压在这 14 天里走。 */
const VIEWS = [
  { start: 17, end: 18, label: '城防' },
  { start: 19, end: 20, label: '南门' },
  { start: 21, end: 22, label: '城内' },
  { start: 23, end: 24, label: '报馆' },
  { start: 25, end: 26, label: '真相' },
  { start: 27, end: 28, label: '援军' },
  { start: 29, end: 30, label: '全城' },
];

/** @param {number} siegeDay */
function viewFor(siegeDay) {
  return VIEWS.find((view) => siegeDay >= view.start && siegeDay <= view.end)?.label ?? '背景';
}

export class SiegeTimeline {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.current = 17;
    this.selected = 17;
  }

  /** @param {{ currentSiege: number }} opts */
  open({ currentSiege }) {
    this.current = clamp(currentSiege, 1, 30);
    this.selected = this.current;
    this.visible = true;
    this.t = 0;
  }

  close() {
    this.visible = false;
  }

  ready() {
    return this.visible && this.t >= 0.3;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  /** @param {number} delta */
  step(delta) {
    this.selected = clamp(this.selected + delta, 1, 30);
  }

  /** @returns {SiegeEntry} */
  entry() {
    return SIEGE_DAYS[this.selected - 1];
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'close' | 'day' | null}
   */
  clickAt(x, y) {
    if (!this.visible) return null;
    if (inBox(x, y, CLOSE_BOX)) return 'close';
    if (y >= CELL_Y && y <= CELL_Y + CELL_H) {
      for (let i = 0; i < 30; i += 1) {
        const cx = CELL_X0 + i * (CELL_W + CELL_GAP);
        if (x >= cx && x <= cx + CELL_W) {
          this.selected = i + 1;
          return 'day';
        }
      }
    }
    if (x < PANEL.x || x > PANEL.x + PANEL.w || y < PANEL.y || y > PANEL.y + PANEL.h) {
      return 'close';
    }
    return null;
  }

  snapshot() {
    const entry = this.entry();
    return {
      visible: this.visible,
      current: this.current,
      selected: this.selected,
      count: SIEGE_DAYS.length,
      entry: { ...entry },
      view: entry.gameDay ? viewFor(entry.siegeDay) : '背景',
      situation: [...SITUATION],
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = Math.min(1, this.t / 0.3);
    fill(ctx, `rgba(2, 4, 7, ${0.66 * p})`, 0, 0, 480, 270);

    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate(0, (1 - p) * 5);

    // 摊在桌上的旧地图：纸叠 + 折痕
    const { x, y, w, h } = PANEL;
    fill(ctx, 'rgba(0, 0, 0, 0.5)', x + 6, y + 8, w, h);
    fill(ctx, '#a89c7e', x + 3, y + 4, w - 2, h);
    fill(ctx, '#bdb191', x + 1, y + 2, w - 1, h);
    fill(ctx, PAPER, x, y, w, h);
    fill(ctx, '#e5dcc1', x + 2, y + 2, w - 4, 1);
    line(ctx, x + w / 2, y + 4, x + w / 2, y + h - 4, 'rgba(90, 76, 52, 0.10)', 1);
    for (let i = 0; i < 30; i += 1) {
      fill(ctx, 'rgba(105, 88, 61, 0.05)', x + 8 + rand(i) * (w - 16), y + 8 + rand(i + 60) * (h - 16), 1 + rand(i + 90) * 8, 1);
    }

    text(ctx, '战局总览', x + 16, y + 8, INK, FONT_24, 'left');
    text(ctx, '30 天围城 · 14 天可玩', x + w - 72, y + 20, '#7a4c1f', FONT_8, 'right');
    this.drawClose(ctx);

    this.drawTimeline(ctx);
    this.drawDetail(ctx);
    text(ctx, '← → 查看 · Esc 收起', x + 16, y + h - 19, 'rgba(74, 64, 48, 0.62)', FONT_8, 'left');
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawClose(ctx) {
    const b = CLOSE_BOX;
    fill(ctx, 'rgba(143, 47, 39, 0.08)', b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(143, 47, 39, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    text(ctx, '收起 Esc', b.x + b.w / 2, b.y + 3, RED, FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawTimeline(ctx) {
    // 段标签与分段线
    for (const seg of SEGMENTS) {
      const start = seg.start - 1;
      const cx = CELL_X0 + start * (CELL_W + CELL_GAP);
      const span = (seg.end - seg.start + 1) * (CELL_W + CELL_GAP) - CELL_GAP;
      if (seg.start < 17) {
        text(ctx, seg.label, cx + span / 2, CELL_Y - 14, INK_SOFT, FONT_8, 'center');
      }
      line(ctx, cx, CELL_Y - 3, cx + span, CELL_Y - 3, seg.start >= 17 ? 'rgba(185, 129, 58, 0.75)' : 'rgba(90, 80, 64, 0.35)', 1);
    }

    // 14 个可玩日压成 7 个视角，每 2 天换一个地方看这座城。
    for (const view of VIEWS) {
      const start = view.start - 1;
      const cx = CELL_X0 + start * (CELL_W + CELL_GAP);
      const span = (view.end - view.start + 1) * (CELL_W + CELL_GAP) - CELL_GAP;
      const active = this.selected >= view.start && this.selected <= view.end;
      text(ctx, view.label, cx + span / 2, CELL_Y - 14, active ? '#7a4c1f' : 'rgba(90, 80, 64, 0.55)', FONT_8, 'center');
    }

    for (const entry of SIEGE_DAYS) {
      const i = entry.siegeDay - 1;
      const cx = CELL_X0 + i * (CELL_W + CELL_GAP);
      const playable = entry.siegeDay >= 17;
      const selected = entry.siegeDay === this.selected;
      const isCurrent = entry.siegeDay === this.current;

      fill(ctx, selected ? (playable ? '#8a5a24' : '#4d514b') : (playable ? AMBER : '#7d8279'), cx, CELL_Y, CELL_W, CELL_H);
      fill(ctx, 'rgba(255, 255, 255, 0.10)', cx, CELL_Y, CELL_W, 1);
      text(
        ctx,
        String(entry.siegeDay),
        cx + CELL_W / 2,
        CELL_Y + 4,
        selected ? '#f3ecd8' : playable ? '#f3ecd8' : '#17140f',
        FONT_8,
        'center',
      );

      if (isCurrent) {
        ctx.strokeStyle = RED;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, CELL_Y + 0.5, CELL_W - 1, CELL_H - 1);
      } else if (selected) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, CELL_Y + 0.5, CELL_W - 1, CELL_H - 1);
      }
    }

    const entry = this.entry();
    const note = entry.siegeDay === this.current
      ? `今天：围城第 ${this.current} 天`
      : `第 ${entry.siegeDay} 天 · ${entry.phase}`;
    text(ctx, note, CELL_X0, CELL_Y + CELL_H + 4, entry.gameDay ? '#7a4c1f' : INK_SOFT, FONT_8, 'left');
    if (entry.gameDay) {
      text(ctx, `可玩 ${entry.gameDay}/14 · ${viewFor(entry.siegeDay)}`, PANEL.x + PANEL.w - 16, CELL_Y + CELL_H + 4, INK_SOFT, FONT_8, 'right');
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawDetail(ctx) {
    const d = DETAIL;
    fill(ctx, 'rgba(255, 252, 240, 0.30)', d.x, d.y, d.w, d.h);
    ctx.strokeStyle = 'rgba(80, 64, 44, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(d.x + 0.5, d.y + 0.5, d.w - 1, d.h - 1);

    this.drawMiniMap(ctx);

    const entry = this.entry();
    const tx = 194;
    text(
      ctx,
      entry.gameDay
        ? `围城第 ${entry.siegeDay} 天 · ${viewFor(entry.siegeDay)}`
        : `围城第 ${entry.siegeDay} 天`,
      tx,
      d.y + 7,
      INK,
      FONT_12,
      'left',
    );
    const tag = entry.siegeDay === this.current
      ? '今天'
      : entry.gameDay
        ? `可玩第 ${entry.gameDay} 天`
        : '背景';
    text(ctx, tag, d.x + d.w - 12, d.y + 9, entry.gameDay ? '#7a4c1f' : RED, FONT_8, 'right');
    text(
      ctx,
      entry.gameDay
        ? `${viewFor(entry.siegeDay)}视角 · ${entry.phase} · 结果由前面的选择决定`
        : `${entry.phase} · 只在这里和电话里交代`,
      tx,
      d.y + 27,
      INK_SOFT,
      FONT_8,
      'left',
    );
    line(ctx, tx, d.y + 38, d.x + d.w - 12, d.y + 38, 'rgba(80, 64, 44, 0.28)', 1);

    const lines = wrap(ctx, entry.text, d.x + d.w - 12 - tx, FONT_8);
    lines.slice(0, 3).forEach((lineText, i) => {
      text(ctx, lineText, tx, d.y + 45 + i * 11, INK, FONT_8, 'left');
    });

    // 局面先摆清楚：合围、友军后撤、补给见底、敌后孤城。
    line(ctx, tx, d.y + 80, d.x + d.w - 12, d.y + 80, 'rgba(80, 64, 44, 0.22)', 1);
    text(ctx, '局面：敌军三面合围 · 友军北线后撤', tx, d.y + 87, RED, FONT_8, 'left');
    text(ctx, '粮煤弹药见底 · 北岭是敌后孤城', tx, d.y + 100, INK, FONT_8, 'left');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawMiniMap(ctx) {
    const { x, y, w, h } = MAP;
    fill(ctx, PAPER_DARK, x, y, w, h);
    for (let gx = 8; gx < w; gx += 18) line(ctx, x + gx, y + 2, x + gx, y + h - 2, 'rgba(70, 58, 40, 0.08)', 1);
    for (let gy = 8; gy < h; gy += 18) line(ctx, x + 2, y + gy, x + w - 2, y + gy, 'rgba(70, 58, 40, 0.08)', 1);
    ctx.strokeStyle = 'rgba(70, 58, 40, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // 白河
    ctx.strokeStyle = 'rgba(110, 132, 128, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 2);
    ctx.lineTo(x + 14, y + 30);
    ctx.lineTo(x + 7, y + 58);
    ctx.lineTo(x + 13, y + h - 4);
    ctx.stroke();

    // 铁路
    const railY = y + 74;
    line(ctx, x + 2, railY + 12, x + 58, railY - 8, '#3a352a', 1);
    line(ctx, x + 58, railY - 8, x + 112, railY - 12, '#3a352a', 1);
    line(ctx, x + 112, railY - 12, x + w - 3, railY - 20, '#3a352a', 1);
    for (let i = 0; i < 18; i += 1) {
      const rx = x + 6 + i * 7.6;
      const ry = railY + 8 - i * 1.6;
      line(ctx, rx, ry - 2, rx + 1, ry + 2, 'rgba(58, 53, 42, 0.55)', 1);
    }

    // 敌军三面合围：北面留一道缺口，给后撤的友军
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(143, 47, 39, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + 87, y + 57, 40, -0.38, Math.PI + 0.38);
    ctx.stroke();
    ctx.restore();

    // 铁路被切断
    line(ctx, x + 108, y + 58, x + 116, y + 66, RED, 2);
    line(ctx, x + 116, y + 58, x + 108, y + 66, RED, 2);

    // 城
    const cityX = x + 72;
    const cityY = y + 48;
    fill(ctx, '#d8cfb4', cityX, cityY, 30, 18);
    ctx.strokeStyle = INK_SOFT;
    ctx.lineWidth = 1;
    ctx.strokeRect(cityX + 0.5, cityY + 0.5, 29, 17);
    for (let i = 0; i < 5; i += 1) fill(ctx, INK_SOFT, cityX + 3 + i * 6, cityY - 2, 3, 3);
    text(ctx, '敌后', cityX + 15, cityY - 22, RED, FONT_8, 'center');
    text(ctx, '北岭', cityX + 15, cityY - 12, INK, FONT_8, 'center');
    fill(ctx, RED, cityX + 12, cityY + 17, 6, 1);
    text(ctx, '南门', cityX + 2, cityY + 22, INK_SOFT, FONT_8, 'left');

    // 战线：从南往北推，始终压在城门以南
    const progress = Math.min(1, Math.max(0, (this.selected - 1) / 16));
    const frontY = y + 94 - progress * 14;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, frontY + 4);
    for (let i = 0; i < 6; i += 1) {
      ctx.lineTo(x + 12 + i * 24, frontY + (i % 2 === 0 ? -3 : 3));
    }
    ctx.lineTo(x + w - 6, frontY + 2);
    ctx.stroke();

    // 敌军箭头（南）
    for (let i = 0; i < 3; i += 1) {
      const ax = x + 30 + i * 42;
      arrow(ctx, ax, frontY + 10, ax, frontY + 2, RED);
    }
    // 友军北撤：从北线缺口退出去的蓝色虚线
    ctx.save();
    ctx.setLineDash([2, 2]);
    for (let i = 0; i < 2; i += 1) {
      arrow(ctx, x + 100 + i * 14, y + 42, x + 100 + i * 14, y + 16, BLUE);
    }
    ctx.restore();
    text(ctx, '友军后撤', x + 92, y + 2, BLUE, FONT_8, 'left');

    if (this.selected >= 17) {
      // 你在城里
      fill(ctx, AMBER, cityX + 13, cityY + 3, 4, 10);
      fill(ctx, RED, cityX + 17, cityY + 3, 8, 5);
      ctx.strokeStyle = 'rgba(185, 129, 58, 0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cityX - 3.5, cityY - 3.5, 36, 25);
    }
  }
}

/**
 * @param {number} i
 */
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

/** @param {CanvasRenderingContext2D} ctx */
function arrow(ctx, x1, y1, x2, y2, color) {
  line(ctx, x1, y1, x2, y2, color, 1);
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 3 * Math.cos(a - 0.5), y2 - 3 * Math.sin(a - 0.5));
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 3 * Math.cos(a + 0.5), y2 - 3 * Math.sin(a + 0.5));
  ctx.stroke();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {number} maxWidth
 * @param {string} font
 * @returns {string[]}
 */
function wrap(ctx, value, maxWidth, font) {
  ctx.font = font;
  const lines = [];
  let lineText = '';
  for (const ch of Array.from(value)) {
    const next = lineText + ch;
    if (lineText && ctx.measureText(next).width > maxWidth) {
      lines.push(lineText);
      lineText = ch;
    } else {
      lineText = next;
    }
  }
  if (lineText) lines.push(lineText);
  return lines;
}

/**
 * @param {number} v
 * @param {number} min
 * @param {number} max
 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * @param {number} x
 * @param {number} y
 * @param {{ x: number, y: number, w: number, h: number }} box
 */
function inBox(x, y, box) {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}
