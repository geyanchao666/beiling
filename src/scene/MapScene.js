// @ts-check

import { Scene } from './Scene.js';
import { drawSandTable } from '../art/SandTableArt.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

/**
 * 每回合开局自动进入的军情图。
 * 不提供“打开地图”按钮：它是当天第一个画面，看完点击/空格才进办公室。
 * 地图用固定 480×270 纸面绘制，城市居中，四边留出敌军距离标记的位置。
 */
export class MapScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   state: import('../game/GameState.js').GameState,
   *   onContinue: () => void,
   * }} opts
   */
  constructor({ keyboard, pointer, audio, sfx, state, onContinue }) {
    super('MapScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.state = state;
    this.onContinue = onContinue;

    /** @type {'reveal'|'ready'} */
    this.phase = 'reveal';
    this.t = 0;
    this.phaseT = 0;
    this.continued = false;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.phase = 'reveal';
    this.phaseT = 0;
    this.t = 0;
    this.continued = false;
    this.sfx.paper();
    this.sfx.startAmbient();
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.advance()),
      this.keyboard.onPress('Enter', () => this.advance()),
      this.keyboard.onPress('KeyE', () => this.advance()),
      this.pointer.onClick(() => this.advance()),
    );
  }

  onExit() {
    for (const off of this.unsubs) off();
    this.unsubs = [];
    this.sfx.stopAmbient();
  }

  /** @param {number} dt */
  update(dt) {
    this.t += dt;
    this.phaseT += dt;
    if (this.phase === 'reveal' && this.phaseT >= 0.55) {
      this.phase = 'ready';
      this.phaseT = 0;
    }
  }

  /** @returns {boolean} */
  advance() {
    if (this.phase === 'reveal') {
      this.phase = 'ready';
      this.phaseT = 0;
      return true;
    }
    if (this.phase === 'ready') return this.continueToDay();
    return false;
  }

  /**
   * 用微任务推迟换场，避免同一次点击被新场景重复处理。
   * @returns {boolean}
   */
  continueToDay() {
    if (this.continued) return false;
    this.continued = true;
    queueMicrotask(() => this.onContinue());
    return true;
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;
    drawSandTable(ctx, this.t, {
      day: this.state.day,
      threat: this.state.threat,
    });

    // 底部操作条：地图纸在 y=250 结束，下面留一条深色桌面放提示。
    ctx.fillStyle = '#07090a';
    ctx.fillRect(0, 250, 480, 20);
    ctx.fillStyle = 'rgba(168, 132, 74, 0.55)';
    ctx.fillRect(0, 249, 480, 1);

    if (this.phase === 'reveal') {
      const alpha = Math.max(0, 1 - this.phaseT / 0.55);
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.fillRect(0, 0, 480, 250);
      return;
    }

    const pulse = 0.72 + Math.sin(this.t * 3) * 0.12;
    ctx.font = FONT_12;
    ctx.fillStyle = `rgba(232, 223, 200, ${pulse})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('点击继续 · 空格', 240, 255);
  }

  snapshot() {
    return {
      phase: this.phase,
      day: this.state.day,
      threat: { ...this.state.threat },
      continued: this.continued,
      errors: window.__errors ?? [],
    };
  }

  debug() {
    return {
      phase: () => this.phase,
      advance: () => this.advance(),
      snapshot: () => this.snapshot(),
    };
  }
}
