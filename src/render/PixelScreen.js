// @ts-check

/**
 * 低分辨率像素画布。
 *
 * 游戏内部固定按 480×270 绘制，最后整数倍放大贴到显示画布上：
 * - 不做任何平滑，保证每个像素是硬边方块；
 * - 尽量整数倍缩放，剩余区域留黑边，避免像素大小不均。
 */
export class PixelScreen {
  width;
  height;
  dpr = 1;
  /** @type {HTMLCanvasElement} */
  canvas;
  /** @type {CanvasRenderingContext2D} */
  ctx;

  /**
   * @param {number} [width]
   * @param {number} [height]
   */
  constructor(width = 480, height = 270) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    // 必须用带 alpha 的上下文：不透明画布会让 Chrome 对 12px 中文启用
    // 次像素抗锯齿，放大后字边出现彩色条纹。每帧都会整屏清色，不影响背景。
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  /**
   * @param {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }} display
   */
  present(display) {
    const ctx = display.ctx;
    const pw = display.canvas.width;
    const ph = display.canvas.height;
    // 只用整数倍放大：非整数倍会让像素大小不均，12px 文字尤其糊。
    // 窗口差一点点就能放下更高一档时，允许裁掉极窄的边缘，尽量填满。
    const raw = Math.min(pw / this.width, ph / this.height);
    const fit = Math.floor(raw);
    const next = fit + 1;
    const overX = this.width * next - pw;
    const overY = this.height * next - ph;
    const cropOk = fit >= 1 && overX >= 0 && overY >= 0
      && overX <= pw * 0.02 && overY <= ph * 0.02;
    const scale = raw < 1 ? raw : (cropOk ? next : fit);
    const dw = Math.round(this.width * scale);
    const dh = Math.round(this.height * scale);
    const dx = Math.floor((pw - dw) / 2);
    const dy = Math.floor((ph - dh) / 2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, pw, ph);
    ctx.drawImage(this.canvas, dx, dy, dw, dh);

    // 记录最近一次呈现的映射，供鼠标坐标换算使用。
    this.presented = { display, dx, dy, scale };
  }

  /**
   * 把浏览器 client 坐标换算成 480×270 逻辑坐标。
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{ x: number, y: number }}
   */
  clientToLogical(clientX, clientY) {
    const p = this.presented;
    if (!p) return { x: -1, y: -1 };
    const rect = p.display.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: -1, y: -1 };
    const scaleX = p.display.canvas.width / rect.width;
    const scaleY = p.display.canvas.height / rect.height;
    const deviceX = (clientX - rect.left) * scaleX;
    const deviceY = (clientY - rect.top) * scaleY;
    return { x: (deviceX - p.dx) / p.scale, y: (deviceY - p.dy) / p.scale };
  }
}
