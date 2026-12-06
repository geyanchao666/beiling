// @ts-check

/**
 * 全局转场：旧场景定格，新场景从下面淡入。
 * - 不再用整屏黑幕硬切：先让旧场景继续走一小会儿，再把它定格成一张图，
 *   叠在新场景上淡出；像素不缩放，保持硬边。
 * - 只允许一个场景转场排队；开局的黑幕淡入可以被第一次真正的转场打断。
 */
export class FadeTransition {
  /**
   * @param {import('./SceneStack.js').SceneStack} scenes
   * @param {{ outDur?: number, inDur?: number }} [opts]
   */
  constructor(scenes, { outDur = 0.18, inDur = 0.62 } = {}) {
    this.scenes = scenes;
    this.outDur = outDur;
    this.inDur = inDur;
    /**
     * @type {{
     *   phase:'out'|'in', t:number, scene:import('./Scene.js').Scene | null,
     *   outDur:number, inDur:number,
     * } | null}
     */
    this.state = null;
    /** @type {HTMLCanvasElement | null} */
    this.snap = null;
    /** @type {CanvasRenderingContext2D | null} */
    this.snapCtx = null;
  }

  get busy() {
    return this.state !== null;
  }

  get phase() {
    return this.state?.phase ?? null;
  }

  /**
   * @param {import('./Scene.js').Scene} scene
   * @returns {boolean}
   */
  to(scene) {
    const s = this.state;
    // 开局黑幕还在淡入时，允许第一次真正的转场直接接管；其他情况排队。
    if (s && !(s.phase === 'in' && s.scene === null)) return false;
    this.state = {
      phase: 'out', t: 0, scene, outDur: this.outDur, inDur: this.inDur,
    };
    return true;
  }

  /**
   * 从全黑淡入当前场景，用于游戏第一帧。
   * @param {number} [dur]
   * @returns {boolean}
   */
  fromBlack(dur = 0.8) {
    if (this.state) return false;
    this.state = {
      phase: 'in', t: 0, scene: null, outDur: 0, inDur: dur,
    };
    return true;
  }

  /** @param {number} dt */
  update(dt) {
    const s = this.state;
    if (!s) return;
    s.t += dt;
    if (s.phase === 'out' && s.t >= s.outDur) {
      if (s.scene) this.scenes.replace(s.scene);
      s.phase = 'in';
      s.t = 0;
    } else if (s.phase === 'in' && s.t >= s.inDur) {
      this.state = null;
    }
  }

  /** @returns {CanvasRenderingContext2D | null} */
  #ensureSnap() {
    if (!this.snap) {
      this.snap = document.createElement('canvas');
      this.snap.width = 480;
      this.snap.height = 270;
      this.snapCtx = this.snap.getContext('2d');
      if (this.snapCtx) this.snapCtx.imageSmoothingEnabled = false;
    }
    return this.snapCtx;
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const s = this.state;
    if (!s) return;
    const ctx = renderer.ctx;

    if (s.phase === 'out') {
      // 旧场景还在跑；每帧抓一张，换场时用最后一帧定格。
      const snapCtx = this.#ensureSnap();
      if (snapCtx) {
        snapCtx.clearRect(0, 0, 480, 270);
        snapCtx.drawImage(ctx.canvas, 0, 0, 480, 270);
      }
      return;
    }

    const p = Math.min(1, s.t / s.inDur);
    const a = 1 - p * p * (3 - 2 * p);

    if (s.scene === null) {
      // 开局黑幕淡入
      ctx.fillStyle = `rgba(2, 4, 7, ${a})`;
      ctx.fillRect(0, 0, 480, 270);
      return;
    }

    if (a > 0.001 && this.snap) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.drawImage(this.snap, 0, 0, 480, 270);
      ctx.restore();
    }

    // 转场中段压一点暗角，叠化不至于像两张图简单相加。
    const v = Math.sin(p * Math.PI);
    if (v > 0.001) {
      const g = ctx.createRadialGradient(240, 140, 60, 240, 140, 260);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.7, `rgba(4, 7, 10, ${0.10 * v})`);
      g.addColorStop(1, `rgba(2, 4, 7, ${0.22 * v})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 480, 270);
    }
  }
}
