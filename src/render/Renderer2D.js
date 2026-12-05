// @ts-check

/**
 * 2D 渲染器。场景只依赖这几个方法，以后换成 WebGL 时场景代码不用动。
 * 当前实现是 Canvas 2D；clear() 每帧调用一次。
 */
export class Renderer2D {
  /** @type {CanvasSurfaceLike} */
  #surface;
  /** @type {CanvasRenderingContext2D} */
  #ctx;

  /**
   * @param {{ width: number, height: number, dpr: number, ctx: CanvasRenderingContext2D }} surface
   */
  constructor(surface) {
    this.#surface = surface;
    this.#ctx = surface.ctx;
  }

  get width() {
    return this.#surface.width;
  }

  get height() {
    return this.#surface.height;
  }

  get dpr() {
    return this.#surface.dpr;
  }

  /**
   * Canvas 2D 上下文。仅当前 2D 后端暴露；场景用它绘制图形与文字。
   * 换渲染后端时，由新后端提供等价接口，场景代码再统一迁移。
   */
  get ctx() {
    return this.#ctx;
  }

  /**
   * 清空整个帧缓冲。这里必须每次都写 fillStyle：场景会直接改 ctx.fillStyle，
   * 类里再缓存就会用上一帧残留的颜色清屏（曾导致画面底部露出对白文字色）。
   * @param {string} [color]
   */
  clear(color = '#000000') {
    const ctx = this.#ctx;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, this.#surface.width, this.#surface.height);
  }
}

/**
 * @typedef {{ width: number, height: number, dpr: number, ctx: CanvasRenderingContext2D }} CanvasSurfaceLike
 */
