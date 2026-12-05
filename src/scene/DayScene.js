// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import { Subtitles } from '../ui/Subtitles.js';
import { DecisionSheet } from '../ui/DecisionSheet.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const CALL_LINES = [
  { who: '电话', text: '配给办公室把实数放你桌上了。' },
  { who: '电话', text: '粮只够二十天。南门难民还在往里挤。' },
  { who: '电话', text: '秦戍要煤。医院也要煤。工人说再不发粮就停工。' },
  { who: '你', text: '知道了。' },
  { who: '电话', text: '今天的配给令，得你签。' },
];

const RATION_OPTIONS = [
  { id: 'truth', label: '公布实数，按实配给', sub: '街上会慌。粮能多撑几天。' },
  { id: 'adjust', label: '宣布“临时调整”', sub: '先稳住。数字以后再说。' },
  { id: 'old', label: '维持旧数字', sub: '今天不慌。缺口会更大。' },
];

const COAL_OPTIONS = [
  { id: 'hospital', label: '先保医院', sub: '伤员和产妇。守军会记住。' },
  { id: 'garrison', label: '先保守军', sub: '南门需要煤。医院会冷。' },
  { id: 'workers', label: '先保工人', sub: '铁路和隧道。工人会记住。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
const AFTER_RATION = {
  truth: [
    { who: '窗外', text: '配给队从街口排到桥下。有人把配给证举起来给你看。' },
    { text: '粮仓的账，至少是真的。' },
  ],
  adjust: [
    { who: '窗外', text: '街上没有闹。有人在问“临时”是多久。' },
    { text: '仓库的灯亮了一夜。' },
  ],
  old: [
    { who: '窗外', text: '队伍短了。有人把旧报纸塞进怀里。' },
    { text: '仓库的灯亮了一夜。' },
  ],
};

/** @type {Record<string, { who?: string, text: string }[]>} */
const AFTER_COAL = {
  hospital: [
    { who: '窗外', text: '医院门口的雪被踩黑了。秦戍的电话没再打来。' },
    { text: '南门的煤堆矮了一截。' },
  ],
  garrison: [
    { who: '窗外', text: '南门的煤堆高了。医院那边，灯暗了一排。' },
    { text: '夜里没有炮声。' },
  ],
  workers: [
    { who: '窗外', text: '调车场的灯亮了。工人说，明天能修隧道。' },
    { text: '医院的烟囱没有冒烟。' },
  ],
};

const RATION_LABELS = { truth: '公布实数', adjust: '临时调整', old: '维持旧数字' };
const COAL_LABELS = { hospital: '先保医院', garrison: '先保守军', workers: '先保工人' };

/**
 * D-29：第一天完整日循环。
 * 晨电 → 配给令 → 煤调拨 → 窗外后果 → 日结。
 * 当前切片只做这一天；D-28 地图/预备队下一步接。
 */
export class DayScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   state: import('../game/GameState.js').GameState,
   *   skipDayCard?: boolean,
   * }} opts
   */
  constructor({ keyboard, pointer, audio, sfx, state, skipDayCard = false }) {
    super('DayScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.state = state;
    this.skipDayCard = skipDayCard;

    this.subtitles = new Subtitles({
      onBlip: (who) => {
        const freq = who === '电话' ? 470 : who === '你' ? 620 : who === '窗外' ? 720 : 560;
        this.audio.blip(freq, 0.018);
      },
    });
    this.sheet = new DecisionSheet();

    /** @type {'dayCard'|'ringing'|'call'|'ration'|'rationAfter'|'coal'|'coalAfter'|'dayEnd'} */
    this.phase = 'dayCard';
    this.t = 0;
    this.phaseT = 0;

    this.ringing = false;
    this.offHook = false;
    this.ringTimer = 0;
    this.artilleryTimer = 6;
    this.shake = 0;
    this.ambientWanted = true;

    this.crowd =
      state.choices.opening === 'hope' ? 1 : state.choices.opening === 'silent' ? 3 : 2;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.phaseT = 0;
    this.ambientWanted = true;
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

    // 从军情图进入时，地图已经承担了“当天开始”的过场，不再重复日卡。
    if (this.skipDayCard) {
      this.beginRinging();
    } else {
      this.phase = 'dayCard';
      this.phaseT = 0;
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
    this.sheet.update(dt);

    if (this.ambientWanted && this.audio.ctx?.state === 'running') {
      this.sfx.startAmbient();
      this.ambientWanted = false;
    }

    if (this.phase === 'dayCard' && this.phaseT > 1.6) {
      this.startRinging();
    }

    if (this.phase === 'ringing') {
      this.ringTimer -= dt;
      if (this.ringTimer <= 0) {
        this.sfx.ring();
        this.ringTimer = 1.8;
      }
    }

    if (
      this.audio.ctx?.state === 'running' &&
      (this.phase === 'call' ||
        this.phase === 'ration' ||
        this.phase === 'rationAfter' ||
        this.phase === 'coal' ||
        this.phase === 'coalAfter')
    ) {
      this.artilleryTimer -= dt;
      if (this.artilleryTimer <= 0) {
        this.sfx.artillery();
        this.shake = 0.6;
        this.artilleryTimer = 9 + Math.random() * 9;
      }
    }
  }

  beginRinging() {
    this.phase = 'ringing';
    this.phaseT = 0;
    this.ringing = true;
    this.ringTimer = 1.8;
    this.sfx.ring();
  }

  startRinging() {
    if (this.phase !== 'dayCard') return;
    this.beginRinging();
  }

  answer() {
    if (this.phase !== 'ringing') return;
    this.audio.unlock();
    this.sfx.click(900);
    this.ringing = false;
    this.offHook = true;
    this.phase = 'call';
    this.phaseT = 0;
    this.subtitles.start(CALL_LINES, () => this.openRation());
  }

  openRation() {
    this.phase = 'ration';
    this.phaseT = 0;
    this.offHook = false;
    this.sfx.paper();
    this.sheet.open({
      header: '北岭城防委员会 · 配给令',
      day: 'D-29 · 05:40',
      prompt: '今天的配给，怎么定？',
      options: RATION_OPTIONS,
      onPick: (opt) => this.chooseRation(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseRation(opt) {
    const id = this.state.applyRationChoice(opt.id);
    this.crowd = id === 'old' ? 1 : 2;
    this.sfx.stamp();
    this.phase = 'rationAfter';
    this.phaseT = 0;
    this.subtitles.start(AFTER_RATION[id], () => this.openCoal());
  }

  openCoal() {
    this.phase = 'coal';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '北岭城防委员会 · 物资调拨',
      day: 'D-29 · 07:10',
      prompt: '最后一批煤，给谁？',
      options: COAL_OPTIONS,
      onPick: (opt) => this.chooseCoal(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseCoal(opt) {
    const id = this.state.applyCoalChoice(opt.id);
    this.crowd = id === 'workers' ? 3 : id === 'hospital' ? 2 : 1;
    this.sfx.stamp();
    this.phase = 'coalAfter';
    this.phaseT = 0;
    this.subtitles.start(AFTER_COAL[id], () => this.endDay());
  }

  endDay() {
    this.phase = 'dayEnd';
    this.phaseT = 0;
    this.sfx.bell();
  }

  /** @param {number} i */
  pick(i) {
    if (!this.sheet.visible) return;
    const opt = this.sheet.options[i];
    if (!opt) return;
    this.sheet.index = i;
    this.sheet.confirm();
  }

  /** @returns {boolean} */
  advance() {
    if (this.phase === 'dayCard') {
      this.startRinging();
      return true;
    }
    if (this.phase === 'ringing') {
      this.answer();
      return true;
    }
    if (this.phase === 'call' || this.phase === 'rationAfter' || this.phase === 'coalAfter') {
      return this.subtitles.advance();
    }
    return false;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  click(x, y) {
    if (this.phase === 'dayCard') {
      this.startRinging();
      return;
    }
    if (this.phase === 'ringing') {
      this.answer();
      return;
    }
    if (this.phase === 'ration' || this.phase === 'coal') {
      this.sheet.clickAt(x, y);
      return;
    }
    if (this.phase === 'call' || this.phase === 'rationAfter' || this.phase === 'coalAfter') {
      this.subtitles.advance();
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    this.sheet.setHover(x, y);
  }

  restart() {
    window.location.reload();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderDayCard(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.55)';
    ctx.fillRect(0, 0, 480, 270);
    ctx.fillStyle = 'rgba(2, 4, 7, 0.86)';
    ctx.fillRect(72, 84, 336, 132);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 90, 208, 1);

    text(ctx, 'D-29', 240, 100, '#e8dfc8', FONT_24, 'center');
    text(ctx, '距解冻 29 天 · 05:40', 240, 136, '#c9a05a', FONT_8, 'center');
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击继续', 240, 160, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderDayEnd(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.88)';
    ctx.fillRect(56, 64, 368, 156);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 72, 208, 1);

    text(ctx, 'D-29 · 距解冻 29 天', 240, 82, '#c9a05a', FONT_8, 'center');
    text(ctx, '配给令已签', 240, 104, '#e8dfc8', FONT_12, 'center');

    const ration = RATION_LABELS[this.state.choices.ration ?? 'adjust'];
    const coal = COAL_LABELS[this.state.choices.coal ?? 'hospital'];
    text(ctx, `配给：${ration} · 煤：${coal}`, 240, 126, 'rgba(232, 223, 200, 0.88)', FONT_8, 'center');
    text(
      ctx,
      `粮：${this.state.foodDays} 天 · 煤：${this.state.coalDays} 天 · 南门：两个连`,
      240,
      144,
      'rgba(232, 223, 200, 0.70)',
      FONT_8,
      'center',
    );

    ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
    ctx.fillRect(136, 160, 208, 1);

    text(ctx, '第一天结束', 240, 170, '#e8dfc8', FONT_12, 'center');
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '按 R 重看', 240, 194, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;

    drawOffice(ctx, this.t, {
      ringing: this.ringing,
      offHook: this.offHook,
      chosen: this.state.choices.opening,
      headline: '',
      crowd: this.crowd,
      shake: this.shake,
      lampOn: true,
    });

    if (this.phase === 'dayCard') {
      this.renderDayCard(ctx);
      return;
    }

    this.subtitles.render(ctx);
    this.sheet.render(ctx);

    if (this.phase === 'dayEnd') {
      this.renderDayEnd(ctx);
    }
  }

  snapshot() {
    return {
      phase: this.phase,
      day: this.state.day,
      stats: { ...this.state.stats },
      factions: { ...this.state.factions },
      foodDays: this.state.foodDays,
      coalDays: this.state.coalDays,
      choices: { ...this.state.choices },
      crowd: this.crowd,
      ringing: this.ringing,
      offHook: this.offHook,
      subtitle: this.subtitles.visible
        ? {
            index: this.subtitles.index,
            text: this.subtitles.lines[this.subtitles.index]?.text ?? '',
          }
        : null,
      sheet: this.sheet.snapshot(),
      errors: window.__errors ?? [],
    };
  }

  debug() {
    return {
      phase: () => this.phase,
      advance: () => this.advance(),
      answer: () => this.answer(),
      pick: (i) => this.pick(Number(i)),
      restart: () => this.restart(),
      snapshot: () => this.snapshot(),
    };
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
