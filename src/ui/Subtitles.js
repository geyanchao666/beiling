// @ts-check

import { paginate, wrapText } from './text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const TOP = 218;
const TEXT_X = 24;
const TEXT_W = 432;
const LINE_H = 16;

/**
 * 电影式字幕：不画大盒子，只在画面底部压一条暗带。
 * 场景始终可见，读字不挡窗。
 */
export class Subtitles {
  /** @param {{ onBlip?: (who?: string) => void }} [options] */
  constructor(options = {}) {
    /** @type {{ who?: string, text: string }[]} */
    this.lines = [];
    this.index = 0;
    this.shown = 0;
    this.visible = false;
    /** @type {(() => void) | null} */
    this.onDone = null;
    this.onBlip = options.onBlip ?? (() => {});
    this.speed = 34;
    this.blink = 0;
    this.blipAcc = 0;
  }

  /**
   * @param {{ who?: string, text: string }[]} lines
   * @param {() => void} [onDone]
   */
  start(lines, onDone) {
    this.lines = paginate(lines);
    this.index = 0;
    this.shown = 0;
    this.visible = this.lines.length > 0;
    this.onDone = onDone ?? null;
    this.blink = 0;
    if (!this.visible && onDone) onDone();
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    const line = this.lines[this.index];
    if (line && this.shown < line.text.length) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(line.text.length, this.shown + this.speed * dt);
      const after = Math.floor(this.shown);
      if (after > before) {
        this.blipAcc += after - before;
        if (this.blipAcc >= 3) {
          this.onBlip(line.who);
          this.blipAcc = 0;
        }
      }
    }
    this.blink += dt;
  }

  get isComplete() {
    const line = this.lines[this.index];
    return !line || this.shown >= line.text.length;
  }

  /**
   * 没打完先打完；打完了进下一句；最后一句结束。
   * @returns {boolean}
   */
  advance() {
    if (!this.visible) return false;
    if (!this.isComplete) {
      this.shown = this.lines[this.index].text.length;
      return false;
    }
    if (this.index + 1 < this.lines.length) {
      this.index += 1;
      this.shown = 0;
      this.blipAcc = 0;
      return false;
    }
    this.visible = false;
    const done = this.onDone;
    this.onDone = null;
    if (done) done();
    return true;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const line = this.lines[this.index];
    if (!line) return;

    const grad = ctx.createLinearGradient(0, TOP - 12, 0, 270);
    grad.addColorStop(0, 'rgba(2, 4, 7, 0)');
    grad.addColorStop(0.3, 'rgba(2, 4, 7, 0.45)');
    grad.addColorStop(1, 'rgba(2, 4, 7, 0.86)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, TOP - 12, 480, 270 - TOP + 12);

    ctx.fillStyle = 'rgba(223, 162, 60, 0.30)';
    ctx.fillRect(20, TOP - 1, 440, 1);

    ctx.font = FONT_12;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    let textY = 230;
    if (line.who) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.fillText(line.who, TEXT_X + 1, 221);
      ctx.fillStyle = '#f0b45a';
      ctx.fillText(line.who, TEXT_X, 220);
      textY = 236;
    }

    const rows = wrapText(ctx, line.text, TEXT_W).slice(0, 2);
    let remaining = Math.floor(this.shown);
    for (let i = 0; i < rows.length; i += 1) {
      if (remaining <= 0) break;
      const row = rows[i];
      const visible = row.slice(0, remaining);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.fillText(visible, TEXT_X + 1, textY + i * LINE_H + 1);
      ctx.fillStyle = '#ece5d3';
      ctx.fillText(visible, TEXT_X, textY + i * LINE_H);
      remaining -= row.length;
    }

    if (this.isComplete) {
      const pulse = 0.45 + Math.sin(this.blink * 5) * 0.25;
      ctx.font = FONT_8;
      ctx.fillStyle = `rgba(200, 210, 215, ${pulse})`;
      ctx.textAlign = 'right';
      ctx.fillText('空格 / 点击', 456, 256);
      ctx.textAlign = 'left';
    }
  }
}
