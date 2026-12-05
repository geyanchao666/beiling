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
    const cssWidth = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const cssHeight = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const pixelWidth = Math.max(1, Math.floor(cssWidth * dpr));
    const pixelHeight = Math.max(1, Math.floor(cssHeight * dpr));

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }

    this.width = cssWidth;
    this.height = cssHeight;
    this.dpr = dpr;

    // width/height 赋值会重置 context 状态，所以每次都重新设置变换。
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }
}
