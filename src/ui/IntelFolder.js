// @ts-check

import { wrapText } from './text.js';

/**
 * 桌面上的情报夹：皮革夹 + 每日简报 + 盖章调查文件 + 侦察照片。
 * 不是全屏弹窗：翻开后压在桌面上，台灯暖光从左下打上来，右侧能看到窗的冷边。
 *
 * 页面：0 简报 / 1 调查第一页 / 2 调查第二页 / 3 照片。
 * 页签：简报 / 调查 / 照片；Esc 或右下“合上”关闭。
 */

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const FOLDER = Object.freeze({ x: 32, y: 20, w: 416, h: 238 });
const PAPER = Object.freeze({ x: 52, y: 34, w: 372, h: 196 });
const TAB_W = 34;
const TAB_H = 26;
const TAB_X = 436;
const TABS = Object.freeze([
  { label: '简报', y: 52 },
  { label: '调查', y: 86 },
  { label: '照片', y: 120 },
]);
const TAB_START = Object.freeze([0, 1, 3]);
const CLOSE = Object.freeze({ x: 350, y: 236, w: 92, h: 18 });

const OPEN_DUR = 0.42;
const PAGE_DUR = 0.16;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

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
 * @param {{x:number,y:number}[]} points
 * @param {string | CanvasGradient} color
 */
function poly(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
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
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
  ctx.textAlign = 'left';
}

/**
 * 逐行折行；返回画完后的 y。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string[]} lines
 * @param {number} x
 * @param {number} y
 * @param {number} maxW
 * @param {string} color
 * @param {number} lineH
 * @returns {number}
 */
function paragraphs(ctx, lines, x, y, maxW, color, lineH = 9) {
  ctx.font = FONT_8;
  let yy = y;
  for (const line of lines) {
    const rows = wrapText(ctx, line, maxW);
    for (const row of rows) {
      text(ctx, row, x, yy, color, FONT_8);
      yy += lineH;
    }
  }
  return yy;
}

/**
 * 红色“密”章：双线框 + 斜着盖。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {string} label
 * @param {number} [angle]
 */
function stamp(ctx, x, y, label, angle = -0.12) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(138, 45, 38, 0.78)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-13, -10, 26, 20);
  ctx.strokeRect(-11, -8, 22, 16);
  text(ctx, label, 0, 5, 'rgba(138, 45, 38, 0.9)', FONT_12, 'center');
  ctx.restore();
}

export class IntelFolder {
  constructor() {
    this.visible = false;
    this.day = 0;
    /** @type {any} */
    this.data = null;
    /** @type {any[]} */
    this.pages = [];
    this.page = 0;
    this.pageCount = 0;
    this.t = 0;
    this.pageT = 1;
    this.openT = 0;
    this.hoverTab = -1;
    this.hoverClose = false;
    /** @type {((() => void) | null)} */
    this.onDone = null;
    /** @type {string[]} */
    this.echoLines = [];
    this.echoLabel = '';
    /** @type {{ label: string, text: string } | null} */
    this.secrecy = null;
  }

  /**
   * @param {{
   *   day: number,
   *   data: any,
   *   images?: Record<string, HTMLImageElement>,
   *   echoLines?: string[],
   *   echoLabel?: string,
   *   secrecyText?: string | null,
   *   secrecyLabel?: string,
   *   startPage?: number,
   *   onDone?: (() => void) | null,
   * }} options
   */
  open({
    day, data, images = {}, echoLines = [], echoLabel,
    secrecyText = null, secrecyLabel, startPage = 0, onDone = null,
  }) {
    this.day = day;
    this.data = data;
    this.echoLines = echoLines;
    this.echoLabel = echoLabel ?? data.echoes?.[0]?.label ?? '昨日头版';
    this.onDone = onDone;
    const secrecy = secrecyText
      ? { label: secrecyLabel ?? data.briefing.secrecy?.label ?? '知情', text: secrecyText }
      : data.briefing.secrecy ?? null;
    this.secrecy = secrecy;
    this.pages = [
      {
        kind: 'briefing',
        header: data.briefing.header,
        subheader: data.briefing.subheader,
        stamp: data.briefing.stamp,
        sections: data.briefing.sections,
        secrecy,
      },
      { kind: 'file', file: data.file, page: data.file.pages[0], index: 0 },
      { kind: 'file', file: data.file, page: data.file.pages[1], index: 1 },
      {
        kind: 'photo',
        photo: data.file.photo,
        image: images[data.file.photo.key] ?? null,
      },
    ];
    this.pageCount = this.pages.length;
    this.page = Math.max(0, Math.min(this.pageCount - 1, startPage));
    this.visible = true;
    this.t = 0;
    this.openT = 0;
    this.pageT = 1;
    this.hoverTab = -1;
    this.hoverClose = false;
  }

  close() {
    if (!this.visible) return;
    this.visible = false;
    const done = this.onDone;
    this.onDone = null;
    if (done) done();
  }

  ready() {
    return this.visible && this.openT >= 0.3;
  }

  get tab() {
    if (this.page === 0) return 0;
    if (this.page <= 2) return 1;
    return 2;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.openT < 1) this.openT = Math.min(1, this.openT + dt / OPEN_DUR);
    if (this.pageT < 1) this.pageT = Math.min(1, this.pageT + dt / PAGE_DUR);
  }

  /** @param {number} page */
  setPage(page) {
    this.page = Math.max(0, Math.min(this.pageCount - 1, page));
    this.pageT = 0;
  }

  /** 空格/点击纸面：翻页；最后一页合上。 */
  advance() {
    if (!this.ready()) return false;
    if (this.page < this.pageCount - 1) {
      this.setPage(this.page + 1);
      return true;
    }
    this.close();
    return true;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'none'|'tab'|'page'|'close'}
   */
  click(x, y) {
    if (!this.visible || !this.ready()) return 'none';
    if (x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h) {
      this.close();
      return 'close';
    }
    for (let i = 0; i < TABS.length; i += 1) {
      const t = TABS[i];
      if (x >= TAB_X - 6 && x <= TAB_X + TAB_W && y >= t.y && y <= t.y + TAB_H) {
        this.setPage(TAB_START[i]);
        return 'tab';
      }
    }
    if (x >= PAPER.x && x <= PAPER.x + PAPER.w && y >= PAPER.y && y <= PAPER.y + PAPER.h) {
      if (this.page < this.pageCount - 1) {
        this.setPage(this.page + 1);
        return 'page';
      }
    }
    return 'none';
  }

  /** @param {number} x @param {number} y */
  setHover(x, y) {
    this.hoverTab = -1;
    this.hoverClose = false;
    if (!this.visible) return;
    for (let i = 0; i < TABS.length; i += 1) {
      const t = TABS[i];
      if (x >= TAB_X - 6 && x <= TAB_X + TAB_W && y >= t.y && y <= t.y + TAB_H) {
        this.hoverTab = i;
        return;
      }
    }
    this.hoverClose = x >= CLOSE.x && x <= CLOSE.x + CLOSE.w && y >= CLOSE.y && y <= CLOSE.y + CLOSE.h;
  }

  snapshot() {
    const page = this.pages[this.page] ?? null;
    return {
      visible: this.visible,
      day: this.day,
      page: this.page,
      pageCount: this.pageCount,
      tab: this.tab,
      ready: this.ready(),
      kind: page?.kind ?? null,
      title:
        page?.kind === 'briefing'
          ? page.header
          : page?.kind === 'file'
            ? page.file.title
            : page?.kind === 'photo'
              ? page.photo.label
              : '',
      sections: page?.kind === 'briefing' ? page.sections.map((s) => s.id) : [],
      photoKey: page?.kind === 'photo' ? page.photo.key : null,
      photoLoaded: page?.kind === 'photo' ? Boolean(page.image) : null,
      echo: this.echoLines.length,
      echoLabel: this.echoLabel,
      echoText: this.echoLines[0] ?? '',
      secrecy: page?.kind === 'briefing' ? page.secrecy?.text ?? '' : null,
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const ease = easeOutCubic(clamp01(this.openT));
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * ease;
    ctx.translate(0, (1 - ease) * 16);
    this.#drawShadow(ctx);
    this.#drawFolder(ctx);
    this.#drawPaper(ctx);
    this.#drawTabs(ctx);
    this.#drawClose(ctx);
    this.#drawPage(ctx, clamp01(this.pageT));
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawShadow(ctx) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 8, FOLDER.y + FOLDER.h - 2);
    ctx.lineTo(FOLDER.x + FOLDER.w + 4, FOLDER.y + FOLDER.h - 2);
    ctx.lineTo(FOLDER.x + FOLDER.w - 4, FOLDER.y + FOLDER.h + 8);
    ctx.lineTo(FOLDER.x + 18, FOLDER.y + FOLDER.h + 8);
    ctx.closePath();
    ctx.fill();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawFolder(ctx) {
    // 皮壳外轮廓：上缘略内收，像摊在桌上的一只旧皮夹。
    const outer = [
      { x: FOLDER.x + 18, y: FOLDER.y },
      { x: FOLDER.x + FOLDER.w - 18, y: FOLDER.y },
      { x: FOLDER.x + FOLDER.w, y: FOLDER.y + FOLDER.h },
      { x: FOLDER.x, y: FOLDER.y + FOLDER.h },
    ];
    const leather = ctx.createLinearGradient(0, FOLDER.y, 0, FOLDER.y + FOLDER.h);
    leather.addColorStop(0, '#252b21');
    leather.addColorStop(0.45, '#303729');
    leather.addColorStop(1, '#1c2119');
    poly(ctx, outer, leather);

    // 压边、缝线
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(outer[0].x, outer[0].y);
    for (let i = 1; i < outer.length; i += 1) ctx.lineTo(outer[i].x, outer[i].y);
    ctx.closePath();
    ctx.clip();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = 'rgba(196, 164, 108, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(FOLDER.x + 8, FOLDER.y + 7, FOLDER.w - 16, FOLDER.h - 14);
    ctx.setLineDash([]);

    // 皮革细纹
    for (let i = 0; i < 14; i += 1) {
      const y = FOLDER.y + 10 + i * 16;
      ctx.strokeStyle = `rgba(120, 102, 70, ${0.035 + (i % 3) * 0.012})`;
      ctx.beginPath();
      ctx.moveTo(FOLDER.x + 4, y);
      ctx.bezierCurveTo(FOLDER.x + 120, y + 2, FOLDER.x + 300, y - 2, FOLDER.x + FOLDER.w - 4, y + 1);
      ctx.stroke();
    }

    // 台灯暖边 / 窗冷边
    ctx.strokeStyle = 'rgba(255, 201, 126, 0.22)';
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 20, FOLDER.y + 2);
    ctx.lineTo(FOLDER.x + 6, FOLDER.y + FOLDER.h - 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 190, 210, 0.16)';
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + FOLDER.w - 20, FOLDER.y + 2);
    ctx.lineTo(FOLDER.x + FOLDER.w - 6, FOLDER.y + FOLDER.h - 2);
    ctx.stroke();
    ctx.restore();

    // 黄铜包角
    const brass = '#b3945c';
    const brassHi = '#e0c58a';
    poly(ctx, [
      { x: FOLDER.x + 6, y: FOLDER.y + FOLDER.h - 18 },
      { x: FOLDER.x + 6, y: FOLDER.y + FOLDER.h - 2 },
      { x: FOLDER.x + 22, y: FOLDER.y + FOLDER.h - 2 },
    ], brass);
    fill(ctx, brassHi, FOLDER.x + 8, FOLDER.y + FOLDER.h - 16, 1, 10);
    poly(ctx, [
      { x: FOLDER.x + FOLDER.w - 6, y: FOLDER.y + FOLDER.h - 18 },
      { x: FOLDER.x + FOLDER.w - 6, y: FOLDER.y + FOLDER.h - 2 },
      { x: FOLDER.x + FOLDER.w - 22, y: FOLDER.y + FOLDER.h - 2 },
    ], brass);
    fill(ctx, brassHi, FOLDER.x + FOLDER.w - 9, FOLDER.y + FOLDER.h - 16, 1, 10);

    // 红绳：打开时从中间散到两侧。
    const slack = 3 + (1 - clamp01(this.openT)) * 5;
    ctx.strokeStyle = 'rgba(132, 43, 38, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 20, FOLDER.y + 9);
    ctx.quadraticCurveTo(FOLDER.x + 120, FOLDER.y + 3 + slack, FOLDER.x + 208, FOLDER.y + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 208, FOLDER.y + 10);
    ctx.quadraticCurveTo(FOLDER.x + 300, FOLDER.y + 3 + slack, FOLDER.x + FOLDER.w - 20, FOLDER.y + 9);
    ctx.stroke();
    ctx.fillStyle = 'rgba(160, 56, 46, 0.85)';
    ctx.beginPath();
    ctx.arc(FOLDER.x + 208, FOLDER.y + 10, 2, 0, Math.PI * 2);
    ctx.fill();

    // 内衬的暗边，给纸留一圈阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(PAPER.x - 4, PAPER.y - 3, PAPER.w + 8, PAPER.h + 8);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawPaper(ctx) {
    const paper = ctx.createLinearGradient(0, PAPER.y, 0, PAPER.y + PAPER.h);
    paper.addColorStop(0, '#e4d9bc');
    paper.addColorStop(0.55, '#d8ccad');
    paper.addColorStop(1, '#c9bc9d');
    fill(ctx, paper, PAPER.x, PAPER.y, PAPER.w, PAPER.h);
    fill(ctx, 'rgba(255, 246, 220, 0.5)', PAPER.x + 1, PAPER.y + 1, PAPER.w - 2, 1);
    fill(ctx, 'rgba(120, 103, 78, 0.55)', PAPER.x + 1, PAPER.y + PAPER.h - 1, PAPER.w - 2, 1);

    // 纸纤维
    for (let i = 0; i < 18; i += 1) {
      const y = PAPER.y + 8 + i * 10;
      ctx.strokeStyle = `rgba(120, 103, 78, ${0.03 + (i % 4) * 0.01})`;
      ctx.beginPath();
      ctx.moveTo(PAPER.x + 6, y);
      ctx.lineTo(PAPER.x + PAPER.w - 6, y + (i % 2 ? 1 : 0));
      ctx.stroke();
    }

    // 纸夹：夹在纸的左侧边缘，不压标题。
    ctx.strokeStyle = 'rgba(86, 92, 92, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(PAPER.x - 4, PAPER.y + 54, 4, 8, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190, 198, 196, 0.7)';
    ctx.beginPath();
    ctx.ellipse(PAPER.x - 4, PAPER.y + 54, 2, 6, 0.3, 0, Math.PI * 2);
    ctx.stroke();

    // 折痕
    ctx.strokeStyle = 'rgba(110, 94, 70, 0.14)';
    ctx.beginPath();
    ctx.moveTo(PAPER.x + 238, PAPER.y + 2);
    ctx.lineTo(PAPER.x + 238, PAPER.y + PAPER.h - 2);
    ctx.stroke();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawTabs(ctx) {
    for (let i = 0; i < TABS.length; i += 1) {
      const t = TABS[i];
      const active = this.tab === i;
      const hover = this.hoverTab === i;
      const x = TAB_X - (active ? 5 : 0) - (hover && !active ? 2 : 0);
      fill(ctx, 'rgba(0, 0, 0, 0.35)', x + 2, t.y + 2, TAB_W, TAB_H);
      fill(ctx, active ? '#8e6f3e' : '#333a2c', x, t.y, TAB_W, TAB_H);
      fill(ctx, active ? '#c9a05a' : '#4a5242', x, t.y, TAB_W, 1);
      fill(ctx, 'rgba(0, 0, 0, 0.35)', x, t.y + TAB_H - 1, TAB_W, 1);
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = active ? 'rgba(235, 210, 160, 0.5)' : 'rgba(196, 164, 108, 0.22)';
      ctx.strokeRect(x + 3, t.y + 3, TAB_W - 6, TAB_H - 6);
      ctx.setLineDash([]);
      text(ctx, t.label, x + TAB_W / 2, t.y + 17, active ? '#241d12' : '#d8ccb0', FONT_8, 'center');
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawClose(ctx) {
    const hover = this.hoverClose;
    fill(ctx, 'rgba(0, 0, 0, 0.3)', CLOSE.x + 1, CLOSE.y + 2, CLOSE.w, CLOSE.h);
    fill(ctx, hover ? '#4c4433' : '#343a2c', CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h);
    fill(ctx, 'rgba(196, 164, 108, 0.3)', CLOSE.x, CLOSE.y, CLOSE.w, 1);
    // 红绳圈
    ctx.strokeStyle = 'rgba(150, 50, 42, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CLOSE.x + 10, CLOSE.y + 9, 4, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '合上 · Esc', CLOSE.x + 20, CLOSE.y + 13, hover ? '#f0dfb4' : '#d8ccb0', FONT_8);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} pageT
   */
  #drawPage(ctx, pageT) {
    const page = this.pages[this.page];
    if (!page) return;
    const slide = (1 - pageT) * 10;
    ctx.save();
    ctx.globalAlpha *= 0.35 + 0.65 * pageT;
    ctx.translate(slide, 0);
    ctx.beginPath();
    ctx.rect(PAPER.x + 3, PAPER.y + 3, PAPER.w - 6, PAPER.h - 6);
    ctx.clip();
    if (page.kind === 'briefing') {
      this.#drawBriefing(ctx, page);
      ctx.restore();
      this.#drawEchoNote(ctx);
    } else {
      if (page.kind === 'file') this.#drawFile(ctx, page);
      else this.#drawPhoto(ctx, page);
      ctx.restore();
    }
    this.#drawPageNumber(ctx, page.kind === 'photo' ? 'right' : 'left');
  }

  /** 昨日头版回响：夹在皮夹下沿的一张红笔便条。 */
  #drawEchoNote(ctx) {
    if (!this.echoLines.length) return;
    const x = PAPER.x + 16;
    const y = PAPER.y + PAPER.h - 2;
    const w = 268;
    const h = 30;
    fill(ctx, 'rgba(0, 0, 0, 0.4)', x + 1, y + 2, w, h);
    fill(ctx, '#cfc1a2', x, y, w, h);
    fill(ctx, '#e4d9bc', x + 1, y + 1, w - 2, h - 2);
    fill(ctx, 'rgba(255, 246, 220, 0.5)', x + 1, y + 1, w - 2, 1);
    fill(ctx, 'rgba(143, 50, 42, 0.75)', x + 4, y + 4, 2, 2);
    text(ctx, this.echoLabel, x + 9, y + 9, 'rgba(143, 50, 42, 0.95)', FONT_8);
    fill(ctx, 'rgba(143, 50, 42, 0.35)', x + 9, y + 10, 28, 1);
    ctx.font = FONT_8;
    let yy = y + 19;
    for (const line of this.echoLines) {
      for (const row of wrapText(ctx, line, w - 16)) {
        if (yy > y + h - 3) break;
        text(ctx, row, x + 9, yy, 'rgba(91, 49, 40, 0.95)', FONT_8);
        yy += 8;
      }
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {'left'|'right'} [align]
   */
  #drawPageNumber(ctx, align = 'left') {
    const x = align === 'right' ? PAPER.x + PAPER.w - 10 : PAPER.x + 10;
    text(ctx, `${this.page + 1} / ${this.pageCount}`, x, PAPER.y + PAPER.h - 5, 'rgba(84, 72, 54, 0.72)', FONT_8, align);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {any} page
   */
  #drawBriefing(ctx, page) {
    text(ctx, page.header, PAPER.x + 16, PAPER.y + 10, '#2b261d', FONT_12);
    text(ctx, page.subheader, PAPER.x + 16, PAPER.y + 22, 'rgba(70, 59, 43, 0.8)', FONT_8);
    stamp(ctx, PAPER.x + PAPER.w - 30, PAPER.y + 18, page.stamp || '密');
    fill(ctx, 'rgba(88, 72, 48, 0.45)', PAPER.x + 16, PAPER.y + 28, PAPER.w - 32, 1);
    if (page.secrecy?.text) {
      text(
        ctx,
        `${page.secrecy.label}：${page.secrecy.text}`,
        PAPER.x + PAPER.w - 16,
        PAPER.y + 30,
        'rgba(143, 50, 42, 0.9)',
        FONT_8,
        'right',
      );
    }

    const columns = [
      ['enemy', 'cipher', 'army'],
      ['relief', 'supply', 'mood'],
    ];
    const colX = [PAPER.x + 16, PAPER.x + 196];
    const colW = 160;
    const top = PAPER.y + 38;
    const bottom = PAPER.y + PAPER.h - 12;
    const labelColor = '#7a3b2a';
    const bodyColor = '#2a2620';

    for (let c = 0; c < columns.length; c += 1) {
      let y = top;
      ctx.save();
      ctx.beginPath();
      ctx.rect(colX[c] - 2, top - 8, colW + 4, bottom - top + 8);
      ctx.clip();
      for (const id of columns[c]) {
        const section = page.sections.find((s) => s.id === id);
        if (!section) continue;
        text(ctx, section.label, colX[c], y, labelColor, FONT_8);
        fill(ctx, 'rgba(122, 59, 42, 0.35)', colX[c], y + 2, 18, 1);
        y += 10;
        y = paragraphs(ctx, section.lines, colX[c], y, colW, bodyColor, 9);
        y += 3;
      }
      ctx.restore();
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {any} page
   */
  #drawFile(ctx, page) {
    const file = page.file;
    text(ctx, '调查文件', PAPER.x + 16, PAPER.y + 10, '#2b261d', FONT_12);
    text(ctx, file.header || '', PAPER.x + 96, PAPER.y + 10, 'rgba(143, 50, 42, 0.85)', FONT_8);
    stamp(ctx, PAPER.x + PAPER.w - 30, PAPER.y + 19, file.stamp || '密', 0.08);
    text(ctx, file.title, PAPER.x + 16, PAPER.y + 26, '#2b261d', FONT_12);
    text(ctx, file.ref, PAPER.x + 16, PAPER.y + 38, 'rgba(70, 59, 43, 0.8)', FONT_8);
    fill(ctx, 'rgba(88, 72, 48, 0.45)', PAPER.x + 16, PAPER.y + 44, PAPER.w - 32, 1);

    text(ctx, page.page.label, PAPER.x + 16, PAPER.y + 58, '#7a3b2a', FONT_8);
    const end = paragraphs(ctx, page.page.lines, PAPER.x + 16, PAPER.y + 70, PAPER.w - 32, '#2a2620', 11);

    // 页脚：红笔批注 / 涂黑条
    if (page.index === 0 && file.redaction) {
      fill(ctx, 'rgba(38, 34, 28, 0.9)', PAPER.x + 18, Math.min(end + 8, PAPER.y + 160), 52, 6);
      text(ctx, file.redaction, PAPER.x + 76, Math.min(end + 14, PAPER.y + 166), 'rgba(91, 49, 40, 0.9)', FONT_8);
    }
    if (page.index === 1) {
      text(ctx, '附件：侦察照片 1 张（见照片页）', PAPER.x + 16, PAPER.y + PAPER.h - 24, 'rgba(70, 59, 43, 0.72)', FONT_8);
    }
    text(ctx, `第 ${page.index + 1} / 2 页`, PAPER.x + PAPER.w - 54, PAPER.y + PAPER.h - 10, 'rgba(84, 72, 54, 0.72)', FONT_8);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {any} page
   */
  #drawPhoto(ctx, page) {
    text(ctx, page.photo.label, PAPER.x + 16, PAPER.y + 10, '#2b261d', FONT_12);
    text(ctx, page.photo.credit, PAPER.x + 16, PAPER.y + 22, 'rgba(70, 59, 43, 0.8)', FONT_8);
    stamp(ctx, PAPER.x + PAPER.w - 30, PAPER.y + 18, '密', -0.06);

    const iw = 240;
    const ih = 135;
    const ix = PAPER.x + (PAPER.w - iw) / 2;
    const iy = PAPER.y + 34;
    fill(ctx, 'rgba(0, 0, 0, 0.35)', ix + 5, iy + 5, iw + 12, ih + 12);
    fill(ctx, '#e8ddc2', ix, iy, iw + 12, ih + 12);
    fill(ctx, '#b9ab8d', ix + 1, iy + 1, iw + 10, ih + 10);
    if (page.image) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(page.image, ix + 6, iy + 6, iw, ih);
    } else {
      fill(ctx, '#1f2426', ix + 6, iy + 6, iw, ih);
      text(ctx, '影像未冲洗', ix + 6 + iw / 2, iy + 6 + ih / 2, '#8a8272', FONT_8, 'center');
    }
    // 照片角签
    poly(ctx, [
      { x: ix + 6, y: iy + 6 },
      { x: ix + 20, y: iy + 6 },
      { x: ix + 6, y: iy + 20 },
    ], 'rgba(20, 24, 24, 0.45)');
    text(ctx, page.photo.caption, PAPER.x + 16, PAPER.y + PAPER.h - 6, 'rgba(43, 38, 29, 0.88)', FONT_8);
  }
}
