// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import {
  drawFilmGrain, drawLetterbox, drawSnow, drawVignette,
} from '../art/CinematicArt.js';
import { wrapText } from '../ui/text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';
const FONT_LOGO = '60px "Fusion Pixel 12px Monospaced SC", monospace';

const MENU = [
  { id: 'start', label: '开始游戏', sub: '第 1 天 · 围城第 17 天' },
  { id: 'settings', label: '设置', sub: '主音量 / 音乐 / 音效' },
  { id: 'credits', label: '创作手记', sub: '想象与 AIGC 创作' },
];

const SETTING_ROWS = [
  { key: 'master', label: '主音量' },
  { key: 'music', label: '音乐' },
  { key: 'sfx', label: '音效' },
  { key: 'muted', label: '静音' },
];

const PANEL_X = 98;
const PANEL_Y = 46;
const PANEL_W = 284;
const PANEL_H = 184;
const SLIDER_X = PANEL_X + 96;
const SLIDER_W = 128;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mod = (v, n) => ((v % n) + n) % n;

/**
 * 通用主菜单：背景静帧、标题、开始/设置/创作手记。
 * 音量写 localStorage，音频总线在 TextBlip 里；未解锁时先存值，解锁后生效。
 */
export class TitleScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   images?: Record<string, HTMLImageElement>,
   *   settings: {master:number, music:number, sfx:number, muted:boolean},
   *   onStart: () => void,
   *   onSettings: (next: {master:number, music:number, sfx:number, muted:boolean}) => void,
   * }} opts
   */
  constructor({
    keyboard, pointer, audio, sfx, images = {}, settings, onStart, onSettings,
  }) {
    super('TitleScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.images = images;
    this.settings = { ...settings };
    this.onStart = onStart;
    this.onSettings = onSettings;

    this.t = 0;
    this.index = 0;
    this.hover = -1;
    /** @type {'settings'|'credits'|null} */
    this.overlay = null;
    this.settingIndex = 0;
    this.started = false;
    this.unlocked = false;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.unsubs.push(
      this.keyboard.onPress('ArrowUp', () => this.move(-1)),
      this.keyboard.onPress('ArrowDown', () => this.move(1)),
      this.keyboard.onPress('KeyW', () => this.move(-1)),
      this.keyboard.onPress('KeyS', () => this.move(1)),
      this.keyboard.onPress('ArrowLeft', () => this.adjust(-1)),
      this.keyboard.onPress('ArrowRight', () => this.adjust(1)),
      this.keyboard.onPress('Enter', () => this.activate()),
      this.keyboard.onPress('Space', () => this.activate()),
      this.keyboard.onPress('Escape', () => this.escape()),
      this.pointer.onClick((p) => this.click(p.x, p.y)),
      this.pointer.onMove((p) => this.movePointer(p.x, p.y)),
    );
  }

  onExit() {
    for (const off of this.unsubs) off();
    this.unsubs = [];
  }

  #gesture() {
    if (this.unlocked) return;
    this.unlocked = true;
    this.audio.unlock();
    this.sfx.click(560);
  }

  /** @param {number} dt */
  update(dt) {
    this.t += dt;
  }

  /** @param {number} dir */
  move(dir) {
    if (this.overlay === 'settings') {
      this.settingIndex = mod(this.settingIndex + dir, SETTING_ROWS.length);
      this.sfx.click(620);
      return;
    }
    if (this.overlay) return;
    this.index = mod(this.index + dir, MENU.length);
    this.sfx.click(620);
  }

  /** @param {number} dir */
  adjust(dir) {
    if (this.overlay !== 'settings') return;
    const row = SETTING_ROWS[this.settingIndex];
    if (!row) return;
    if (row.key === 'muted') {
      this.#setSetting('muted', !this.settings.muted);
      return;
    }
    const key = /** @type {'master'|'music'|'sfx'} */ (row.key);
    const next = clamp01(Math.round((this.settings[key] + dir * 0.1) * 10) / 10);
    this.#setSetting(key, next);
  }

  /** @param {'master'|'music'|'sfx'|'muted'} key @param {number|boolean} value */
  #setSetting(key, value) {
    this.settings = { ...this.settings, [key]: value };
    this.onSettings?.(this.settings);
    this.sfx.click(key === 'muted' && value ? 420 : 760);
  }

  activate() {
    this.#gesture();
    if (this.overlay === 'credits') {
      this.overlay = null;
      return;
    }
    if (this.overlay === 'settings') {
      const row = SETTING_ROWS[this.settingIndex];
      if (row?.key === 'muted') this.adjust(1);
      return;
    }
    const item = MENU[this.index];
    if (item?.id === 'start') this.start();
    else if (item?.id === 'settings') {
      this.overlay = 'settings';
      this.settingIndex = 0;
    } else if (item?.id === 'credits') {
      this.overlay = 'credits';
    }
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.#gesture();
    this.onStart?.();
  }

  escape() {
    if (this.overlay) {
      this.overlay = null;
      this.sfx.paper();
    }
  }

  /** @param {number} x @param {number} y */
  click(x, y) {
    this.#gesture();
    if (this.overlay === 'settings') {
      if (x < PANEL_X || x > PANEL_X + PANEL_W || y < PANEL_Y || y > PANEL_Y + PANEL_H) {
        this.overlay = null;
        return;
      }
      if (y >= PANEL_Y + 42 && y <= PANEL_Y + 42 + SETTING_ROWS.length * 30) {
        const row = Math.floor((y - (PANEL_Y + 42)) / 30);
        this.settingIndex = Math.max(0, Math.min(SETTING_ROWS.length - 1, row));
        const setting = SETTING_ROWS[this.settingIndex];
        if (setting.key === 'muted') {
          this.#setSetting('muted', !this.settings.muted);
        } else if (x >= SLIDER_X - 8 && x <= SLIDER_X + SLIDER_W + 12) {
          const value = clamp01((x - SLIDER_X) / SLIDER_W);
          this.#setSetting(
            /** @type {'master'|'music'|'sfx'} */ (setting.key),
            Math.round(value * 10) / 10,
          );
        }
      }
      return;
    }
    if (this.overlay === 'credits') {
      this.overlay = null;
      return;
    }
    const hit = this.#menuHit(x, y);
    if (hit >= 0) {
      this.index = hit;
      this.activate();
    }
  }

  /** @param {number} x @param {number} y */
  movePointer(x, y) {
    if (this.overlay) return;
    this.hover = this.#menuHit(x, y);
    if (this.hover >= 0) this.index = this.hover;
  }

  /** @param {number} x @param {number} y */
  #menuHit(x, y) {
    if (x < 36 || x > 360) return -1;
    for (let i = 0; i < MENU.length; i += 1) {
      const top = 158 + i * 27;
      if (y >= top - 3 && y <= top + 23) return i;
    }
    return -1;
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;
    const bg = this.images['title-bg'];
    if (bg && bg.complete && bg.naturalWidth > 0) {
      cover(ctx, bg);
    } else {
      drawOffice(ctx, this.t, { lampOn: true });
    }

    // 左侧压暗，给标题和菜单让出可读性；右侧保留画面的雪和城门。
    const shade = ctx.createLinearGradient(0, 0, 480, 0);
    shade.addColorStop(0, 'rgba(2, 4, 7, 0.92)');
    shade.addColorStop(0.46, 'rgba(2, 4, 7, 0.62)');
    shade.addColorStop(0.78, 'rgba(2, 4, 7, 0.20)');
    shade.addColorStop(1, 'rgba(2, 4, 7, 0.32)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 480, 270);

    drawSnow(ctx, this.t, 0.55);
    drawFilmGrain(ctx, this.t);
    drawVignette(ctx, 0.55);

    drawLogo(ctx, 40, 38, '北岭', 60);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(215, 160, 82, 0.86)';
    ctx.fillText('BEILING · 1940s SIEGE', 42, 112);

    ctx.font = FONT_12;
    ctx.fillStyle = '#e8dfc8';
    ctx.fillText('坏消息该不该马上公布？', 42, 126);
    ctx.fillStyle = 'rgba(232, 223, 200, 0.72)';
    ctx.fillText('推演一座城市的 30 天', 42, 142);

    this.#drawMenu(ctx);
    this.#drawFooter(ctx);

    if (this.overlay) {
      ctx.fillStyle = 'rgba(2, 4, 7, 0.58)';
      ctx.fillRect(0, 0, 480, 270);
    }
    if (this.overlay === 'settings') this.#drawSettings(ctx);
    if (this.overlay === 'credits') this.#drawCredits(ctx);

    drawLetterbox(ctx, 10);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawMenu(ctx) {
    // 菜单下面垫一层暗底：雪地静帧再亮，12px/8px 字也不会被背景吃掉。
    ctx.fillStyle = 'rgba(2, 4, 7, 0.52)';
    ctx.fillRect(34, 154, 304, 84);
    ctx.fillStyle = 'rgba(215, 160, 82, 0.30)';
    ctx.fillRect(34, 154, 1, 84);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let i = 0; i < MENU.length; i += 1) {
      const item = MENU[i];
      const top = 158 + i * 27;
      const active = i === this.index;
      if (active) {
        ctx.fillStyle = 'rgba(215, 160, 82, 0.12)';
        ctx.fillRect(36, top - 3, 300, 23);
        ctx.fillStyle = '#b5533c';
        ctx.fillRect(36, top - 3, 3, 23);
      }
      ctx.font = FONT_8;
      ctx.fillStyle = active ? 'rgba(232, 223, 200, 0.82)' : 'rgba(232, 223, 200, 0.40)';
      ctx.fillText(`0${i + 1}`, 46, top + 1);
      ctx.font = FONT_12;
      ctx.fillStyle = active ? '#f0d7a4' : 'rgba(232, 223, 200, 0.66)';
      ctx.fillText(item.label, 64, top);
      ctx.font = FONT_8;
      ctx.fillStyle = active ? 'rgba(232, 223, 200, 0.78)' : 'rgba(232, 223, 200, 0.52)';
      ctx.fillText(item.sub, 64, top + 14);
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawFooter(ctx) {
    ctx.font = FONT_8;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(232, 223, 200, 0.62)';
    ctx.fillText('方向键选择 · Enter 确认 · Esc 返回', 40, 250);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(232, 223, 200, 0.44)';
    ctx.fillText('v1.0 · AIGC', 440, 250);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawSettings(ctx) {
    ctx.fillStyle = 'rgba(4, 7, 10, 0.94)';
    ctx.fillRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
    ctx.strokeStyle = 'rgba(215, 160, 82, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(PANEL_X + 0.5, PANEL_Y + 0.5, PANEL_W - 1, PANEL_H - 1);
    ctx.fillStyle = 'rgba(181, 83, 60, 0.75)';
    ctx.fillRect(PANEL_X + 14, PANEL_Y + 28, PANEL_W - 28, 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = FONT_12;
    ctx.fillStyle = '#f0d7a4';
    ctx.fillText('设置', PANEL_X + 14, PANEL_Y + 10);

    for (let i = 0; i < SETTING_ROWS.length; i += 1) {
      const row = SETTING_ROWS[i];
      const top = PANEL_Y + 48 + i * 30;
      const active = i === this.settingIndex;
      if (active) {
        ctx.fillStyle = 'rgba(215, 160, 82, 0.10)';
        ctx.fillRect(PANEL_X + 8, top - 4, PANEL_W - 16, 24);
        ctx.fillStyle = '#d7a052';
        ctx.fillRect(PANEL_X + 8, top - 4, 2, 24);
      }
      ctx.font = FONT_12;
      ctx.fillStyle = active ? '#f0d7a4' : 'rgba(232, 223, 200, 0.72)';
      ctx.fillText(row.label, PANEL_X + 18, top);

      if (row.key === 'muted') {
        ctx.textAlign = 'right';
        ctx.font = FONT_12;
        ctx.fillStyle = this.settings.muted ? '#d7a052' : 'rgba(232, 223, 200, 0.52)';
        ctx.fillText(this.settings.muted ? '开' : '关', PANEL_X + PANEL_W - 20, top);
        ctx.textAlign = 'left';
        continue;
      }

      const value = this.settings[/** @type {'master'|'music'|'sfx'} */ (row.key)];
      const filled = Math.round(value * 10);
      for (let seg = 0; seg < 10; seg += 1) {
        ctx.fillStyle = seg < filled ? 'rgba(215, 160, 82, 0.88)' : 'rgba(232, 223, 200, 0.16)';
        ctx.fillRect(SLIDER_X + seg * 12, top + 4, 9, 6);
      }
      ctx.textAlign = 'right';
      ctx.font = FONT_8;
      ctx.fillStyle = 'rgba(232, 223, 200, 0.62)';
      ctx.fillText(`${Math.round(value * 100)}`, SLIDER_X + SLIDER_W + 34, top + 3);
      ctx.textAlign = 'left';
    }

    ctx.textAlign = 'left';
    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(232, 223, 200, 0.62)';
    ctx.fillText('左右键调整 · 上下键换行 · Esc 返回', PANEL_X + 14, PANEL_Y + PANEL_H - 20);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawCredits(ctx) {
    const x = 58;
    const y = 34;
    const w = 364;
    const h = 202;
    ctx.fillStyle = 'rgba(4, 7, 10, 0.95)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(215, 160, 82, 0.5)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = 'rgba(181, 83, 60, 0.75)';
    ctx.fillRect(x + 14, y + 28, w - 28, 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = FONT_12;
    ctx.fillStyle = '#f0d7a4';
    ctx.fillText('创作手记', x + 14, y + 10);

    ctx.font = FONT_12;
    ctx.fillStyle = '#e8dfc8';
    ctx.fillText('坏消息该不该马上公布？', x + 16, y + 38);
    ctx.fillStyle = 'rgba(232, 223, 200, 0.74)';
    ctx.fillText('推演一座城市的 30 天。', x + 16, y + 56);

    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(232, 223, 200, 0.66)';
    const body = wrapText(
      ctx,
      '创作难点：各方的反应要因果相连、前后说得通；难在让公布和隐瞒两条路都有代价，而不是一条明显更好。',
      w - 32,
    );
    for (let i = 0; i < body.length; i += 1) {
      ctx.fillText(body[i], x + 16, y + 82 + i * 12);
    }

    ctx.fillStyle = 'rgba(215, 160, 82, 0.82)';
    ctx.fillText('鸣谢', x + 16, y + 132);
    ctx.fillStyle = 'rgba(232, 223, 200, 0.74)';
    ctx.fillText('感谢我的队友对我提供的音乐支持', x + 16, y + 148);

    ctx.fillStyle = 'rgba(215, 160, 82, 0.82)';
    ctx.fillText('我们队 · 想象与 AIGC 创作', x + 16, y + h - 34);
    ctx.fillStyle = 'rgba(232, 223, 200, 0.40)';
    ctx.fillText('点击 / Enter / Esc 返回', x + 16, y + h - 20);
  }

  snapshot() {
    return {
      phase: this.started ? 'started' : 'menu',
      overlay: this.overlay,
      index: this.index,
      settingIndex: this.settingIndex,
      menu: MENU.map((item) => item.id),
      settings: { ...this.settings },
      started: this.started,
    };
  }

  debug() {
    return {
      snapshot: () => this.snapshot(),
      move: (dir) => this.move(dir),
      activate: () => this.activate(),
      choose: (id) => {
        const i = MENU.findIndex((item) => item.id === id);
        if (i < 0) return false;
        this.index = i;
        this.activate();
        return true;
      },
      openSettings: () => { this.overlay = 'settings'; this.settingIndex = 0; },
      openCredits: () => { this.overlay = 'credits'; },
      closeOverlay: () => { this.overlay = null; },
      adjust: (dir) => this.adjust(dir),
      setSetting: (key, value) => this.#setSetting(key, value),
      start: () => this.start(),
    };
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 */
function cover(ctx, img) {
  const scale = Math.max(480 / img.naturalWidth, 270 / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (480 - w) / 2, (270 - h) / 2, w, h);
}

/**
 * 大字标题：暗影 + 暖白 + 红色压线，保持像素硬边。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {string} value
 * @param {number} size
 */
function drawLogo(ctx, x, y, value, size) {
  ctx.save();
  ctx.font = FONT_LOGO;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const chars = [...value];
  const gap = Math.round(size * 0.18);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);

  let cx = x;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.fillText(chars[i], Math.round(cx + 4), Math.round(y + 4));
    cx += widths[i] + gap;
  }

  cx = x;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillStyle = '#f2e4c4';
    ctx.fillText(chars[i], Math.round(cx), Math.round(y));
    cx += widths[i] + gap;
  }

  ctx.fillStyle = 'rgba(181, 83, 60, 0.9)';
  ctx.fillRect(x + 2, y + size + 6, total, 3);
  ctx.fillStyle = 'rgba(215, 160, 82, 0.55)';
  ctx.fillRect(x + 2, y + size + 11, total * 0.62, 1);
  ctx.restore();
}
