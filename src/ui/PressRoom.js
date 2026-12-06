// @ts-check

/**
 * 第 5 天的印刷间：一张印刷机静帧，玩家拉下手柄，四张社论校样滑出来。
 * 只负责交互；效果由 DayScene 调 GameState。
 */

import { drawCover, drawFilmGrain, drawVignette } from '../art/CinematicArt.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const LEVER = { x: 388, y: 142, w: 62, h: 92 };
const ROW_TOP = [152, 178, 204, 230];
const ROW_X = 34;
const ROW_W = 330;
const ROW_H = 22;
const PICK_DUR = 0.55;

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

export class PressRoom {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.pulled = false;
    this.pullT = 0;
    this.hover = -1;
    this.hoverLever = false;
    this.index = 0;
    this.confirming = false;
    this.confirmT = 0;
    this.chosen = -1;
    /** @type {{ id: string, label: string, sub?: string }[]} */
    this.options = [];
    /** @type {HTMLImageElement | null} */
    this.image = null;
    /** @type {((option: { id: string, label: string, sub?: string }) => void) | null} */
    this.onPick = null;
  }

  /**
   * @param {{
   *   image?: HTMLImageElement | null,
   *   options: { id: string, label: string, sub?: string }[],
   *   onPick: (option: { id: string, label: string, sub?: string }) => void,
   * }} opts
   */
  open({ image = null, options, onPick }) {
    this.visible = true;
    this.t = 0;
    this.pulled = false;
    this.pullT = 0;
    this.hover = -1;
    this.hoverLever = false;
    this.index = 0;
    this.confirming = false;
    this.confirmT = 0;
    this.chosen = -1;
    this.options = options;
    this.image = image;
    this.onPick = onPick;
  }

  close() {
    this.visible = false;
    this.onPick = null;
  }

  ready() {
    return this.visible && this.t >= 0.4;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.pulled) this.pullT = Math.min(1, this.pullT + dt / 0.3);
    if (!this.confirming) return;
    this.confirmT += dt;
    if (this.confirmT < PICK_DUR) return;
    const option = this.options[this.chosen];
    this.visible = false;
    this.confirming = false;
    const pick = this.onPick;
    this.onPick = null;
    if (pick && option) pick(option);
  }

  /** 空格/回车先拉手柄。 */
  pull() {
    if (!this.visible || this.pulled) return false;
    this.pulled = true;
    this.pullT = 0;
    return true;
  }

  /** @param {number} x @param {number} y */
  #inBox(x, y, box) {
    return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  }

  /** @param {number} x @param {number} y */
  setHover(x, y) {
    if (!this.visible || this.confirming) return;
    this.hoverLever = !this.pulled && this.#inBox(x, y, LEVER);
    this.hover = this.pulled ? this.hitTest(x, y) : -1;
    if (this.hover >= 0) this.index = this.hover;
  }

  /** @param {number} x @param {number} y */
  hitTest(x, y) {
    if (!this.visible || !this.pulled || this.confirming) return -1;
    if (x < ROW_X || x > ROW_X + ROW_W) return -1;
    for (let i = 0; i < this.options.length; i += 1) {
      if (y >= ROW_TOP[i] && y < ROW_TOP[i] + ROW_H) return i;
    }
    return -1;
  }

  /** @param {number} x @param {number} y @returns {'pull'|'pick'|'none'} */
  click(x, y) {
    if (!this.ready()) return 'none';
    if (!this.pulled) {
      if (this.#inBox(x, y, LEVER)) {
        this.pulled = true;
        this.pullT = 0;
        return 'pull';
      }
      return 'none';
    }
    const i = this.hitTest(x, y);
    if (i < 0) return 'none';
    this.index = i;
    this.confirm();
    return 'pick';
  }

  /** @param {number} i */
  pick(i) {
    if (!this.ready() || !this.pulled || this.confirming) return;
    if (!this.options[i]) return;
    this.index = i;
    this.confirm();
  }

  confirm() {
    if (!this.visible || !this.pulled || this.confirming) return;
    const option = this.options[this.index];
    if (!option) return;
    this.confirming = true;
    this.confirmT = 0;
    this.chosen = this.index;
  }

  snapshot() {
    return {
      visible: this.visible,
      pulled: this.pulled,
      index: this.index,
      confirming: this.confirming,
      options: this.options.map((option) => option.id),
      lever: { ...LEVER },
      rows: this.options.map((option, i) => ({ id: option.id, y: ROW_TOP[i], h: ROW_H })),
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;

    ctx.fillStyle = '#050708';
    ctx.fillRect(0, 0, 480, 270);
    if (this.image) {
      const push = Math.min(1, this.t / 9);
      drawCover(ctx, this.image, { zoom: 1.03 + push * 0.03, panX: -1, panY: 0, alpha: 1 });
    } else {
      this.#drawFallback(ctx);
    }

    // 冷色压一层，和办公室的窗光一致
    ctx.fillStyle = 'rgba(8, 16, 20, 0.42)';
    ctx.fillRect(0, 0, 480, 270);
    const bottom = ctx.createLinearGradient(0, 96, 0, 270);
    bottom.addColorStop(0, 'rgba(2, 4, 7, 0)');
    bottom.addColorStop(0.42, 'rgba(2, 4, 7, 0.52)');
    bottom.addColorStop(1, 'rgba(2, 4, 7, 0.92)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 96, 480, 174);
    drawVignette(ctx, 0.48);
    drawFilmGrain(ctx, this.t);

    text(ctx, '印刷间 · 夜', 30, 24, '#c9a05a', FONT_24);
    fill(ctx, 'rgba(223, 162, 60, 0.45)', 30, 52, 180, 1);
    text(
      ctx,
      this.pulled ? '四张校样已上机。今晚印哪一篇？' : '摇一下手柄。今晚印什么？',
      30,
      60,
      '#e8dfc8',
      FONT_12,
    );

    if (!this.pulled) {
      this.#drawLever(ctx);
      return;
    }

    const e = ease(this.pullT);
    for (let i = 0; i < this.options.length; i += 1) {
      this.#drawRow(ctx, i, e);
    }
    if (this.confirming) this.#drawStamp(ctx);
    text(ctx, '1 / 2 / 3 / 4', 240, 256, 'rgba(232, 223, 200, 0.45)', FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawLever(ctx) {
    const hot = this.hoverLever;
    // 底座
    fill(ctx, 'rgba(0, 0, 0, 0.45)', LEVER.x + 4, LEVER.y + 6, LEVER.w, LEVER.h);
    fill(ctx, hot ? '#5a4630' : '#3c3022', LEVER.x, LEVER.y, LEVER.w, LEVER.h);
    fill(ctx, '#6b5438', LEVER.x, LEVER.y, LEVER.w, 2);
    fill(ctx, '#241c13', LEVER.x, LEVER.y + LEVER.h - 4, LEVER.w, 4);

    // 手柄：一根铜杆 + 木握把
    const sway = hot ? Math.sin(this.t * 5) * 1.2 : 0;
    ctx.save();
    ctx.translate(LEVER.x + LEVER.w / 2 + sway, LEVER.y + 48);
    ctx.rotate(-0.52);
    fill(ctx, '#a8833f', -3, -34, 6, 52);
    fill(ctx, '#d8b566', -3, -34, 2, 50);
    fill(ctx, '#5e1f18', -6, -46, 12, 16);
    fill(ctx, '#c25a48', -6, -46, 12, 2);
    ctx.restore();

    const pulse = 0.55 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '拉下手柄', LEVER.x + LEVER.w / 2, LEVER.y + LEVER.h + 6, `rgba(232, 223, 200, ${pulse})`, FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx @param {number} i @param {number} e */
  #drawRow(ctx, i, e) {
    const opt = this.options[i];
    const y = ROW_TOP[i] + (1 - e) * 10;
    const active = i === this.hover || i === this.index;
    const chosen = this.confirming && i === this.chosen;
    const alpha = this.confirming && !chosen ? 1 - 0.7 * clamp(this.confirmT / 0.2, 0, 1) : 1;

    ctx.save();
    ctx.globalAlpha *= alpha * e;
    fill(ctx, 'rgba(0, 0, 0, 0.42)', ROW_X + 3, y + 3, ROW_W, ROW_H);
    fill(ctx, '#a89b80', ROW_X, y, ROW_W, ROW_H);
    fill(ctx, active || chosen ? '#ece3ca' : '#d8cfb4', ROW_X + 1, y + 1, ROW_W - 2, ROW_H - 2);
    fill(ctx, '#f0e7d0', ROW_X + 1, y + 1, ROW_W - 2, 1);
    fill(ctx, '#9d9178', ROW_X + 1, y + ROW_H - 1, ROW_W - 2, 1);
    if (active || chosen) {
      fill(ctx, 'rgba(143, 47, 39, 0.10)', ROW_X + 1, y + 1, ROW_W - 2, ROW_H - 2);
      fill(ctx, '#8f2f27', ROW_X + 1, y + 1, 2, ROW_H - 2);
    }
    text(ctx, String(i + 1), ROW_X + 12, y + 3, '#5a5040', FONT_8, 'center');
    text(ctx, opt.label, ROW_X + 24, y + 3, '#1c1812', FONT_12);
    if (opt.sub) {
      text(ctx, opt.sub, ROW_X + ROW_W - 10, y + 8, '#5a5040', FONT_8, 'right');
    }
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawStamp(ctx) {
    if (this.chosen < 0) return;
    const t = clamp((this.confirmT - 0.1) / 0.16, 0, 1);
    if (t <= 0) return;
    const y = ROW_TOP[this.chosen] + ROW_H / 2;
    ctx.save();
    ctx.globalAlpha *= clamp(t * 2, 0, 1);
    ctx.translate(ROW_X + ROW_W - 26, y);
    ctx.rotate(-0.06);
    ctx.scale(0.7 + t * 0.3, 0.7 + t * 0.3);
    ctx.strokeStyle = 'rgba(143, 47, 39, 0.92)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -9, 26, 18);
    ctx.lineWidth = 1;
    ctx.strokeRect(-10, -6, 20, 12);
    ctx.font = FONT_12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(143, 47, 39, 0.94)';
    ctx.fillText('印', 0, 1);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawFallback(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 270);
    g.addColorStop(0, '#1b1712');
    g.addColorStop(1, '#08090a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 480, 270);
    // 机器剪影 + 一盏工作灯
    fill(ctx, '#0c0b09', 80, 60, 220, 160);
    fill(ctx, '#2a241b', 110, 90, 80, 110);
    fill(ctx, '#3a3024', 200, 100, 70, 90);
    const lamp = ctx.createRadialGradient(280, 84, 4, 280, 84, 90);
    lamp.addColorStop(0, 'rgba(255, 190, 100, 0.28)');
    lamp.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(180, 20, 220, 180);
  }
}
