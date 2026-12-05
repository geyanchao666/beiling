// @ts-check

import { Scene } from './Scene.js';

/**
 * 场景栈。
 * 策略：只更新栈顶场景；从底到顶全部渲染。
 * 这样以后加菜单/UI 覆盖层时，下层世界仍然可见，逻辑只由最上层接管。
 */
export class SceneStack {
  /** @type {Scene[]} */
  #scenes = [];

  get size() {
    return this.#scenes.length;
  }

  get top() {
    return this.#scenes[this.#scenes.length - 1] ?? null;
  }

  /** @param {Scene} scene */
  push(scene) {
    this.#scenes.push(scene);
    scene.onEnter(this);
    return scene;
  }

  pop() {
    const scene = this.#scenes.pop() ?? null;
    if (scene) scene.onExit();
    return scene;
  }

  /** @param {Scene} scene */
  replace(scene) {
    while (this.#scenes.length > 0) this.pop();
    return this.push(scene);
  }

  /** @param {number} dt */
  update(dt) {
    const top = this.top;
    if (top) top.update(dt);
  }

  /**
   * @param {import('../render/Renderer2D.js').Renderer2D} renderer
   * @param {number} alpha
   */
  render(renderer, alpha) {
    for (let i = 0; i < this.#scenes.length; i += 1) {
      this.#scenes[i].render(renderer, alpha);
    }
  }
}
