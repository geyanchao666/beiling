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
  /** @type {GainNode | null} */
  musicBus = null;
  /** @type {GainNode | null} */
  sfxBus = null;
  muted = false;
  /** 0..1；标题页设置会写进这里，解锁后立即生效。 */
  volumes = { master: 0.7, music: 1, sfx: 0.8 };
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
        this.musicBus = this.ctx.createGain();
        this.sfxBus = this.ctx.createGain();
        this.musicBus.connect(this.master);
        this.sfxBus.connect(this.master);
        this.applyVolumes();
      } catch {
        this.ctx = null;
        this.master = null;
        this.musicBus = null;
        this.sfxBus = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /** 音乐/音效走独立总线，主音量再统一压一层。 */
  applyVolumes() {
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.60 * this.volumes.master;
    // 音乐总线只做线性衰减；BGM 底增益在 Sfx.startMusic 里给足，
    // 这样滑杆从 100% 往下调时每一档都听得出变化。
    if (this.musicBus) this.musicBus.gain.value = this.volumes.music;
    if (this.sfxBus) this.sfxBus.gain.value = this.volumes.sfx;
  }

  /** @param {Partial<{master:number,music:number,sfx:number}>} next */
  setVolumes(next) {
    this.volumes = { ...this.volumes, ...next };
    this.applyVolumes();
  }

  /** 未解锁时退回 master，保证音频不会因为总线没建好而静音。 */
  get sfxOut() { return this.sfxBus || this.master; }

  /** @returns {GainNode | null} */
  get musicOut() { return this.musicBus || this.master; }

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
    gain.connect(this.sfxOut);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
    this.blipCount += 1;
  }
}
