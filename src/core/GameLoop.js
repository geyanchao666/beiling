// @ts-check

/**
 * 固定步长游戏循环。
 *
 * - update 固定按 fixedHz 调用，逻辑与帧率解耦；
 * - render 每次 rAF 调用一次，带插值系数 alpha（0..1）；
 * - 掉帧时最多补 maxUpdates 步，防止"死亡螺旋"；
 * - 切到后台时暂停 rAF，回来时重置计时器，避免一次性补一大堆步骤。
 *
 * 热路径（每帧）里不创建对象：stats 对象复用。
 */
export class GameLoop {
  /** @type {(dt: number) => void} */
  #update;
  /** @type {(alpha: number) => void} */
  #render;
  /** @type {((stats: LoopStats) => void) | null} */
  #stats;

  #fixedStep;
  #maxFrameTime;
  #maxUpdates;
  #statsInterval;

  #running = false;
  #rafId = 0;
  #lastTime = 0;
  #accumulator = 0;
  #statsTimer = 0;
  #pausedByVisibility = false;

  #frameCount = 0;
  #frameTimeSum = 0;

  /** 复用的统计对象，避免每帧分配。 */
  #statsObj = /** @type {LoopStats} */ ({ fps: 0, frameMs: 0, updates: 0 });

  /**
   * @param {{
   *   update: (dt: number) => void,
   *   render: (alpha: number) => void,
   *   stats?: (stats: LoopStats) => void,
   *   fixedHz?: number,
   *   maxFrameTime?: number,
   *   maxUpdates?: number,
   *   statsHz?: number,
   * }} options
   */
  constructor({
    update,
    render,
    stats = null,
    fixedHz = 60,
    maxFrameTime = 0.25,
    maxUpdates = 5,
    statsHz = 4,
  }) {
    this.#update = update;
    this.#render = render;
    this.#stats = stats;
    this.#fixedStep = 1 / fixedHz;
    this.#maxFrameTime = maxFrameTime;
    this.#maxUpdates = maxUpdates;
    this.#statsInterval = 1 / statsHz;

    document.addEventListener('visibilitychange', this.#onVisibilityChange);
  }

  get running() {
    return this.#running;
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#lastTime = performance.now();
    this.#accumulator = 0;
    this.#rafId = requestAnimationFrame(this.#frame);
  }

  stop() {
    this.#running = false;
    if (this.#rafId) {
      cancelAnimationFrame(this.#rafId);
      this.#rafId = 0;
    }
  }

  #onVisibilityChange = () => {
    if (!this.#running) return;
    if (document.hidden) {
      this.#pausedByVisibility = true;
      if (this.#rafId) {
        cancelAnimationFrame(this.#rafId);
        this.#rafId = 0;
      }
    } else if (this.#pausedByVisibility) {
      this.#pausedByVisibility = false;
      this.#lastTime = performance.now();
      this.#accumulator = 0;
      this.#rafId = requestAnimationFrame(this.#frame);
    }
  };

  #frame = (now) => {
    this.#rafId = 0;

    let frameTime = (now - this.#lastTime) / 1000;
    this.#lastTime = now;

    // 首帧或长卡顿：钳制，避免一次补太多步。
    if (frameTime > this.#maxFrameTime) frameTime = this.#maxFrameTime;
    if (frameTime < 0) frameTime = 0;

    this.#accumulator += frameTime;

    let updates = 0;
    while (this.#accumulator >= this.#fixedStep && updates < this.#maxUpdates) {
      this.#update(this.#fixedStep);
      this.#accumulator -= this.#fixedStep;
      updates += 1;
    }
    // 补步用尽仍有积压：丢弃余量，保持实时。
    if (this.#accumulator > this.#fixedStep * this.#maxUpdates) {
      this.#accumulator = 0;
    }

    const alpha = this.#accumulator / this.#fixedStep;
    this.#render(alpha);

    this.#frameCount += 1;
    this.#frameTimeSum += frameTime;
    this.#statsTimer += frameTime;
    if (this.#stats) {
      if (this.#statsTimer >= this.#statsInterval) {
        this.#statsObj.fps = Math.round(this.#frameCount / this.#statsTimer);
        this.#statsObj.frameMs = (this.#frameTimeSum / this.#frameCount) * 1000;
        this.#statsObj.updates = updates;
        this.#stats(this.#statsObj);
        this.#frameCount = 0;
        this.#frameTimeSum = 0;
        this.#statsTimer = 0;
      }
    }

    this.#rafId = requestAnimationFrame(this.#frame);
  };
}

/**
 * @typedef {{ fps: number, frameMs: number, updates: number }} LoopStats
 */
