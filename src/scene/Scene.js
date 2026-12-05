// @ts-check

/**
 * 场景基类。生命周期钩子全部为空，由子类按需覆盖。
 * 约束：update 只做逻辑，render 只做绘制，不要在 update 里碰 DOM。
 */
export class Scene {
  /** @type {string} */
  name;

  /** @param {string} [name] */
  constructor(name = 'Scene') {
    this.name = name;
  }

  /** 被压入场景栈时调用。 @param {import('./SceneStack.js').SceneStack} _stack */
  onEnter(_stack) {}

  /** 被弹出时调用。 */
  onExit() {}

  /** 固定步长逻辑更新。 @param {number} _dt 秒 */
  update(_dt) {}

  /**
   * 渲染。
   * @param {import('../render/Renderer2D.js').Renderer2D} _renderer
   * @param {number} _alpha 0..1，用于在两个逻辑帧之间插值
   */
  render(_renderer, _alpha) {}
}
