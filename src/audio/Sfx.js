// @ts-check

/**
 * 零素材环境音：脚步、阀门、水流、楼梯、开门、枪声、军车。
 *
 * 复用 TextBlip 的 AudioContext 和 master，不另开音频上下文；
 * 所有声音都是合成的，因此没有加载失败的问题。
 * 浏览器没解锁音频时静默降级。
 */
export class Sfx {
  /** @param {import('./TextBlip.js').TextBlip} audio */
  constructor(audio) {
    this.audio = audio;
    /** @type {AudioBuffer | null} */
    this.noiseBuffer = null;
  }

  #ctx() {
    const audio = this.audio;
    if (!audio || !audio.ctx || !audio.master || audio.muted) return null;
    if (audio.ctx.state !== 'running') return null;
    return audio.ctx;
  }

  /** 1.2 秒的棕噪声，做脚步/水/枪声的底子。 */
  #noise(ctx) {
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.62 + white * 0.38;
        data[i] = last;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  #envelope(gain, t0, peak, attack, decay) {
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  #click(ctx, t0, peak, freq) {
    const src = ctx.createBufferSource();
    src.buffer = this.#noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 2.2;
    const gain = ctx.createGain();
    this.#envelope(gain, t0, peak, 0.002, 0.03);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.audio.master);
    src.start(t0);
    src.stop(t0 + 0.05);
  }

  /** 签字：一记闷响 + 纸面摩擦。 */
  stamp() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(104, t0);
    thump.frequency.exponentialRampToValueAtTime(44, t0 + 0.22);
    const tg = ctx.createGain();
    this.#envelope(tg, t0, 0.16, 0.004, 0.26);
    thump.connect(tg);
    tg.connect(this.audio.master);
    thump.start(t0);
    thump.stop(t0 + 0.3);
    this.#click(ctx, t0 + 0.01, 0.02, 900);
    this.#click(ctx, t0 + 0.08, 0.012, 1500);
    const scratch = ctx.createBufferSource();
    scratch.buffer = this.#noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 1.2;
    const sg = ctx.createGain();
    this.#envelope(sg, t0 + 0.05, 0.018, 0.01, 0.18);
    scratch.connect(bp);
    bp.connect(sg);
    sg.connect(this.audio.master);
    scratch.start(t0 + 0.05);
    scratch.stop(t0 + 0.28);
  }

  /** 翻纸。 */
  paper() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.#noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, t0);
    bp.frequency.linearRampToValueAtTime(3200, t0 + 0.18);
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    this.#envelope(g, t0, 0.028, 0.008, 0.2);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.audio.master);
    src.start(t0);
    src.stop(t0 + 0.24);
  }

  /** 钟声：两声衰减的正弦，带一点金属泛音。 */
  bell() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (const [freq, gainV, dur] of [[523, 0.06, 1.6], [784, 0.03, 1.1], [1046, 0.012, 0.8]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const g = ctx.createGain();
      this.#envelope(g, t0, gainV, 0.006, dur);
      osc.connect(g);
      g.connect(this.audio.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
  }

  /** 低频通风底噪，循环；浏览器未解锁时静默。 */
  startAmbient() {
    const ctx = this.#ctx();
    if (!ctx || this.ambient) return;
    const src = ctx.createBufferSource();
    src.buffer = this.#noise(ctx);
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.014, ctx.currentTime + 1.2);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.audio.master);
    src.start();
    this.ambient = { src, g };
  }

  stopAmbient() {
    if (!this.ambient) return;
    const ctx = this.ctx();
    if (!ctx) { this.ambient = null; return; }
    const { src, g } = this.ambient;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    try { src.stop(ctx.currentTime + 0.7); } catch { /* ignore */ }
    this.ambient = null;
  }

  ctx() { return this.#ctx(); }

  /** 按台词里的 sound 字段分发。 */
  play(name) {
    switch (name) {
      case 'gunshot': this.gunshot(); break;
      case 'truck': this.truck(); break;
      case 'stamp': this.stamp(); break;
      case 'paper': this.paper(); break;
      case 'bell': this.bell(); break;
      case 'valve': this.valve(); break;
      case 'water': this.water(); break;
      case 'door': this.door(); break;
      case 'step': this.step(); break;
      case 'ring': this.ring(); break;
      case 'artillery': this.artillery(); break;
      case 'click': this.click(); break;
      default: break;
    }
  }

  /** 老式电话铃：两短声，带一点机械颤。 */
  ring() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (let burst = 0; burst < 2; burst += 1) {
      const start = t0 + burst * 0.19;
      for (const freq of [1060, 1320]) {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, start);
        // 20Hz 颤音，让铃声像机械铃而不是电子音
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(20, start);
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 18;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        const g = ctx.createGain();
        this.#envelope(g, start, 0.018, 0.004, 0.13);
        osc.connect(g);
        g.connect(this.audio.master);
        osc.start(start);
        osc.stop(start + 0.15);
        lfo.start(start);
        lfo.stop(start + 0.15);
      }
    }
  }

  /** 远处炮击：低频胸腔感 + 窗玻璃轻震。 */
  artillery() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(54, t0);
    boom.frequency.exponentialRampToValueAtTime(26, t0 + 0.9);
    const bg = ctx.createGain();
    this.#envelope(bg, t0, 0.09, 0.008, 1.0);
    boom.connect(bg);
    bg.connect(this.audio.master);
    boom.start(t0);
    boom.stop(t0 + 1.05);

    const rumble = ctx.createBufferSource();
    rumble.buffer = this.#noise(ctx);
    rumble.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 160;
    const rg = ctx.createGain();
    this.#envelope(rg, t0, 0.022, 0.02, 0.9);
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(this.audio.master);
    rumble.start(t0);
    rumble.stop(t0 + 1.0);
  }

  /** 短促的开关/摘机声。 */
  click(freq = 1200) {
    const ctx = this.#ctx();
    if (!ctx) return;
    this.#click(ctx, ctx.currentTime, 0.02, freq);
  }

  /** 脚步声：金属管道上更脆，街面上更闷。音量刻意压得很低。 */
  step(surface = 'metal') {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.#noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = surface === 'metal' ? 820 : 430;
    bp.Q.value = 1.6;
    const gain = ctx.createGain();
    this.#envelope(gain, t0, 0.026, 0.004, 0.055);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.audio.master);
    src.start(t0);
    src.stop(t0 + 0.08);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(surface === 'metal' ? 92 : 70, t0);
    const tg = ctx.createGain();
    this.#envelope(tg, t0, 0.016, 0.003, 0.05);
    thump.connect(tg);
    tg.connect(this.audio.master);
    thump.start(t0);
    thump.stop(t0 + 0.07);
  }

  /** 阀门：锈住的转轮 + 几声棘轮。 */
  valve() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, t0);
    osc.frequency.linearRampToValueAtTime(154, t0 + 0.3);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 560;
    bp.Q.value = 5;
    const gain = ctx.createGain();
    this.#envelope(gain, t0, 0.022, 0.02, 0.3);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.audio.master);
    osc.start(t0);
    osc.stop(t0 + 0.35);
    for (let i = 0; i < 5; i += 1) {
      this.#click(ctx, t0 + 0.04 + i * 0.075, 0.011, 1500 + i * 130);
    }
  }

  /** 水流：先是冲出来的水头，再收细。 */
  water(duration = 1.4) {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.#noise(ctx);
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 260;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.034, t0 + 0.08);
    gain.gain.setValueAtTime(0.034, t0 + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(this.audio.master);
    src.start(t0);
    src.stop(t0 + duration + 0.05);
  }

  /** 铁门：门轴吱呀，最后一下闩响。 */
  door() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, t0);
    osc.frequency.linearRampToValueAtTime(54, t0 + 0.36);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;
    const gain = ctx.createGain();
    this.#envelope(gain, t0, 0.02, 0.01, 0.34);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.audio.master);
    osc.start(t0);
    osc.stop(t0 + 0.4);

    this.#click(ctx, t0 + 0.36, 0.018, 1200);
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(58, t0 + 0.36);
    const tg = ctx.createGain();
    this.#envelope(tg, t0 + 0.36, 0.028, 0.004, 0.12);
    thump.connect(tg);
    tg.connect(this.audio.master);
    thump.start(t0 + 0.36);
    thump.stop(t0 + 0.5);
  }

  /** 枪声：短促的裂响 + 低频胸腔感 + 一点尾音。 */
  gunshot() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const crack = ctx.createBufferSource();
    crack.buffer = this.#noise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const cg = ctx.createGain();
    this.#envelope(cg, t0, 0.2, 0.002, 0.12);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.audio.master);
    crack.start(t0);
    crack.stop(t0 + 0.15);

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(92, t0);
    boom.frequency.exponentialRampToValueAtTime(34, t0 + 0.36);
    const bg = ctx.createGain();
    this.#envelope(bg, t0, 0.14, 0.004, 0.36);
    boom.connect(bg);
    bg.connect(this.audio.master);
    boom.start(t0);
    boom.stop(t0 + 0.42);

    const tail = ctx.createBufferSource();
    tail.buffer = this.#noise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1200;
    const tg = ctx.createGain();
    this.#envelope(tg, t0 + 0.02, 0.04, 0.01, 0.5);
    tail.connect(lp);
    lp.connect(tg);
    tg.connect(this.audio.master);
    tail.start(t0 + 0.02);
    tail.stop(t0 + 0.6);
  }

  /** 军车发动：低沉的柴油机，起步后音高往下掉。 */
  truck() {
    const ctx = this.#ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.setValueAtTime(38, t0);
    engine.frequency.linearRampToValueAtTime(52, t0 + 0.3);
    engine.frequency.linearRampToValueAtTime(34, t0 + 2.1);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.0001, t0);
    eg.gain.linearRampToValueAtTime(0.032, t0 + 0.12);
    eg.gain.setValueAtTime(0.032, t0 + 0.6);
    eg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
    engine.connect(lp);
    lp.connect(eg);
    eg.connect(this.audio.master);
    engine.start(t0);
    engine.stop(t0 + 2.25);

    const rumble = ctx.createBufferSource();
    rumble.buffer = this.#noise(ctx);
    rumble.loop = true;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 360;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, t0);
    rg.gain.linearRampToValueAtTime(0.022, t0 + 0.2);
    rg.gain.setValueAtTime(0.022, t0 + 0.8);
    rg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
    rumble.connect(rlp);
    rlp.connect(rg);
    rg.connect(this.audio.master);
    rumble.start(t0);
    rumble.stop(t0 + 2.25);

    this.#click(ctx, t0 + 0.18, 0.018, 320);
    this.#click(ctx, t0 + 1.0, 0.014, 250);
  }
}
