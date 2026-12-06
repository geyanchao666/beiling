// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import { drawNewspaperShot, drawMapShot, drawIdentityShot } from '../art/IntroArt.js';
import { drawStreetShot } from '../art/StreetShotArt.js';
import { drawRailShot } from '../art/RailShotArt.js';
import { drawBriefShot } from '../art/BriefShotArt.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

/**
 * 六段画面叙事，约一分钟：
 * 报纸谎言 → 败兵回城 → 北线铁路被切断 → 沙盘合围 → 桌面资源 → 主席与电话。
 * @type {{ key:string, dur:number, draw:(ctx:CanvasRenderingContext2D,t:number)=>void }[]}
 */
const SHOTS = [
  { key: 'paper', dur: 8.2, draw: drawNewspaperShot },
  { key: 'street', dur: 13.0, draw: drawStreetShot },
  { key: 'rail', dur: 10.0, draw: drawRailShot },
  { key: 'map', dur: 10.0, draw: drawMapShot },
  { key: 'brief', dur: 7.5, draw: drawBriefShot },
  { key: 'identity', dur: 10.0, draw: drawIdentityShot },
];

/** 镜头之间不用黑切，用叠化。最后一段再叠回办公室。 */
const CROSS = 0.95;
const OPEN_FADE = 0.72;
const FINAL_OFFICE = 1.9;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * 入场动画。四段画面叙事，全程可点击加速、Esc 跳过。
 * 没有旁白；只有报纸、街头、沙盘、名牌这些画面内的字。
 */
export class IntroScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   * }} opts
   */
  constructor({ keyboard, pointer, audio, sfx }) {
    super('IntroScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;

    /** @type {'start'|'shot'|'done'} */
    this.phase = 'start';
    this.t = 0;
    this.shotIndex = 0;
    this.shotT = 0;
    this.ambientStarted = false;
    this.finished = false;
    this.natural = false;

    /** @type {{ fromIndex:number, fromT:number, t:number } | null} */
    this.cross = null;

    /** @type {((natural:boolean) => void) | null} */
    this.onDone = null;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.advance()),
      this.keyboard.onPress('Enter', () => this.advance()),
      this.keyboard.onPress('KeyE', () => this.advance()),
      this.keyboard.onPress('Escape', () => this.skip()),
      this.pointer.onClick(() => this.advance()),
    );
  }

  onExit() {
    for (const off of this.unsubs) off();
    this.unsubs = [];
    this.sfx.stopAmbient();
  }

  get shot() {
    return SHOTS[this.shotIndex] ?? null;
  }

  /** @param {number} dt */
  update(dt) {
    this.t += dt;

    if (this.cross) {
      this.cross.t += dt;
      if (this.cross.t >= CROSS) this.cross = null;
    }

    if (this.ambientStarted === false && this.audio.ctx?.state === 'running') {
      this.sfx.startAmbient();
      this.ambientStarted = true;
    }

    if (this.phase !== 'shot' || !this.shot) return;

    const prev = this.shotT;
    this.shotT += dt;
    this.#cue(prev, this.shotT);

    if (this.shotT >= this.shot.dur) this.#nextShot(true);
  }

  /** 第一段进入画面时，声音跟着画面走。 @param {number} a @param {number} b */
  #cue(a, b) {
    const hit = (at, fn) => {
      if (a < at && b >= at) fn();
    };
    if (this.shot?.key === 'paper') {
      hit(1.35, () => this.sfx.stamp());
      hit(4.2, () => this.sfx.paper());
    } else if (this.shot?.key === 'street') {
      hit(0.55, () => this.sfx.artillery());
      hit(1.3, () => this.sfx.truck());
      hit(4.2, () => this.sfx.step('street'));
      hit(8.6, () => this.sfx.artillery());
      hit(11.2, () => this.sfx.step('street'));
    } else if (this.shot?.key === 'rail') {
      hit(0.5, () => this.sfx.artillery());
      hit(1.2, () => this.sfx.truck());
      hit(5.4, () => this.sfx.step('metal'));
      hit(7.3, () => this.sfx.artillery());
      hit(8.4, () => this.sfx.step('metal'));
    } else if (this.shot?.key === 'map') {
      hit(0.35, () => this.sfx.paper());
      hit(2.0, () => this.sfx.click(760));
      hit(3.55, () => this.sfx.click(520));
      hit(6.8, () => this.sfx.artillery());
    } else if (this.shot?.key === 'brief') {
      hit(0.5, () => this.sfx.paper());
      hit(1.8, () => this.sfx.step('metal'));
      hit(4.7, () => this.sfx.ring());
    } else if (this.shot?.key === 'identity') {
      hit(0.2, () => this.sfx.click(900));
      hit(1.25, () => this.sfx.ring());
      hit(3.75, () => this.sfx.ring());
      hit(7.0, () => this.sfx.ring());
    }
  }

  begin() {
    if (this.phase !== 'start') return;
    this.audio.unlock();
    this.sfx.click(560);
    this.phase = 'shot';
    this.shotIndex = 0;
    this.shotT = 0;
    this.cross = null;
    this.sfx.paper();
  }

  advance() {
    if (this.phase === 'start') {
      this.begin();
      return true;
    }
    if (this.phase !== 'shot' || !this.shot) return false;

    // 点击不是硬切：把当前镜头推到片尾，下一帧开始叠化。
    if (this.shotT < this.shot.dur - 0.28) {
      this.shotT = this.shot.dur - 0.28;
    } else {
      this.#nextShot(false);
    }
    return true;
  }

  /** @param {boolean} natural 是否是自然播完（不是点击跳过） */
  #nextShot(natural = false) {
    if (this.phase !== 'shot') return;

    const fromIndex = this.shotIndex;
    const fromT = this.shotT;
    this.shotIndex += 1;
    this.shotT = 0;

    if (this.shotIndex >= SHOTS.length) {
      this.finish(natural);
      return;
    }

    this.cross = { fromIndex, fromT, t: 0 };
    this.natural = false;

    if (this.shot?.key === 'paper') this.sfx.paper();
    if (this.shot?.key === 'map') this.sfx.paper();
  }

  skip() {
    if (this.phase === 'done') return;
    this.audio.unlock();
    this.finish(false);
  }

  /** @param {boolean} natural 自然播完时直接叠进办公室，避免黑场 */
  finish(natural = false) {
    if (this.finished) return;
    this.finished = true;
    this.natural = natural;
    this.phase = 'done';
    this.sfx.stopAmbient();
    queueMicrotask(() => this.onDone?.(natural));
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;

    if (this.phase === 'start') {
      drawOffice(ctx, this.t, { lampOn: false });
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(0, 0, 480, 270);

      // 标题压在同一条黑带上，避免窗棂把字切碎。
      const band = ctx.createLinearGradient(0, 52, 0, 170);
      band.addColorStop(0, 'rgba(3, 5, 8, 0.30)');
      band.addColorStop(0.18, 'rgba(3, 5, 8, 0.84)');
      band.addColorStop(0.82, 'rgba(3, 5, 8, 0.84)');
      band.addColorStop(1, 'rgba(3, 5, 8, 0.30)');
      ctx.fillStyle = band;
      ctx.fillRect(0, 52, 480, 118);
      ctx.fillStyle = 'rgba(223, 162, 60, 0.42)';
      ctx.fillRect(128, 58, 224, 1);
      ctx.fillRect(128, 164, 224, 1);

      spaced(ctx, '北岭', 240, 70, 24, 8, '#e8dfc8');
      text(ctx, '第 1 天 · 05:40 · 围城第 17 天 · 距解冻 14 天', 240, 104, '#c9a05a', FONT_12, 'center');

      ctx.fillStyle = 'rgba(223, 162, 60, 0.30)';
      ctx.fillRect(164, 122, 152, 1);

      const pulse = 0.78 + Math.sin(this.t * 3) * 0.12;
      text(ctx, '点击开始', 240, 132, `rgba(232, 223, 200, ${pulse})`, FONT_12, 'center');
      text(ctx, 'Esc 跳过序幕', 240, 150, 'rgba(200, 210, 215, 0.52)', FONT_12, 'center');
      return;
    }

    if (this.phase === 'shot' && this.shot) {
      this.shot.draw(ctx, this.shotT);

      // 叠化：旧镜头保持最后一帧，压在新镜头上面慢慢退掉。
      // 这样没有黑场，街上的雪、铁轨的烟和纸上的字能接在一起。
      if (this.cross) {
        const old = SHOTS[this.cross.fromIndex];
        if (old) {
          const p = clamp(this.cross.t / CROSS, 0, 1);
          const a = 1 - p * p * (3 - 2 * p);
          ctx.save();
          ctx.globalAlpha = a;
          old.draw(ctx, this.cross.fromT);
          ctx.restore();
        }
      }

      // 最后一段：从主席桌面叠回办公室全景，电话已经在响。
      // OpeningScene 的起始帧与这里对齐，切过去时不会跳。
      if (this.shotIndex === SHOTS.length - 1) {
        const officeAt = this.shot.dur - FINAL_OFFICE;
        const p = clamp((this.shotT - officeAt) / (FINAL_OFFICE - 0.2), 0, 1);
        if (p > 0) {
          ctx.save();
          ctx.globalAlpha = p * p * (3 - 2 * p);
          drawOffice(ctx, 0, { lampOn: true, ringing: true });
          ctx.restore();
        }
      }

      // 电影黑边
      const bar = Math.round(25 * Math.min(1, this.shotT / 0.42));
      ctx.fillStyle = '#020304';
      ctx.fillRect(0, 0, 480, bar);
      ctx.fillRect(0, 270 - bar, 480, bar);
      ctx.fillStyle = 'rgba(220, 180, 100, 0.16)';
      ctx.fillRect(0, bar, 480, 1);

      // 操作提示：不属于叙事文本，只是播放器控制
      if (this.shotT > 1.4 && this.shotT < this.shot.dur - 0.75) {
        const hintA = Math.min(1, (this.shotT - 1.4) / 0.6) * 0.40;
        text(ctx, '点击继续 · Esc 跳过', 466, 256, `rgba(220, 226, 222, ${hintA})`, FONT_12, 'right');
      }

      // 序幕开头只做一次极轻的黑场淡入，之后全部交给叠化。
      if (this.shotIndex === 0 && this.shotT < OPEN_FADE) {
        const a = 1 - this.shotT / OPEN_FADE;
        ctx.fillStyle = `rgba(2, 4, 7, ${a})`;
        ctx.fillRect(0, 0, 480, 270);
      }
      return;
    }

    // 已交出控制权，但还没被替换掉的那一帧：保持办公室，避免闪黑。
    drawOffice(ctx, 0, { lampOn: true, ringing: true });
  }

  snapshot() {
    return {
      phase: this.phase,
      shot: this.shot?.key ?? null,
      shotIndex: this.shotIndex,
      shotT: Math.round(this.shotT * 100) / 100,
      duration: this.shot?.dur ?? 0,
      cross: this.cross ? Math.round((this.cross.t / CROSS) * 100) / 100 : 0,
      natural: this.natural,
      finished: this.finished,
      errors: window.__errors ?? [],
    };
  }

  debug() {
    return {
      phase: () => this.phase,
      begin: () => this.begin(),
      advance: () => this.advance(),
      skip: () => this.skip(),
      jump: (i) => {
        const n = Number(i);
        if (!Number.isInteger(n) || n < 0 || n >= SHOTS.length) return false;
        this.phase = 'shot';
        this.shotIndex = n;
        this.shotT = 0;
        this.cross = null;
        return true;
      },
      snapshot: () => this.snapshot(),
    };
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {number} cx
 * @param {number} y
 * @param {number} size
 * @param {number} gap
 * @param {string} color
 */
function spaced(ctx, value, cx, y, size, gap, color) {
  ctx.font = `${size}px "Fusion Pixel 12px Monospaced SC", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const chars = [...value];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = cx - total / 2;
  ctx.fillStyle = color;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], Math.round(x), Math.round(y));
    x += widths[i] + gap;
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {number} x
 * @param {number} y
 * @param {string} color
 * @param {string} font
 * @param {CanvasTextAlign} align
 */
function text(ctx, value, x, y, color, font, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}
