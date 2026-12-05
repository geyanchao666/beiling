// @ts-check

/**
 * 经典像素游戏的文字哔声：短方波，零素材。
 *
 * 浏览器要求用户手势后才能出声，所以不能在构造时创建 AudioContext；
 * 由场景在第一次按键/点击时调用 unlock()，之后 blip() 才有声音。
 * 没有 WebAudio 或自动播放被拦截时静默降级，不影响游戏。
 */
export class TextBlip {
  /** @type {AudioContext | null} */
  ctx = null;
  /** @type {GainNode | null} */
  master = null;
  muted = false;
  /** 已经真正发声的次数，供无头测试判断字幕有没有出哔声。 */
  blipCount = 0;

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.master = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /**
   * 一声短哔。默认 30ms，刚好是“滴”而不是“嘟”。
   * @param {number} [freq]
   * @param {number} [duration]
   */
  blip(freq = 640, duration = 0.03) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted || ctx.state !== 'running') return;

    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t0);
    // 起音 4ms、指数衰减，避免爆音；方波保持 8-bit 味。
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.05, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
    this.blipCount += 1;
  }
}
