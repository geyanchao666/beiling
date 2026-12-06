// @ts-check

import {
  drawCover, drawFilmGrain, drawLetterbox, drawSnow, drawVignette, glow,
} from '../art/CinematicArt.js';
import { wrapText } from './text.js';
import { ledgerSummary } from '../game/PublicLedger.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const TONES = {
  dawn: { top: '#101a28', bottom: '#5e4c3c', ink: '#f0d7a4', accent: '#d7a052', rgb: '215, 160, 82', snow: 0.55 },
  iron: { top: '#0b0e12', bottom: '#3b2220', ink: '#e3d8c4', accent: '#b5533c', rgb: '181, 83, 60', snow: 0.8 },
  amber: { top: '#141416', bottom: '#5a4128', ink: '#f0dfbc', accent: '#c58b45', rgb: '197, 139, 69', snow: 0.35 },
  cold: { top: '#0a1016', bottom: '#33454b', ink: '#dfe8e6', accent: '#7fa3a3', rgb: '127, 163, 163', snow: 1.0 },
  violet: { top: '#100d18', bottom: '#3a2f48', ink: '#e7def2', accent: '#9b7fbb', rgb: '155, 127, 187', snow: 0.45 },
};

/** 结局静帧的色偏：图本身都偏冷，用一层低透明色把七种结局拉开。 */
const STILL_TINT = {
  mutiny: ['181, 83, 60', 0.20],
  truth: ['230, 190, 120', 0.12],
  autonomy: ['197, 139, 69', 0.16],
  evac: ['127, 163, 163', 0.10],
  hold: ['215, 160, 82', 0.14],
  east: ['155, 127, 187', 0.18],
  silence: ['150, 158, 160', 0.12],
};

const PATH_LABELS = {
  hold: '守城',
  autonomy: '自治停火',
  evac: '撤城',
  truth: '公开真相',
};

/**
 * 结局画面：一张程序化的末日/黎明静帧，加报纸式结局文本。
 * 两页：第一页是结局本身，第二页是代价与落款。
 */
export class EndingScreen {
  /** @param {{ images?: Record<string, HTMLImageElement> }} [opts] */
  constructor({ images = {} } = {}) {
    this.visible = false;
    this.t = 0;
    this.page = 0;
    this.ending = null;
    this.state = null;
    this.images = images;
    /** @type {(() => void) | null} */
    this.onRestart = null;
  }

  /**
   * @param {{
   *   ending: { id?: string, title: string, kicker: string, tone: string, lines: string[], epilogue: string },
   *   state: import('../game/GameState.js').GameState,
   *   onRestart?: () => void,
   * }} opts
   */
  open({ ending, state, onRestart = null }) {
    this.ending = ending;
    this.state = state;
    this.onRestart = onRestart;
    this.visible = true;
    this.t = 0;
    this.page = 0;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  ready() {
    return this.visible && this.t >= 0.8;
  }

  advance() {
    if (!this.ready()) return;
    if (this.page === 0) {
      this.page = 1;
      this.t = 0;
      return;
    }
    this.onRestart?.();
  }

  snapshot() {
    return {
      visible: this.visible,
      page: this.page,
      title: this.ending?.title ?? null,
      endingId: this.ending?.id ?? null,
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible || !this.ending) return;
    const tone = TONES[this.ending.tone] ?? TONES.dawn;
    const p = Math.min(1, this.t / 0.9);

    const hasStill = this.#drawBackdrop(ctx, tone, p);

    ctx.save();
    ctx.globalAlpha *= hasStill ? 0.6 : 0.92;
    drawSnow(ctx, this.t, tone.snow * 0.55);
    drawVignette(ctx, hasStill ? 0.5 : 0.62);
    drawFilmGrain(ctx, this.t);
    ctx.restore();

    // 每个结局的“北岭”大字：同一座城，七种写法。
    // 画在黑边之上，印章/铁牌的边框才不会被上黑边切掉。
    drawLetterbox(ctx, 14);
    this.#drawWord(ctx, this.ending.id, p);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = FONT_8;
    ctx.fillStyle = tone.accent;
    ctx.fillText(this.ending.kicker, 24, 24);

    ctx.font = FONT_24;
    ctx.fillStyle = tone.ink;
    ctx.fillText(this.ending.title, 24, 38);

    // 报头线
    ctx.fillStyle = `${tone.accent}88`;
    ctx.fillRect(24, 68, 432, 1);

    if (this.page === 0) {
      this.#drawLines(ctx, this.ending.lines, 24, 84, 432, tone, 18);
      const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
      ctx.font = FONT_8;
      ctx.fillStyle = `rgba(232, 223, 200, ${pulse})`;
      ctx.fillText('点击 / 空格 继续', 24, 240);
    } else {
      this.#drawLines(ctx, this.ending.lines.slice(-2), 24, 82, 432, tone, 16);
      ctx.font = FONT_12;
      ctx.fillStyle = tone.ink;
      const epilogue = wrapText(ctx, this.ending.epilogue, 432);
      for (let i = 0; i < epilogue.length; i += 1) {
        ctx.fillText(epilogue[i], 24, 126 + i * 16);
      }

      const s = this.state;
      const path = PATH_LABELS[s.path] ?? '未选路';
      ctx.font = FONT_8;
      ctx.fillStyle = 'rgba(232, 223, 200, 0.66)';
      ctx.fillText(`路线：${path} · 信任 ${s.stats.trust} · 秩序 ${s.stats.order} · 真相 ${s.stats.truth}`, 24, 184);
      ctx.fillText(`粮 ${s.foodDays} 天 · 煤 ${s.coalDays} 天 · 弹 ${s.ammoDays} 天 · 东缘 ${s.eastSeed}/4`, 24, 198);
      ctx.fillText(`${ledgerSummary(s)} · 哗变风险 ${s.coupRisk()}`, 24, 212);

      ctx.fillStyle = `${tone.accent}55`;
      ctx.fillRect(24, 228, 432, 1);
      ctx.font = FONT_8;
      ctx.fillStyle = 'rgba(232, 223, 200, 0.72)';
      ctx.fillText('第 30 天 · 北岭 · 解冻', 24, 238);
      const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
      ctx.fillStyle = `rgba(232, 223, 200, ${pulse})`;
      ctx.textAlign = 'right';
      ctx.fillText('点击重来 · R 重开', 456, 238);
    }
  }

  /**
   * 结局静帧优先；缺图时退回原来的程序化城郭。
   * @param {CanvasRenderingContext2D} ctx
   * @param {typeof TONES[keyof typeof TONES]} tone
   * @param {number} p
   * @returns {boolean} 是否用上了静帧
   */
  #drawBackdrop(ctx, tone, p) {
    const id = this.ending?.id;
    const img = id ? this.images[`ending-${id}`] : null;
    if (!img || !img.complete || !img.naturalWidth) {
      this.#drawProceduralBackdrop(ctx, tone, p);
      return false;
    }

    // 极慢的推镜，让静帧在结局停留时不至于死板。
    const zoom = 1.01 + p * 0.035 + Math.sin(this.t * 0.09) * 0.006;
    drawCover(ctx, img, { zoom, alpha: p });

    const tint = STILL_TINT[id];
    if (tint) {
      ctx.fillStyle = `rgba(${tint[0]}, ${tint[1] * p})`;
      ctx.fillRect(0, 0, 480, 270);
    }

    // 左侧给报头文字让出可读区；第二页再压一层全屏暗，避免正文跳出来。
    const shade = ctx.createLinearGradient(0, 0, 480, 0);
    shade.addColorStop(0, 'rgba(2, 4, 7, 0.88)');
    shade.addColorStop(0.4, 'rgba(2, 4, 7, 0.62)');
    shade.addColorStop(0.72, 'rgba(2, 4, 7, 0.24)');
    shade.addColorStop(1, 'rgba(2, 4, 7, 0.30)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 480, 270);

    const bottom = ctx.createLinearGradient(0, 150, 0, 270);
    bottom.addColorStop(0, 'rgba(2, 4, 7, 0)');
    bottom.addColorStop(1, 'rgba(2, 4, 7, 0.78)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 150, 480, 120);

    if (this.page === 1) {
      ctx.fillStyle = 'rgba(3, 5, 8, 0.38)';
      ctx.fillRect(0, 0, 480, 270);
    }
    return true;
  }

  /**
   * 七个结局共用“北岭”两个大字，但每个结局一套写法。
   * 位置在右上，避开左侧报头和正文。
   * @param {CanvasRenderingContext2D} ctx
   * @param {string | undefined} id
   * @param {number} p
   */
  #drawWord(ctx, id, p) {
    const size = 48;
    const gap = 9;
    const right = 456;
    const top = 18;
    ctx.save();
    ctx.font = `48px "Fusion Pixel 12px Monospaced SC", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const chars = ['北', '岭'];
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const total = widths[0] + widths[1] + gap;
    let x = right - total;

    /** @param {string} fill @param {number} dx @param {number} dy @param {string} [stroke] */
    const glyphs = (fill, dx = 0, dy = 0, stroke = '') => {
      let cx = x + dx;
      for (let i = 0; i < chars.length; i += 1) {
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2;
          ctx.strokeText(chars[i], Math.round(cx), Math.round(top + dy));
        }
        ctx.fillStyle = fill;
        ctx.fillText(chars[i], Math.round(cx), Math.round(top + dy));
        cx += widths[i] + gap;
      }
    };

    const flicker = Math.sin(this.t * 7.3) * 0.5 + 0.5;
    switch (id) {
      case 'mutiny': {
        // 铁红套印：底块 + 错位硬影 + 一道斜劈。
        ctx.fillStyle = 'rgba(120, 32, 24, 0.30)';
        ctx.fillRect(x - 10, top - 4, total + 20, size + 16);
        glyphs('rgba(0,0,0,0.7)', 4, 4);
        glyphs('#dfd2b6');
        ctx.strokeStyle = 'rgba(181, 83, 60, 0.92)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 6, top + size - 8);
        ctx.lineTo(x + total + 8, top + 8);
        ctx.stroke();
        ctx.fillStyle = 'rgba(181, 83, 60, 0.9)';
        ctx.fillRect(x - 6, top + size + 8, total * 0.64, 3);
        break;
      }
      case 'truth': {
        // 晨光油墨：暖光 + 双线，像头版压的标题。
        glow(ctx, x + total * 0.5, top + 26, 80, '240, 200, 130', 0.18 * p);
        glyphs('rgba(20, 16, 10, 0.55)', 3, 3);
        glyphs('#f4e7c8');
        ctx.fillStyle = 'rgba(215, 160, 82, 0.92)';
        ctx.fillRect(x - 4, top + size + 6, total + 8, 2);
        ctx.fillStyle = 'rgba(215, 160, 82, 0.5)';
        ctx.fillRect(x - 4, top + size + 10, total * 0.7, 1);
        break;
      }
      case 'autonomy': {
        // 印章：红框压在图上，字像钤进去的。
        ctx.fillStyle = 'rgba(120, 30, 24, 0.22)';
        ctx.fillRect(x - 12, top - 8, total + 24, size + 22);
        ctx.strokeStyle = 'rgba(181, 83, 60, 0.88)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 12.5, top - 8.5, total + 23, size + 21);
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 7.5, top - 3.5, total + 13, size + 11);
        glyphs('#e8c98a');
        break;
      }
      case 'evac': {
        // 冷地描边：雪里只剩轮廓，下面是一条没走完的轨。
        ctx.save();
        ctx.font = `48px "Fusion Pixel 12px Monospaced SC", monospace`;
        glyphs('rgba(8, 14, 18, 0.6)', 2, 2);
        glyphs('rgba(223, 232, 230, 0.10)', 0, 0, 'rgba(196, 224, 224, 0.9)');
        ctx.restore();
        ctx.fillStyle = 'rgba(180, 214, 214, 0.42)';
        ctx.fillRect(x - 4, top + size + 8, total + 8, 1);
        ctx.fillStyle = 'rgba(180, 214, 214, 0.24)';
        ctx.fillRect(x + 18, top + size + 13, total - 16, 1);
        break;
      }
      case 'hold': {
        // 金压凸版：下暗上亮，像城门上的铜字。
        glyphs('rgba(30, 18, 8, 0.8)', 3, 4);
        glyphs('rgba(255, 240, 200, 0.55)', -2, -2);
        glyphs('#e4bd6f');
        ctx.fillStyle = 'rgba(215, 160, 82, 0.85)';
        ctx.fillRect(x, top + size + 7, total, 2);
        break;
      }
      case 'east': {
        // 东缘信号：三色错位，偶尔横向撕裂。
        const j = Math.floor(this.t * 3) % 5 === 0 ? 3 : 0;
        glyphs('rgba(90, 210, 210, 0.7)', -2 - j, 0);
        glyphs('rgba(210, 90, 190, 0.6)', 2 + j, 1);
        glyphs('#e7def2', 0, 0);
        if (flicker > 0.72) {
          const sliceY = top + 18 + Math.floor(flicker * 20);
          ctx.save();
          ctx.beginPath();
          ctx.rect(x - 6, sliceY, total + 12, 6);
          ctx.clip();
          glyphs('rgba(155, 127, 187, 0.95)', 4, 0);
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(155, 127, 187, 0.5)';
        ctx.fillRect(x - 4, top + size + 8, total + 8, 1);
        break;
      }
      case 'silence':
      default: {
        // 沉默：灰字压进雪里，只剩一点轮廓。
        glyphs('rgba(120, 128, 130, 0.18)', 3, 2);
        glyphs('rgba(190, 198, 196, 0.58)');
        ctx.fillStyle = 'rgba(190, 198, 196, 0.18)';
        ctx.fillRect(x - 4, top + size + 8, total + 8, 1);
        break;
      }
    }
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {typeof TONES[keyof typeof TONES]} tone
   * @param {number} p
   */
  #drawProceduralBackdrop(ctx, tone, p) {
    const g = ctx.createLinearGradient(0, 0, 0, 270);
    g.addColorStop(0, tone.top);
    g.addColorStop(0.62, tone.bottom);
    g.addColorStop(1, '#07090b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 480, 270);

    // 低矮的城郭与钟楼，留给画面一条地平线
    ctx.fillStyle = 'rgba(4, 6, 8, 0.82)';
    ctx.beginPath();
    ctx.moveTo(0, 206);
    for (let x = 0; x <= 480; x += 24) {
      const h = 8 + Math.sin(x * 0.07) * 5 + (x % 72 === 0 ? 12 : 0);
      ctx.lineTo(x, 206 - h);
      ctx.lineTo(x + 12, 206 - h);
      ctx.lineTo(x + 12, 206);
    }
    ctx.lineTo(480, 270);
    ctx.lineTo(0, 270);
    ctx.closePath();
    ctx.fill();

    // 钟楼
    ctx.fillStyle = 'rgba(3, 5, 7, 0.92)';
    ctx.fillRect(352, 132, 26, 74);
    ctx.beginPath();
    ctx.moveTo(346, 132);
    ctx.lineTo(365, 110);
    ctx.lineTo(384, 132);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(201, 160, 90, 0.55)';
    ctx.beginPath();
    ctx.arc(365, 150, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(3, 5, 7, 0.98)';
    ctx.fillRect(364, 149, 1, 4);
    ctx.fillRect(365, 152, 3, 1);

    // 天光
    const sunX = this.ending?.id === 'east' ? 430 : 360;
    const sunY = 96;
    const glowP = 0.16 + Math.sin(this.t * 0.4) * 0.03;
    glow(ctx, sunX, sunY, 100, tone.rgb, glowP * p);
    ctx.fillStyle = `rgba(240, 214, 160, ${0.16 * p})`;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 10, 0, Math.PI * 2);
    ctx.fill();

    // 雪地上的两条车辙 / 一条路
    ctx.strokeStyle = `rgba(210, 220, 218, ${0.10 * p})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 270);
    ctx.quadraticCurveTo(210, 230, 240, 202);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(132, 270);
    ctx.quadraticCurveTo(220, 232, 244, 204);
    ctx.stroke();

    // 极远处的一点信号灯
    if (this.ending?.id === 'east') {
      const blink = 0.4 + Math.sin(this.t * 2.2) * 0.3;
      ctx.fillStyle = `rgba(190, 160, 230, ${blink})`;
      ctx.fillRect(438, 118, 2, 2);
    } else {
      const blink = 0.2 + Math.sin(this.t * 1.4) * 0.15;
      ctx.fillStyle = `rgba(220, 150, 70, ${blink})`;
      ctx.fillRect(64, 174, 2, 2);
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {string[]} lines
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {typeof TONES[keyof typeof TONES]} tone
   * @param {number} lineH
   */
  #drawLines(ctx, lines, x, y, w, tone, lineH) {
    ctx.font = FONT_12;
    ctx.fillStyle = tone.ink;
    let cy = y;
    for (const value of lines) {
      const rows = wrapText(ctx, value, w);
      for (const row of rows) {
        ctx.fillText(row, x, cy);
        cy += lineH;
      }
      cy += 4;
    }
  }
}
