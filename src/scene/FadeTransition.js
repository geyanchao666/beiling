// @ts-check

/**
 * 全局淡出/淡入转场。
 * - 先压黑旧场景，再替换，再从黑里淡出新场景
 * - 只允许一个转场排队，避免连点导致场景堆叠
 */
export class FadeTransition {
  /**
   * @param {import('./SceneStack.js').SceneStack} scenes
   * @param {{ outDur?: number, inDur?: number }} [opts]
   */
  constructor(scenes, { outDur = 0.34, inDur = 0.46 } = {}) {
    this.scenes = scenes;
    this.outDur = outDur;
    this.inDur = inDur;
    /** @type {{ phase:'out'|'in', t:number, scene:import('./Scene.js').Scene } | null} */
    this.state = null;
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
    if (this.state) return false;
    this.state = { phase: 'out', t: 0, scene };
    return true;
  }

  /** @param {number} dt */
  update(dt) {
    const s = this.state;
    if (!s) return;
    s.t += dt;
    if (s.phase === 'out' && s.t >= this.outDur) {
      this.scenes.replace(s.scene);
      s.phase = 'in';
      s.t = 0;
    } else if (s.phase === 'in' && s.t >= this.inDur) {
      this.state = null;
    }
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const s = this.state;
    if (!s) return;
    let alpha;
    if (s.phase === 'out') {
      alpha = Math.min(1, s.t / this.outDur);
    } else {
      alpha = 1 - Math.min(1, s.t / this.inDur);
    }
    // smoothstep，避免机械的线性黑幕
    alpha = alpha * alpha * (3 - 2 * alpha);
    const ctx = renderer.ctx;
    ctx.fillStyle = `rgba(2, 4, 7, ${alpha})`;
    ctx.fillRect(0, 0, 480, 270);
  }
}
