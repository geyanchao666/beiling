// @ts-check

/**
 * 画布表面：负责 backing store 尺寸、DPR 和窗口缩放。
 * 对渲染层暴露的坐标一律是 CSS 像素，渲染器不需要关心 DPR。
 */
export class CanvasSurface {
  /** @type {HTMLCanvasElement} */
  canvas;

  /** @type {CanvasRenderingContext2D} */
  ctx;

  /** CSS 像素宽度 */
  width = 0;
  /** CSS 像素高度 */
  height = 0;
  dpr = 1;

  /** @type {number} */
  #maxDpr;
  #resizeQueued = false;

  #onResize = () => {
    if (this.#resizeQueued) return;
    this.#resizeQueued = true;
    requestAnimationFrame(() => {
      this.#resizeQueued = false;
      this.#applySize();
    });
  };

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ maxDpr?: number }} [options]
   */
  constructor(canvas, { maxDpr = 2 } = {}) {
    this.canvas = canvas;
    this.#maxDpr = maxDpr;

    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;

    window.addEventListener('resize', this.#onResize, { passive: true });
    window.addEventListener('orientationchange', this.#onResize, { passive: true });
    this.#applySize();
  }

  #applySize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.#maxDpr);
    // 用视口而不是 canvas.clientWidth：一旦把 CSS 尺寸改成精确值，
    // clientWidth 就不再反映窗口大小，窗口放大时画布会卡在旧尺寸。
    const cssWidth = Math.max(1, window.innerWidth);
    const cssHeight = Math.max(1, window.innerHeight);
    const pixelWidth = Math.max(1, Math.floor(cssWidth * dpr));
    const pixelHeight = Math.max(1, Math.floor(cssHeight * dpr));

    // 让 CSS 尺寸正好落在 backing store 的设备像素网格上。
    // 1366×768@125% 这类窗口的 CSS 宽 × DPR 会带 0.5px 小数，
    // 浏览器合成时会把整张画布再缩放一次，字边就发虚。
    const exactWidth = pixelWidth / dpr;
    const exactHeight = pixelHeight / dpr;
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    if (this.canvas.style.width !== `${exactWidth}px`
      || this.canvas.style.height !== `${exactHeight}px`) {
      this.canvas.style.width = `${exactWidth}px`;
      this.canvas.style.height = `${exactHeight}px`;
    }

    this.width = exactWidth;
    this.height = exactHeight;
    this.dpr = dpr;

    // width/height 赋值会重置 context 状态，所以每次都重新设置变换。
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }
}
