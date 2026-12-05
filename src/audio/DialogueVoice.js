// @ts-check

/**
 * 序幕两名士兵的神经语音。
 *
 * 每条台词一个 mp3（tools/gen-voice.mjs 生成）。这里只负责预加载、
 * 播放和打断；播放失败不抛到游戏循环，避免一句语音把序幕弄崩。
 */
export class DialogueVoice {
  /**
   * @param {{id:string}[]} lines
   * @param {{volume?:number}} [opts]
   */
  constructor(lines, opts = {}) {
    const volume = opts.volume ?? 0.9;
    /** @type {Map<string, HTMLAudioElement>} */
    this.tracks = new Map();
    /** @type {HTMLAudioElement | null} */
    this.current = null;
    this.lastError = '';
    this.playCount = 0;

    for (const line of lines) {
      try {
        const audio = new Audio(`assets/voice/${line.id}.mp3`);
        audio.preload = 'auto';
        audio.volume = volume;
        audio.addEventListener('error', () => {
          this.lastError = `load ${line.id}`;
        });
        this.tracks.set(line.id, audio);
      } catch (err) {
        this.lastError = String(err);
      }
    }
  }

  /** @param {string} id */
  play(id) {
    const next = this.tracks.get(id);
    if (!next) return false;
    if (this.current && this.current !== next) {
      this.current.pause();
      try { this.current.currentTime = 0; } catch { /* ignore */ }
    }
    this.current = next;
    try { next.currentTime = 0; } catch { /* ignore */ }
    this.playCount += 1;
    const p = next.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        this.lastError = String(err?.message || err);
      });
    }
    return true;
  }

  stop() {
    if (!this.current) return;
    this.current.pause();
    try { this.current.currentTime = 0; } catch { /* ignore */ }
    this.current = null;
  }

  status() {
    return {
      tracks: this.tracks.size,
      playing: !!(this.current && !this.current.paused),
      playCount: this.playCount,
      lastError: this.lastError,
    };
  }
}
