// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import { Subtitles } from '../ui/Subtitles.js';
import { HeadlineChoice } from '../ui/HeadlineChoice.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const CALL_LINES = [
  { who: '你', text: '喂。' },
  { who: '电话', text: '北线撤下来了。铁路两点断的。' },
  { who: '电话', text: '敌军离南门不到六公里。南门只剩两个连。' },
  { who: '电话', text: '粮仓的实数，不是报表上那个数。' },
  { who: '你', text: '多少。' },
  { who: '电话', text: '二十天。按现在的配给，二十天。' },
  { who: '你', text: '援军呢。' },
  { who: '电话', text: '南线说还在集结。没有日期。' },
  { who: '电话', text: '天一亮，晨报就要印。头版你定。' },
];

const OPTIONS = [
  {
    id: 'hope',
    headline: '城防稳固，援军在路上',
    sub: '援军没有日期。',
    crowd: 1,
    aftermath: [
      { who: '窗外', text: '第一批人往南门走。有人把报纸举过头顶。' },
      { text: '第一份报纸送到桌上时，油墨还没干。' },
    ],
  },
  {
    id: 'partial',
    headline: '南门告急，市民勿慌',
    sub: '会有人信，也会有人逃。',
    crowd: 2,
    aftermath: [
      { who: '窗外', text: '队伍比昨天长了一倍。有人在问南门还能不能走。' },
      { text: '第一份报纸送到桌上时，油墨还没干。' },
    ],
  },
  {
    id: 'silent',
    headline: '照常出报，只字不提',
    sub: '今天不会乱。明天呢。',
    crowd: 3,
    aftermath: [
      { who: '窗外', text: '街上没人。只有一个穿黑大衣的人站在雪里，抬头看你的窗。' },
      { text: '第一份报纸送到桌上时，油墨还没干。' },
    ],
  },
];

/**
 * 开局：点击开始 → 台灯亮 → 电话响 → 接电话 → 定头版 → 窗外反应 → 标题。
 * 一屋一窗一桌，不走路、不翻面板。
 */
export class OpeningScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   startAtRinging?: boolean,
   * }} opts
   */
  constructor({ keyboard, pointer, audio, sfx, startAtRinging = false }) {
    super('OpeningScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.startAtRinging = startAtRinging;

    this.subtitles = new Subtitles({
      onBlip: (who) => {
        const freq = who === '电话' ? 470 : who === '你' ? 620 : who === '窗外' ? 720 : 560;
        this.audio.blip(freq, 0.018);
      },
    });
    this.choice = new HeadlineChoice();

    /** @type {'start'|'intro'|'ringing'|'call'|'choice'|'aftermath'|'title'} */
    this.phase = 'start';
    this.t = 0;
    this.phaseT = 0;

    this.ringing = false;
    this.offHook = false;
    this.ringTimer = 0;
    this.artilleryTimer = 5.5;
    this.shake = 0;

    this.lampOn = false;
    this.startDim = 0.30;
    this.ambientWanted = false;

    /** @type {(() => void) | null} */
    this.onContinue = null;
    this.continued = false;

    /** @type {string | null} */
    this.chosen = null;
    this.headline = '';
    this.crowd = 0;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.advance()),
      this.keyboard.onPress('Enter', () => this.advance()),
      this.keyboard.onPress('KeyE', () => this.advance()),
      this.keyboard.onPress('Digit1', () => this.pick(0)),
      this.keyboard.onPress('Digit2', () => this.pick(1)),
      this.keyboard.onPress('Digit3', () => this.pick(2)),
      this.keyboard.onPress('KeyR', () => this.restart()),
      this.pointer.onClick((p) => this.click(p.x, p.y)),
      this.pointer.onMove((p) => this.move(p.x, p.y)),
    );

    // 从入场动画接进来：不再播标题，直接亮灯、电话响。
    if (this.startAtRinging) {
      this.lampOn = true;
      this.phase = 'ringing';
      this.phaseT = 0;
      this.ringing = true;
      this.ringTimer = 0;
      this.ambientWanted = true;
      this.sfx.ring();
    }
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
    this.shake = Math.max(0, this.shake - dt * 2.6);

    this.subtitles.update(dt);
    this.choice.update(dt);

    // 开场黑幕：点击后 1 秒内退掉
    if (this.phase === 'start') {
      this.startDim = 0.30;
    } else if (this.phase === 'intro') {
      this.startDim = Math.max(0, 0.30 - this.phaseT * 0.4);
    } else {
      this.startDim = 0;
    }

    if (this.phase === 'intro' && this.phaseT > 1.15) {
      this.#startRinging();
    }

    if (this.phase === 'ringing') {
      this.ringTimer -= dt;
      if (this.ringTimer <= 0) {
        this.sfx.ring();
        this.ringTimer = 1.8;
      }
    }

    // AudioContext 的 resume 是异步的：等它真的 running 了再起底噪。
    if (this.ambientWanted && this.audio.ctx?.state === 'running') {
      this.sfx.startAmbient();
      this.ambientWanted = false;
    }

    // 远处的炮声：只在音频解锁后响
    if (this.audio.ctx?.state === 'running' && this.phase !== 'start' && this.phase !== 'title') {
      this.artilleryTimer -= dt;
      if (this.artilleryTimer <= 0) {
        this.sfx.artillery();
        this.shake = 0.6;
        this.artilleryTimer = 7 + Math.random() * 8;
      }
    }
  }

  start() {
    if (this.phase !== 'start') return;
    this.audio.unlock();
    this.sfx.click(560);
    this.lampOn = true;
    this.phase = 'intro';
    this.phaseT = 0;
    this.ambientWanted = true;
  }

  #startRinging() {
    this.phase = 'ringing';
    this.phaseT = 0;
    this.ringing = true;
    this.ringTimer = 0;
    this.sfx.ring();
  }

  answer() {
    if (this.phase !== 'ringing') return;
    this.audio.unlock();
    this.sfx.click(900);
    this.ringing = false;
    this.offHook = true;
    this.phase = 'call';
    this.phaseT = 0;
    this.subtitles.start(CALL_LINES, () => this.openChoice());
  }

  openChoice() {
    this.phase = 'choice';
    this.phaseT = 0;
    this.sfx.paper();
    this.choice.open('天亮前，头版写什么？', OPTIONS, (opt) => this.choose(opt));
  }

  /**
   * @param {{ id: string, headline: string, sub?: string, crowd?: number, aftermath: { who?: string, text: string }[] }} opt
   */
  choose(opt) {
    this.chosen = opt.id;
    this.headline = opt.headline;
    this.crowd = opt.crowd ?? 0;
    this.phase = 'aftermath';
    this.phaseT = 0;
    this.sfx.stamp();
    this.subtitles.start(opt.aftermath, () => {
      this.phase = 'title';
      this.phaseT = 0;
      this.sfx.bell();
    });
  }

  /** @param {number} i */
  pick(i) {
    if (!this.choice.visible) return;
    const opt = this.choice.options[i];
    if (!opt) return;
    this.choice.index = i;
    this.choice.confirm();
  }

  /**
   * 空格 / 点击：开始、接电话、推进对白。
   * 选择阶段不在这里推进，必须点纸片或按 1/2/3。
   */
  advance() {
    if (this.phase === 'start') {
      this.start();
      return true;
    }
    if (this.phase === 'ringing') {
      this.answer();
      return true;
    }
    if (this.phase === 'call' || this.phase === 'aftermath') {
      return this.subtitles.advance();
    }
    if (this.phase === 'title') {
      return this.continueToDay();
    }
    return false;
  }

  /**
   * 标题卡之后进入 D-29。用微任务推迟换场，避免同一次点击被新场景重复处理。
   * @returns {boolean}
   */
  continueToDay() {
    if (!this.onContinue || this.continued) return false;
    this.continued = true;
    queueMicrotask(() => this.onContinue?.());
    return true;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  click(x, y) {
    if (this.phase === 'start') {
      this.start();
      return;
    }
    if (this.phase === 'ringing') {
      this.answer();
      return;
    }
    if (this.phase === 'choice') {
      this.choice.clickAt(x, y);
      return;
    }
    if (this.phase === 'call' || this.phase === 'aftermath') {
      this.subtitles.advance();
      return;
    }
    if (this.phase === 'title') {
      this.continueToDay();
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    this.choice.setHover(x, y);
  }

  restart() {
    this.phase = 'start';
    this.phaseT = 0;
    this.t = 0;
    this.ringing = false;
    this.offHook = false;
    this.ringTimer = 0;
    this.artilleryTimer = 5.5;
    this.shake = 0;
    this.lampOn = false;
    this.startDim = 0.30;
    this.ambientWanted = false;
    this.continued = false;
    this.chosen = null;
    this.headline = '';
    this.crowd = 0;
    this.subtitles.visible = false;
    this.subtitles.onDone = null;
    this.choice.visible = false;
    this.choice.onPick = null;
    this.sfx.stopAmbient();
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;

    drawOffice(ctx, this.t, {
      ringing: this.ringing,
      offHook: this.offHook,
      chosen: this.chosen,
      headline: this.headline,
      crowd: this.crowd,
      shake: this.shake,
      lampOn: this.lampOn,
    });

    if (this.phase === 'start') {
      ctx.fillStyle = `rgba(0, 0, 0, ${this.startDim})`;
      ctx.fillRect(0, 0, 480, 270);
      spaced(ctx, '北岭', 240, 68, 24, 8, '#e8dfc8');
      text(ctx, '距解冻 30 天 · 05:40', 240, 100, '#c9a05a', FONT_8, 'center');
      const pulse = 0.82 + Math.sin(this.t * 3) * 0.10;
      text(ctx, '点击开始', 241, 129, 'rgba(0, 0, 0, 0.85)', FONT_12, 'center');
      text(ctx, '点击开始', 240, 128, `rgba(232, 223, 200, ${pulse})`, FONT_12, 'center');
      return;
    }

    this.subtitles.render(ctx);
    this.choice.render(ctx);

    if (this.phase === 'title') {
      const fade = Math.min(0.88, this.phaseT * 1.2);
      ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
      ctx.fillRect(0, 0, 480, 270);

      // 标题只压中间一条，窗和屋子还留着；纸和抽屉不再从字缝里透出来。
      ctx.fillStyle = 'rgba(2, 4, 7, 0.86)';
      ctx.fillRect(72, 84, 336, 132);
      ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
      ctx.fillRect(136, 90, 208, 1);

      spaced(ctx, '北岭', 240, 100, 24, 8, '#e8dfc8');
      text(ctx, '距解冻 30 天 · 05:40', 240, 136, '#c9a05a', FONT_8, 'center');
      if (this.headline) {
        text(ctx, `头版 · ${this.headline}`, 240, 154, 'rgba(232, 223, 200, 0.92)', FONT_12, 'center');
      }
      ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
      ctx.fillRect(136, 176, 208, 1);
      const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
      text(ctx, '点击继续', 240, 188, `rgba(232, 223, 200, ${pulse})`, FONT_12, 'center');
      text(ctx, 'R 重看', 240, 204, `rgba(200, 210, 215, ${pulse * 0.7})`, FONT_8, 'center');
    }
  }

  snapshot() {
    return {
      phase: this.phase,
      ringing: this.ringing,
      offHook: this.offHook,
      chosen: this.chosen,
      headline: this.headline,
      crowd: this.crowd,
      audio: this.audio.ctx?.state ?? 'none',
      subtitle: this.subtitles.visible
        ? { index: this.subtitles.index, text: this.subtitles.lines[this.subtitles.index]?.text ?? '' }
        : null,
      choice: this.choice.visible ? { index: this.choice.index, options: this.choice.options.map((o) => o.id) } : null,
      errors: window.__errors ?? [],
    };
  }

  debug() {
    return {
      phase: () => this.phase,
      start: () => this.start(),
      answer: () => this.answer(),
      advance: () => this.advance(),
      pick: (i) => this.pick(Number(i)),
      restart: () => this.restart(),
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
