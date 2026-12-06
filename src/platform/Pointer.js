// @ts-check

/**
 * 鼠标/触控：把 client 坐标交给 PixelScreen 换算成 480×270 逻辑坐标。
 * 只分发"移动/点击"，由当前场景自己决定命中什么。
 */
export class Pointer {
  /**
   * @param {import('../render/PixelScreen.js').PixelScreen} pixel
   * @param {EventTarget} [target]
   */
  constructor(pixel, target = window) {
    this.pixel = pixel;
    /** @type {{ x:number, y:number }} */
    this.pos = { x: -1, y: -1 };
    /** @type {Array<(pos:{x:number,y:number})=>void>} */
    this.moveHandlers = [];
    /** @type {Array<(pos:{x:number,y:number})=>void>} */
    this.clickHandlers = [];
    /** @type {Array<(pos:{x:number,y:number})=>void>} */
    this.upHandlers = [];

    target.addEventListener('mousemove', (e) => {
      const p = this.pixel.clientToLogical(
        /** @type {MouseEvent} */ (e).clientX,
        /** @type {MouseEvent} */ (e).clientY,
      );
      this.pos = p;
      for (const fn of this.moveHandlers) fn(p);
    });
    target.addEventListener('mousedown', (e) => {
      const me = /** @type {MouseEvent} */ (e);
      const p = this.pixel.clientToLogical(me.clientX, me.clientY);
      for (const fn of this.clickHandlers) fn(p);
    });
    target.addEventListener('mouseup', (e) => {
      const me = /** @type {MouseEvent} */ (e);
      const p = this.pixel.clientToLogical(me.clientX, me.clientY);
      for (const fn of this.upHandlers) fn(p);
    });
  }

  /**
   * @param {(pos:{x:number,y:number})=>void} fn
   * @returns {() => void}
   */
  onMove(fn) {
    this.moveHandlers.push(fn);
    return () => {
      const at = this.moveHandlers.indexOf(fn);
      if (at >= 0) this.moveHandlers.splice(at, 1);
    };
  }

  /**
   * 松开左键。拖拽（如沙盘预备队）在 onUp 里落位。
   * @param {(pos:{x:number,y:number})=>void} fn
   * @returns {() => void}
   */
  onUp(fn) {
    this.upHandlers.push(fn);
    return () => {
      const at = this.upHandlers.indexOf(fn);
      if (at >= 0) this.upHandlers.splice(at, 1);
    };
  }

  /**
   * @param {(pos:{x:number,y:number})=>void} fn
   * @returns {() => void}
   */
  onClick(fn) {
    this.clickHandlers.push(fn);
    return () => {
      const at = this.clickHandlers.indexOf(fn);
      if (at >= 0) this.clickHandlers.splice(at, 1);
    };
  }
}
