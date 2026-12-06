// @ts-check

import { drawCover, drawFilmGrain, drawSnow, drawVignette } from '../art/CinematicArt.js';
import { wrapText } from './text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

/**
 * 每次做完选择后的后果静帧。
 *
 * 不是解释面板：一张全屏像素电影画，底部压一句后果；
 * 画面缓慢推近，点击/空格回到办公室，剩下的对白再继续。
 * 缺图时用程序化雪夜城楼兜底，流程不断。
 */
export class ConsequenceShot {
  constructor() {
    this.visible = false;
    this.t = 0;
    this.key = '';
    this.speaker = '';
    this.caption = '';
    /** @type {HTMLImageElement | null} */
    this.image = null;
    this.hasImage = false;
  }

  /**
   * @param {{
   *   key: string,
   *   speaker?: string,
   *   caption: string,
   *   images?: Record<string, HTMLImageElement>,
   * }} opts
   */
  open({ key, speaker = '', caption, images = {} }) {
    this.visible = true;
    this.t = 0;
    this.key = key;
    this.speaker = speaker;
    this.caption = caption;
    this.image = images?.[key] ?? null;
    this.hasImage = Boolean(this.image);
  }

  close() {
    this.visible = false;
    this.t = 0;
  }

  /** 防手滑：画面出现 0.4 秒后才允许点掉。 */
  ready() {
    return this.visible && this.t >= 0.4;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;

    const inP = Math.min(1, this.t / 0.35);
    // 慢推：8 秒内从 1.035 推到 1.08，几乎看不出来，但画面是活的。
    const push = Math.min(1, this.t / 8);
    const zoom = 1.035 + push * 0.045;
    const panX = 1.5 - push * 3;
    const panY = -1.5 + Math.sin(this.t * 0.09) * 1.2;

    ctx.fillStyle = '#020304';
    ctx.fillRect(0, 0, 480, 270);

    if (this.hasImage) {
      drawCover(ctx, this.image, { zoom, panX, panY, alpha: inP });
    } else {
      this.#drawFallback(ctx, this.t, inP, zoom, panX, panY);
    }

    drawVignette(ctx, 0.52);
    drawFilmGrain(ctx, this.t);
    drawSnow(ctx, this.t, 0.65);

    const outP = Math.max(0, Math.min(1, (this.t - 0.12) / 0.3));
    this.#drawCaption(ctx, outP);
  }

  /**
   * 缺图兜底：雪夜城墙、一排黑窗、只有一扇窗亮着。
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} t
   * @param {number} alpha
   * @param {number} zoom
   * @param {number} panX
   * @param {number} panY
   */
  #drawFallback(ctx, t, alpha, zoom, panX, panY) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(240 + panX, 135 + panY);
    ctx.scale(zoom, zoom);
    ctx.translate(-240, -135);

    const sky = ctx.createLinearGradient(0, 0, 0, 190);
    sky.addColorStop(0, '#0a1116');
    sky.addColorStop(0.55, '#16232a');
    sky.addColorStop(1, '#2b3a3f');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, 520, 310);

    // 远城的屋脊
    ctx.fillStyle = '#0d151a';
    ctx.beginPath();
    ctx.moveTo(-20, 190);
    ctx.lineTo(24, 176);
    ctx.lineTo(62, 182);
    ctx.lineTo(96, 168);
    ctx.lineTo(140, 180);
    ctx.lineTo(188, 172);
    ctx.lineTo(232, 184);
    ctx.lineTo(276, 174);
    ctx.lineTo(324, 184);
    ctx.lineTo(368, 170);
    ctx.lineTo(420, 182);
    ctx.lineTo(500, 176);
    ctx.lineTo(500, 230);
    ctx.lineTo(-20, 230);
    ctx.closePath();
    ctx.fill();

    // 城墙与垛口
    ctx.fillStyle = '#111b20';
    ctx.fillRect(-20, 196, 520, 40);
    for (let x = -12; x < 500; x += 22) {
      ctx.fillRect(x, 189, 12, 9);
    }
    ctx.fillStyle = 'rgba(196, 214, 218, 0.10)';
    ctx.fillRect(-20, 196, 520, 1);

    // 一扇还亮着的窗
    const windowGlow = ctx.createRadialGradient(308, 174, 1, 308, 174, 34);
    windowGlow.addColorStop(0, 'rgba(255, 190, 110, 0.30)');
    windowGlow.addColorStop(0.45, 'rgba(240, 158, 70, 0.10)');
    windowGlow.addColorStop(1, 'rgba(240, 158, 70, 0)');
    ctx.fillStyle = windowGlow;
    ctx.fillRect(270, 136, 76, 76);
    ctx.fillStyle = '#0b1216';
    ctx.fillRect(301, 164, 15, 21);
    ctx.fillStyle = '#e8a24a';
    ctx.fillRect(305, 169, 6, 6);
    ctx.fillStyle = 'rgba(255, 196, 120, 0.55)';
    ctx.fillRect(306, 170, 4, 4);

    // 雪地
    const ground = ctx.createLinearGradient(0, 226, 0, 280);
    ground.addColorStop(0, '#5b6d70');
    ground.addColorStop(1, '#2f3e42');
    ctx.fillStyle = ground;
    ctx.fillRect(-20, 228, 520, 60);
    ctx.fillStyle = 'rgba(232, 240, 236, 0.28)';
    ctx.fillRect(-20, 228, 520, 1);

    // 近处一个站定的人影：不画脸
    ctx.fillStyle = 'rgba(3, 6, 8, 0.92)';
    ctx.beginPath();
    ctx.ellipse(118, 250, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(114, 218, 8, 30);
    ctx.beginPath();
    ctx.arc(118, 214, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(110, 222, 16, 5);

    // 远处炮火的一次呼吸
    const pulse = Math.max(0, Math.sin(t * 0.55) - 0.72) / 0.28;
    if (pulse > 0) {
      ctx.fillStyle = `rgba(255, 146, 64, ${0.10 * pulse})`;
      ctx.fillRect(-20, 150, 520, 40);
    }

    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} alpha
   */
  #drawCaption(ctx, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(0, 168, 0, 270);
    grad.addColorStop(0, 'rgba(2, 3, 5, 0)');
    grad.addColorStop(0.32, 'rgba(2, 3, 5, 0.66)');
    grad.addColorStop(1, 'rgba(2, 3, 5, 0.94)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 168, 480, 102);

    ctx.fillStyle = 'rgba(223, 162, 60, 0.42)';
    ctx.fillRect(48, 196, 384, 1);
    ctx.fillStyle = 'rgba(143, 47, 39, 0.9)';
    ctx.fillRect(48, 204, 2, 28);

    let textY = 206;
    if (this.speaker) {
      ctx.font = FONT_8;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#c9a05a';
      ctx.fillText(this.speaker, 58, 202);
      textY = 216;
    }

    ctx.font = FONT_12;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const rows = wrapText(ctx, this.caption, 392).slice(0, 2);
    for (let i = 0; i < rows.length; i += 1) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.fillText(rows[i], 59, textY + i * 15 + 1);
      ctx.fillStyle = '#ece5d3';
      ctx.fillText(rows[i], 58, textY + i * 15);
    }

    if (this.ready()) {
      const pulse = 0.45 + Math.sin(this.t * 4) * 0.22;
      ctx.font = FONT_8;
      ctx.textAlign = 'right';
      ctx.fillStyle = `rgba(200, 210, 215, ${pulse})`;
      ctx.fillText('点击继续', 432, 250);
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }

  snapshot() {
    return {
      visible: this.visible,
      key: this.key,
      speaker: this.speaker,
      caption: this.caption,
      hasImage: this.hasImage,
      ready: this.ready(),
    };
  }
}
