// @ts-check

/**
 * 键盘输入。
 * - 记录当前按下的键（isDown 查询）；
 * - onPress 注册"按下一次"回调，长按不重复触发；
 * - 只对注册过的键 preventDefault，避免抢走浏览器快捷键；
 * - 窗口失焦时清空，防止卡键。
 */
export class Keyboard {
  /** @type {Set<string>} */
  #down = new Set();
  /** @type {Map<string, Set<() => void>>} */
  #pressHandlers = new Map();

  constructor(target = window) {
    target.addEventListener('keydown', this.#onKeyDown);
    target.addEventListener('keyup', this.#onKeyUp);
    target.addEventListener('blur', this.#clear);
  }

  /** @param {string} code KeyboardEvent.code，如 'F1'、'KeyW' */
  isDown(code) {
    return this.#down.has(code);
  }

  /**
   * @param {string} code
   * @param {() => void} handler
   * @returns {() => void} 取消注册
   */
  onPress(code, handler) {
    let set = this.#pressHandlers.get(code);
    if (!set) {
      set = new Set();
      this.#pressHandlers.set(code, set);
    }
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  #onKeyDown = (event) => {
    const handlers = this.#pressHandlers.get(event.code);
    if (handlers) event.preventDefault();
    if (event.repeat) return;
    this.#down.add(event.code);
    if (handlers) {
      // 快照：避免同一次按键里场景切换后新注册的处理器被重复触发。
      for (const handler of [...handlers]) handler();
    }
  };

  #onKeyUp = (event) => {
    this.#down.delete(event.code);
  };

  #clear = () => {
    this.#down.clear();
  };
}
