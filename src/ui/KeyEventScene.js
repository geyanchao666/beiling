// @ts-check

import { drawCover, drawFilmGrain, drawLetterbox, drawVignette } from '../art/CinematicArt.js';
import { wrapText } from './text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PANEL = { x: 16, y: 72, w: 448, h: 104 };
const OPTION_X = 16;
const OPTION_W = 448;
const OPTION_TOP = 180;
const OPTION_H = 24;
const OPTION_GAP = 1;

/**
 * 关键事件的“密室/会客室”场景。
 *
 * 不是全屏选项弹窗：底下始终是一张像素电影静帧，上面只有一页笔录、
 * 一句提示和三条从笔录里抽出来的回应。每一拍选完，下一拍会先接上
 * 上一拍的回声，再继续谈。
 */
export class KeyEventScene {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.beatT = 0;
    this.finishT = 0;
    this.finishing = false;
    this.data = null;
    /** @type {HTMLImageElement | null} */
    this.image = null;
    this.beatIndex = 0;
    /** @type {{ who?: string, text: string } | null} */
    this.reaction = null;
    /** @type {{ beatId: string, optionId: string }[]} */
    this.history = [];
    this.hover = -1;
    /** @type {((beat: any, option: any) => void) | null} */
    this.onChoose = null;
    /** @type {(() => void) | null} */
    this.onDone = null;
  }

  /**
   * @param {{
   *   data: any,
   *   images?: Record<string, HTMLImageElement>,
   *   onChoose?: (beat: any, option: any) => void,
   *   onDone?: () => void,
   * }} opts
   */
  open({ data, images = {}, onChoose, onDone }) {
    this.data = data;
    this.image = images?.[data.imageKey] ?? null;
    this.visible = true;
    this.t = 0;
    this.beatT = 0;
    this.finishT = 0;
    this.finishing = false;
    this.beatIndex = 0;
    this.reaction = null;
    this.history = [];
    this.hover = -1;
    this.onChoose = onChoose ?? null;
    this.onDone = onDone ?? null;
  }

  get beat() {
    return this.data?.beats?.[this.beatIndex] ?? null;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    this.beatT += dt;
    if (this.finishing) {
      this.finishT += dt;
      if (this.finishT >= 0.55) this.#finish();
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    if (!this.visible || this.finishing) return;
    this.hover = this.#hitTest(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'option' | 'none' | 'finishing'}
   */
  click(x, y) {
    if (!this.visible) return 'none';
    if (this.finishing) {
      this.advance();
      return 'finishing';
    }
    const i = this.#hitTest(x, y);
    if (i < 0) return 'none';
    return this.choose(i) ? 'option' : 'none';
  }

  /** @param {number} i */
  pick(i) {
    if (!this.visible || this.finishing) return false;
    return this.choose(i);
  }

  /**
   * 没得跳：关键事件必须自己选。空格/点击只用来收掉结尾。
   * @returns {boolean}
   */
  advance() {
    if (!this.visible) return false;
    if (this.finishing) {
      this.#finish();
      return true;
    }
    return false;
  }

  /** @param {number} i */
  choose(i) {
    const beat = this.beat;
    const option = beat?.options?.[i];
    if (!option || this.finishing) return false;

    this.history.push({ beatId: beat.id, optionId: option.id });
    this.onChoose?.(beat, option);

    if (this.beatIndex + 1 < this.data.beats.length) {
      this.beatIndex += 1;
      this.reaction = option.reaction ?? null;
      this.hover = -1;
      this.beatT = 0;
      return true;
    }

    this.finishing = true;
    this.finishT = 0;
    this.reaction = null;
    return true;
  }

  #finish() {
    if (!this.visible) return;
    this.visible = false;
    const done = this.onDone;
    this.onDone = null;
    this.onChoose = null;
    if (done) done();
  }

  /** @param {number} x @param {number} y */
  #hitTest(x, y) {
    if (x < OPTION_X || x > OPTION_X + OPTION_W) return -1;
    const count = this.beat?.options?.length ?? 0;
    for (let i = 0; i < count; i += 1) {
      const top = OPTION_TOP + i * (OPTION_H + OPTION_GAP);
      if (y >= top && y < top + OPTION_H) return i;
    }
    return -1;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const data = this.data;

    ctx.fillStyle = '#020304';
    ctx.fillRect(0, 0, 480, 270);

    const push = Math.min(1, this.t / 10);
    if (this.image) {
      drawCover(ctx, this.image, {
        zoom: 1.03 + push * 0.04,
        panX: 1.5 - push * 3,
        panY: -1 + Math.sin(this.t * 0.08) * 1.1,
      });
    } else {
      this.#drawRoom(ctx);
    }

    drawVignette(ctx, 0.62);
    drawFilmGrain(ctx, this.t);
    drawLetterbox(ctx, 14);

    this.#drawTitle(ctx);
    this.#drawDialogue(ctx);

    if (this.finishing) this.#drawClosing(ctx);
    else this.#drawOptions(ctx);

    if (!this.finishing) {
      const pulse = 0.4 + Math.sin(this.t * 3) * 0.18;
      ctx.font = FONT_8;
      ctx.textAlign = 'right';
      ctx.fillStyle = `rgba(210, 198, 170, ${pulse})`;
      ctx.fillText(`${this.beatIndex + 1} / ${data.beats.length} 拍`, 462, 34);
      ctx.textAlign = 'left';
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawTitle(ctx) {
    const data = this.data;
    ctx.font = FONT_12;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillText(data.title, 19, 19);
    ctx.fillStyle = '#d8b06a';
    ctx.fillText(data.title, 18, 18);

    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.textAlign = 'right';
    ctx.fillText(data.subtitle, 463, 21);
    ctx.fillStyle = 'rgba(224, 211, 180, 0.78)';
    ctx.fillText(data.subtitle, 462, 20);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(143, 47, 39, 0.85)';
    ctx.fillRect(18, 34, 3, 14);
    ctx.fillStyle = 'rgba(224, 211, 180, 0.60)';
    ctx.fillRect(24, 34, 146, 1);
    ctx.fillStyle = 'rgba(224, 211, 180, 0.24)';
    ctx.fillRect(174, 34, 288, 1);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawDialogue(ctx) {
    const beat = this.beat;
    if (!beat) return;

    const alpha = Math.min(1, this.beatT / 0.22);
    ctx.save();
    ctx.globalAlpha *= alpha;

    ctx.fillStyle = 'rgba(3, 5, 8, 0.84)';
    ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    ctx.fillStyle = 'rgba(143, 47, 39, 0.9)';
    ctx.fillRect(PANEL.x, PANEL.y, 2, PANEL.h);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.30)';
    ctx.fillRect(PANEL.x + 8, PANEL.y + 1, PANEL.w - 16, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(PANEL.x + 8, PANEL.y + PANEL.h - 1, PANEL.w - 16, 1);

    const display = [];
    if (this.reaction) display.push(this.reaction);
    for (const line of beat.lines ?? []) {
      display.push(typeof line === 'string' ? { text: line } : line);
    }

    ctx.font = FONT_12;
    const rows = [];
    for (const line of display) {
      const wrapped = wrapText(ctx, line.text, 382);
      for (let i = 0; i < wrapped.length; i += 1) {
        rows.push({
          who: i === 0 ? (line.who ?? beat.speaker ?? '') : '',
          text: wrapped[i],
        });
      }
    }
    const clipped = rows.slice(0, 5);
    if (rows.length > 5) clipped[4] = { ...clipped[4], text: `${clipped[4].text.slice(0, 18)}…` };

    let y = 84;
    for (const row of clipped) {
      if (row.who) {
        ctx.font = FONT_8;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillText(row.who, 29, y + 3);
        ctx.fillStyle = '#d8b06a';
        ctx.fillText(row.who, 28, y + 2);
      }
      ctx.font = FONT_12;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.fillText(row.text, 77, y + 1);
      ctx.fillStyle = '#ece5d3';
      ctx.fillText(row.text, 76, y);
      y += 16;
    }

    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillText(beat.prompt, 29, 165);
    ctx.fillStyle = '#c9a05a';
    ctx.fillText(beat.prompt, 28, 164);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawOptions(ctx) {
    const options = this.beat?.options ?? [];
    for (let i = 0; i < options.length; i += 1) {
      const opt = options[i];
      const top = OPTION_TOP + i * (OPTION_H + OPTION_GAP);
      const active = i === this.hover;
      const lift = active ? 1 : 0;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(OPTION_X + 3, top + 3 - lift, OPTION_W, OPTION_H);
      ctx.fillStyle = active ? '#e7ddc1' : '#cfc4a6';
      ctx.fillRect(OPTION_X, top - lift, OPTION_W, OPTION_H);
      ctx.fillStyle = active ? '#8f2f27' : 'rgba(143, 47, 39, 0.55)';
      ctx.fillRect(OPTION_X, top - lift, 3, OPTION_H);
      ctx.strokeStyle = active ? '#7c332a' : 'rgba(70, 55, 36, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(OPTION_X + 0.5, top + 0.5 - lift, OPTION_W - 1, OPTION_H - 1);

      ctx.font = FONT_12;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#4a4030';
      ctx.fillText(String(i + 1), OPTION_X + 11, top + 2 - lift);
      ctx.fillStyle = '#1c1812';
      ctx.fillText(opt.label, OPTION_X + 26, top + 1 - lift);

      if (opt.sub) {
        ctx.font = FONT_8;
        ctx.fillStyle = 'rgba(74, 64, 48, 0.82)';
        ctx.fillText(opt.sub, OPTION_X + 26, top + 15 - lift);
      }
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawClosing(ctx) {
    const alpha = Math.min(1, this.finishT / 0.25);
    ctx.fillStyle = `rgba(2, 4, 7, ${0.58 * alpha})`;
    ctx.fillRect(0, 0, 480, 270);
    ctx.font = FONT_12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = `rgba(0, 0, 0, ${0.95 * alpha})`;
    ctx.fillText(this.data.closing ?? '笔录到此。', 241, 139);
    ctx.fillStyle = `rgba(236, 229, 211, ${alpha})`;
    ctx.fillText(this.data.closing ?? '笔录到此。', 240, 138);
    ctx.font = FONT_8;
    ctx.fillStyle = `rgba(201, 160, 90, ${alpha})`;
    ctx.fillText('关键事件 · 已经落子', 240, 158);
    ctx.textAlign = 'left';
  }

  /** 缺图时的室内兜底：一张桌、一盏灯、两把椅子。 */
  #drawRoom(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 270);
    sky.addColorStop(0, '#070b0d');
    sky.addColorStop(0.6, '#131a1b');
    sky.addColorStop(1, '#241a12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 480, 270);

    const lamp = ctx.createRadialGradient(352, 96, 3, 352, 120, 120);
    lamp.addColorStop(0, 'rgba(255, 190, 96, 0.30)');
    lamp.addColorStop(0.42, 'rgba(232, 150, 64, 0.12)');
    lamp.addColorStop(1, 'rgba(232, 150, 64, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(210, 10, 270, 210);

    ctx.fillStyle = '#1c1711';
    ctx.fillRect(40, 190, 400, 60);
    ctx.fillStyle = '#392a1a';
    ctx.fillRect(40, 186, 400, 7);
    ctx.fillStyle = 'rgba(220, 186, 128, 0.18)';
    ctx.fillRect(56, 186, 368, 1);
    ctx.fillStyle = '#0b0d0e';
    ctx.fillRect(92, 148, 24, 48);
    ctx.fillRect(364, 148, 24, 48);
    ctx.fillStyle = '#d8a85c';
    ctx.fillRect(350, 72, 4, 24);
    ctx.fillStyle = 'rgba(255, 196, 108, 0.9)';
    ctx.fillRect(346, 96, 12, 5);
  }

  snapshot() {
    const beat = this.beat;
    return {
      visible: this.visible,
      eventId: this.data?.id ?? '',
      title: this.data?.title ?? '',
      beatIndex: this.beatIndex,
      beatId: beat?.id ?? '',
      speaker: beat?.speaker ?? '',
      prompt: beat?.prompt ?? '',
      options: (beat?.options ?? []).map((option) => option.id),
      history: this.history.map((item) => `${item.beatId}:${item.optionId}`),
      reaction: this.reaction?.text ?? '',
      finishing: this.finishing,
      hover: this.hover,
    };
  }
}
