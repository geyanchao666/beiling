// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import { drawMapShot, drawNewspaperShot } from '../art/IntroArt.js';
import {
  drawCover,
  drawLetterbox,
  drawVignette,
  drawFilmGrain,
  drawSnow,
  drawEmbers,
  drawDistantFlash,
  glow,
} from '../art/CinematicArt.js';
import {
  drawSearchlight,
  drawWarmWindows,
  drawFlag,
  drawSoldier,
  drawMarchingColumn,
  drawCrows,
  drawSteamPlume,
  drawSignalLamp,
  drawTrenchForeground,
  drawBreath,
  drawCigarette,
} from '../art/CinematicMotion.js';
import { INTRO_LINES } from '../data/introDialogue.js';
import { installBitmapText } from '../ui/BitmapText.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
// 字幕用合成粗体：12px 是这套字体的原生尺寸，再大就会超出 480 宽。
const FONT_12_BOLD = 'bold 12px "Fusion Pixel 12px Monospaced SC", monospace';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

/** @param {number} i */
function rand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 电影式序幕：
 * 战壕（两个兵）→ 战壕近景 → 城市 → 配给队列 → 印刷机与头版
 * → 伤兵收容所 → 南门 → 被炸的北线 → 沙盘 → 回到战壕
 * → 炮位余火 → 主席办公室。
 *
 * 两个兵从头到尾在同一条战壕里。中间切走的画面只是他们嘴里提到的东西，
 * 不是他们换了地方；办公室和电话是主席的，他们看不见也听不见。
 *
 * 画面底图是 AI 生成的电影静帧，动效由推镜、雪、烟、火星、炮火闪光、
 * 叠化和最后的像素化过渡完成。台词逐字出现时按角色发不同音高的短哔声。
 */
export class CinematicIntroScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   images: Record<string, HTMLImageElement>,
   *   voice?: { play(id:string): void, stop(): void } | null,
   *   fonts?: { main: any, small: any } | null,
   * }} opts
   */
  constructor({ keyboard, pointer, audio, sfx, images, voice = null, fonts = null }) {
    super('CinematicIntroScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.images = images;
    this.voice = voice;
    this.voiceIndex = -1;

    // 字幕逐字出现时的“滴滴”声：老兵低、慢，新兵高、快。
    this.blipLine = null;
    this.blipAt = -1;

    /** @type {'start'|'shot'|'done'} */
    this.phase = 'start';
    this.t = 0;
    this.shotIndex = 0;
    this.shotT = 0;
    this.cross = null;
    this.titleCrossT = -1;
    this.finished = false;
    this.natural = false;
    this.ambientStarted = false;

    /** @type {((natural: boolean) => void) | null} */
    this.onDone = null;

    /** @type {Array<() => void>} */
    this.unsubs = [];

    this.paperCanvas = makeCanvas();
    this.paperCtx = this.paperCanvas.getContext('2d');
    // 报纸画在离屏 canvas 上，主画面的位图字体管不到它；这里单独接管，
    // 否则头版文字会带灰度抗锯齿，放大后看不清。
    if (fonts) installBitmapText(this.paperCtx, fonts);
    this.paperFrame = -1;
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
    this.sfx.stopFire();
    this.voice?.stop();
  }

  get shot() { return SHOTS[this.shotIndex] ?? null; }

  /** @param {number} dt */
  update(dt) {
    this.t += dt;

    if (this.cross) {
      this.cross.t += dt;
      if (this.cross.t >= CROSS) this.cross = null;
    }

    if (!this.ambientStarted && this.audio.ctx?.state === 'running') {
      this.sfx.startAmbient();
      this.ambientStarted = true;
    }

    if (this.phase !== 'shot' || !this.shot) return;

    // 标题城景 → 第一段战壕：不是硬切，也不是从黑里出来，而是城市慢慢化掉。
    if (this.shotIndex === 0 && this.titleCrossT >= 0 && this.titleCrossT < TITLE_CROSS) {
      this.titleCrossT = Math.min(TITLE_CROSS, this.titleCrossT + dt);
    }

    const prev = this.shotT;
    this.shotT += dt;
    this.#cue(prev, this.shotT);
    this.#voiceCue();
    if (this.shotT >= this.shot.dur) this.#nextShot(true);
  }

  /**
   * 兼容旧的配音轨：主流程已经改成字幕滴滴声，不再传 voice。
   * 如果以后重新接语音，仍按每个镜头的 at 触发。
   */
  #voiceCue() {
    if (!this.voice) return;
    const lines = DIALOGUE[this.shot?.key];
    if (!lines || lines.length === 0) {
      if (this.voiceIndex !== -1) {
        this.voiceIndex = -1;
        this.voice.stop();
      }
      return;
    }
    let active = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (this.shotT >= lines[i].at) active = i;
    }
    if (active !== this.voiceIndex) {
      this.voiceIndex = active;
      if (active >= 0) this.voice.play(lines[active].id);
      else this.voice.stop();
    }
  }

  /** @param {number} a @param {number} b */
  #cue(a, b) {
    const hit = (at, fn) => { if (a < at && b >= at) fn(); };
    switch (this.shot?.key) {
      case 'trench':
        hit(0.5, () => this.sfx.artillery());
        hit(10.9, () => this.sfx.artillery());
        break;
      case 'trenchClose':
        hit(0.5, () => this.sfx.artillery());
        hit(12.9, () => this.sfx.artillery());
        break;
      case 'city':
        hit(0.5, () => this.sfx.artillery());
        break;
      case 'ration':
        hit(0.5, () => this.sfx.bell());
        hit(1.8, () => this.sfx.step('street'));
        hit(5.2, () => this.sfx.step('street'));
        hit(8.6, () => this.sfx.step('street'));
        break;
      case 'press':
        hit(0.4, () => this.sfx.paper());
        hit(3.55, () => this.sfx.stamp());
        hit(3.7, () => this.sfx.paper());
        break;
      case 'hospital':
        hit(0.4, () => this.sfx.door());
        hit(1.6, () => this.sfx.step('metal'));
        hit(6.8, () => this.sfx.step('metal'));
        hit(9.6, () => this.sfx.artillery());
        break;
      case 'street':
        hit(0.5, () => this.sfx.artillery());
        hit(1.1, () => this.sfx.truck());
        hit(2.0, () => this.sfx.step('street'));
        hit(3.4, () => this.sfx.step('street'));
        hit(4.8, () => this.sfx.step('street'));
        hit(6.2, () => this.sfx.step('street'));
        hit(7.2, () => this.sfx.artillery());
        hit(8.8, () => this.sfx.step('street'));
        hit(10.2, () => this.sfx.step('street'));
        break;
      case 'rail':
        hit(0.4, () => this.sfx.artillery());
        hit(1.6, () => this.sfx.truck());
        hit(7.3, () => this.sfx.artillery());
        break;
      case 'map':
        hit(0.3, () => this.sfx.paper());
        hit(2.1, () => this.sfx.click(760));
        hit(3.4, () => this.sfx.click(520));
        hit(16.0, () => this.sfx.artillery());
        break;
      case 'trenchEnd':
        hit(0.6, () => this.sfx.artillery());
        // 说完“炮。别抬头。”之后才落炮，别盖住台词
        hit(7.3, () => this.sfx.artillery());
        break;
      case 'brief':
        hit(0.4, () => this.sfx.artillery());
        hit(1.8, () => this.sfx.truck());
        hit(4.9, () => this.sfx.artillery());
        break;
      case 'office':
        // 电话在桌上，但这几秒不响；响声留给转场后的案头。
        hit(0.1, () => this.sfx.click(900));
        break;
      default:
        break;
    }
  }

  /** 只有看得到火的镜头（北线、炮位）才开燃烧声。 */
  #syncFire() {
    const key = this.shot?.key;
    if (key === 'rail' || key === 'brief') this.sfx.startFire();
    else this.sfx.stopFire();
  }

  begin() {
    if (this.phase !== 'start') return;
    this.audio.unlock();
    this.sfx.click(560);
    this.phase = 'shot';
    this.shotIndex = 0;
    this.shotT = 0;
    this.titleCrossT = 0;
    this.voiceIndex = -1;
    this.blipLine = null;
    this.blipAt = -1;
    this.sfx.artillery();
  }

  advance() {
    if (this.phase === 'start') { this.begin(); return true; }
    if (this.phase !== 'shot' || !this.shot) return false;

    // 有对话时，点击是“补完这一句 / 下一句”，不是直接跳过整段
    const lines = DIALOGUE[this.shot.key];
    if (lines && lines.length > 0) {
      let active = -1;
      for (let i = 0; i < lines.length; i += 1) {
        if (this.shotT >= lines[i].at) active = i;
      }
      if (active < 0) {
        this.shotT = lines[0].at;
        return true;
      }
      const line = lines[active];
      if (this.shotT < line.at + 0.5) {
        this.shotT = line.at + 0.5;
        return true;
      }
      if (active + 1 < lines.length) {
        this.shotT = lines[active + 1].at;
        return true;
      }
      this.#nextShot(false);
      return true;
    }

    if (this.shotT < this.shot.dur - 0.32) {
      this.shotT = this.shot.dur - 0.32;
    } else {
      this.#nextShot(false);
    }
    return true;
  }

  /** @param {boolean} natural */
  #nextShot(natural = false) {
    if (this.phase !== 'shot') return;
    const fromIndex = this.shotIndex;
    const fromT = this.shotT;
    this.shotIndex += 1;
    this.shotT = 0;
    this.voiceIndex = -1;
    this.blipLine = null;
    this.blipAt = -1;
    this.voice?.stop();
    this.#syncFire();

    if (this.shotIndex >= SHOTS.length) {
      this.finish(natural);
      return;
    }

    this.cross = { fromIndex, fromT, t: 0 };
    if (this.shot?.key === 'press') this.sfx.paper();
  }

  skip() {
    if (this.phase === 'done') return;
    this.audio.unlock();
    this.finish(false);
  }

  /** @param {boolean} natural */
  finish(natural = false) {
    if (this.finished) return;
    this.finished = true;
    this.natural = natural;
    this.phase = 'done';
    this.sfx.stopAmbient();
    this.voice?.stop();
    queueMicrotask(() => this.onDone?.(natural));
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;

    if (this.phase === 'start') {
      this.#drawCity(ctx, this.t, true);
      return;
    }

    if (this.phase === 'shot' && this.shot) {
      this.#drawShot(ctx, this.shotIndex, this.shotT);

      if (this.cross) {
        const p = clamp(this.cross.t / CROSS, 0, 1);
        const a = 1 - p * p * (3 - 2 * p);
        ctx.save();
        ctx.globalAlpha = a;
        this.#drawShot(ctx, this.cross.fromIndex, this.cross.fromT);
        ctx.restore();
      }

      // 开局：标题里的城景化成第一段战壕。
      if (this.shotIndex === 0 && this.titleCrossT >= 0 && this.titleCrossT < TITLE_CROSS) {
        const p = clamp(this.titleCrossT / TITLE_CROSS, 0, 1);
        const a = 1 - p * p * (3 - 2 * p);
        ctx.save();
        ctx.globalAlpha = a;
        this.#drawCity(ctx, this.t, false);
        ctx.restore();
      }

      drawLetterbox(ctx, 25);
      this.#drawDialogue(ctx, this.shot, this.shotT);
      // 操作提示和章节都放在上黑边，不压画面
      const hint = 0.32 + Math.sin(this.shotT * 1.6) * 0.06;
      text(ctx, '点击继续 · Esc 跳过', 466, 6, `rgba(205,216,220,${hint})`, FONT_12, 'right');

      return;
    }

    // 已将控制权交给 OpeningScene，保持最后一帧的办公室，别闪黑。
    drawOffice(ctx, 0, { lampOn: true, ringing: true });
  }

  /** @param {CanvasRenderingContext2D} ctx @param {number} index @param {number} t */
  #drawShot(ctx, index, t) {
    const shot = SHOTS[index];
    if (!shot) return;

    switch (shot.key) {
      case 'trench':
        this.#drawTrench(ctx, t, 'wide');
        break;
      case 'trenchClose':
        this.#drawTrench(ctx, t, 'close');
        break;
      case 'trenchEnd':
        this.#drawTrench(ctx, t, 'end');
        break;
      case 'city':
        this.#drawCity(ctx, t, false);
        break;
      case 'ration':
        this.#drawRation(ctx, t);
        break;
      case 'press':
        this.#drawPress(ctx, t);
        break;
      case 'hospital':
        this.#drawHospital(ctx, t);
        break;
      case 'street':
        this.#drawStreet(ctx, t);
        break;
      case 'rail':
        this.#drawRail(ctx, t);
        break;
      case 'map':
        this.#drawMap(ctx, t);
        break;
      case 'brief':
        this.#drawBrief(ctx, t);
        break;
      case 'office':
        this.#drawOfficeShot(ctx, t);
        break;
      default:
        ctx.fillStyle = '#030507';
        ctx.fillRect(0, 0, 480, 270);
    }
  }

  /** 城市定场/标题。 @param {CanvasRenderingContext2D} ctx */
  #drawCity(ctx, t, title) {
    // 每个镜头都有自己的时间轴；城市不再是第一段，推镜从头开始
    const a = t;
    const img = this.images.city;
    if (img) drawCover(ctx, img, { zoom: 1.015 + Math.min(0.055, a * 0.0055), panY: -2 });
    else { ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, 480, 270); }

    // 夜色和远处的火光
    ctx.fillStyle = 'rgba(2, 6, 9, 0.30)';
    ctx.fillRect(0, 0, 480, 270);

    // 两座塔楼上的探照灯：这是全片第一个明确的“活着”的信号
    drawSearchlight(ctx, a, {
      x: 66, y: 72, angle: 0.36, sweep: 0.17, speed: 0.27, length: 240,
      width: 0.20, alpha: 0.07, phase: 0.2,
    });
    drawSearchlight(ctx, a, {
      x: 402, y: 60, angle: 2.48, sweep: 0.21, speed: 0.23, length: 250,
      width: 0.19, alpha: 0.075, phase: 1.6,
    });
    glow(ctx, 66, 72, 12, '190, 220, 232', 0.13);
    glow(ctx, 402, 60, 12, '190, 220, 232', 0.13);
    drawCrows(ctx, a, { y: 40, count: 6, speed: 15, alpha: 0.6, seed: 3 });

    // 像素化后路灯会掉色，这里补回画面唯一的暖色
    const lampPulse = 0.82 + Math.sin(a * 2.1) * 0.08;
    glow(ctx, 169, 84, 34, '255, 150, 58', 0.20 * lampPulse);
    glow(ctx, 169, 84, 10, '255, 205, 132', 0.34 * lampPulse);
    ctx.fillStyle = `rgba(255, 225, 170, ${0.7 * lampPulse})`;
    ctx.fillRect(168, 82, 2, 3);

    // 塔楼/民居窗里没熄的灯
    drawWarmWindows(ctx, a, [
      { x: 61, y: 76, g: 8 },
      { x: 73, y: 84, g: 5 },
      { x: 399, y: 66, g: 7 },
      { x: 412, y: 78, g: 5 },
      { x: 286, y: 146, g: 6 },
      { x: 300, y: 142, g: 4 },
    ], 11);

    // 城头旗
    drawFlag(ctx, 423, 72, a, { w: 22, h: 11, dir: -1, alpha: 0.92 });

    // 底部的巡逻：两个人，一盏灯，从雪地里走过去
    // 他们在画面最前景，比例要压过中景那个孤兵，不能缩成两个小点。
    for (let i = 0; i < 2; i += 1) {
      const px = 26 + ((a * 8.0 + i * 34) % 392);
      drawSoldier(ctx, px, 238, a, {
        scale: 1.32,
        dir: 1,
        phase: (px / (2 * 7.6 * 1.32)) * Math.PI * 2,
        lantern: i === 0,
        rifle: true,
        coat: i === 0 ? '#101820' : '#0a1218',
      });
    }

    drawDistantFlash(ctx, a, 350, 135, 1.2);
    drawSnow(ctx, a, 0.75);
    drawVignette(ctx, 0.62);
    drawFilmGrain(ctx, a);
    drawLetterbox(ctx, 25);

    if (title) {
      // 标题带压暗，避免窗棂/城垛把字切碎
      const band = ctx.createLinearGradient(0, 46, 0, 178);
      band.addColorStop(0, 'rgba(3, 5, 8, 0.10)');
      band.addColorStop(0.18, 'rgba(3, 5, 8, 0.88)');
      band.addColorStop(0.82, 'rgba(3, 5, 8, 0.88)');
      band.addColorStop(1, 'rgba(3, 5, 8, 0.10)');
      ctx.fillStyle = band;
      ctx.fillRect(0, 46, 480, 132);

      ctx.fillStyle = 'rgba(223, 162, 60, 0.42)';
      ctx.fillRect(128, 56, 224, 1);
      ctx.fillRect(128, 166, 224, 1);

      spaced(ctx, '北岭', 240, 66, 24, 9, '#e8dfc8');
      text(ctx, '第 1 天 · 05:40 · 围城第 17 天 · 距解冻 14 天', 240, 102, '#c9a05a', FONT_12, 'center');
      ctx.fillStyle = 'rgba(223, 162, 60, 0.30)';
      ctx.fillRect(164, 120, 152, 1);

      const pulse = 0.78 + Math.sin(t * 3) * 0.12;
      text(ctx, '点击开始', 240, 132, `rgba(232,223,200,${pulse})`, FONT_12, 'center');
      text(ctx, 'Esc 跳过序幕', 240, 150, 'rgba(200,210,215,0.52)', FONT_12, 'center');
    } else {
      // 第一段城市镜头：标题淡出，画面继续推近
      const fadeA = clamp(1 - t / 2.0, 0, 1);
      if (fadeA > 0.001) {
        ctx.fillStyle = `rgba(3,5,8,${fadeA * 0.35})`;
        ctx.fillRect(0, 0, 480, 270);
      }
    }
  }

  /** 配给队列：街口领粮的人。 @param {CanvasRenderingContext2D} ctx */
  #drawRation(ctx, t) {
    const img = this.images.ration;
    const push = 1.015 + Math.min(0.05, t * 0.0042);
    if (img) drawCover(ctx, img, { zoom: push, panX: -2, panY: 0 });
    else { ctx.fillStyle = '#061018'; ctx.fillRect(0, 0, 480, 270); }

    ctx.fillStyle = 'rgba(4, 9, 14, 0.22)';
    ctx.fillRect(0, 0, 480, 270);

    // 左侧铺子的暖灯和门里冒出来的热气，是这条街上唯一还活着的东西
    const warm = 0.85 + Math.sin(t * 2.3) * 0.10;
    glow(ctx, 44, 150, 78, '255, 148, 56', 0.16 * warm);
    glow(ctx, 96, 156, 34, '255, 186, 104', 0.10 * warm);
    drawSteamPlume(ctx, t, {
      x: 40, y: 148, count: 4, rise: 30, drift: 12, speed: 0.13, size: 3,
    });

    // 街尽头的雾里偶尔有炮火的反光
    drawDistantFlash(ctx, t, 286, 104, 3.7);
    drawSnow(ctx, t, 1);
    drawVignette(ctx, 0.58);
    drawFilmGrain(ctx, t);
  }

  /** 伤兵收容所：长厅、两排油灯、尽头一个红十字。 @param {CanvasRenderingContext2D} ctx */
  #drawHospital(ctx, t) {
    const img = this.images.hospital;
    const push = 1.015 + Math.min(0.045, t * 0.0038);
    if (img) drawCover(ctx, img, { zoom: push, panX: -3, panY: -1 });
    else { ctx.fillStyle = '#0a0806'; ctx.fillRect(0, 0, 480, 270); }

    // 室内比街上更暗、更冷；灯是唯一的热源
    ctx.fillStyle = 'rgba(6, 9, 10, 0.26)';
    ctx.fillRect(0, 0, 480, 270);

    // 两排油灯各自闪，接触不良的那几盏最明显
    const lamps = [
      [70, 197], [112, 193], [150, 189], [188, 186],
      [292, 190], [330, 187], [372, 184], [414, 184],
      [140, 105], [340, 104],
    ];
    for (let i = 0; i < lamps.length; i += 1) {
      const f = 0.80 + Math.sin(t * (5.1 + i * 0.7) + i * 2.3) * 0.12
        + Math.sin(t * 1.7 + i) * 0.06;
      glow(ctx, lamps[i][0], lamps[i][1], 14, '255, 186, 96', 0.075 * Math.max(0, f));
    }

    // 高窗透进来的雪光
    const cool = 0.06 + Math.sin(t * 2.2) * 0.015;
    glow(ctx, 240, 72, 42, '150, 196, 190', cool);

    // 一名勤务兵沿着中间过道往镜头走：脚踩在地板上，不横穿病床。
    const walkP = (t * 0.045) % 1;
    const walkY = 181 + walkP * 54;
    const walkScale = 0.55 + walkP * 0.35;
    drawSoldier(ctx, 240 + Math.sin(t * 0.7) * 3, walkY, t, {
      scale: walkScale,
      dir: 1,
      phase: t * 3.4,
      alpha: 0.66,
      rifle: false,
      role: 'orderly',
      coat: '#04080a',
    });

    // 地板上的尘雾
    drawSteamPlume(ctx, t, {
      x: 240, y: 236, count: 5, rise: 34, drift: 4, speed: 0.10, size: 3.2,
    });
    drawVignette(ctx, 0.66);
    drawFilmGrain(ctx, t);
  }

  /**
   * 战壕。开场、近景、结尾三段用同一张底片，只换取景和光。
   * 这样观众看到的是同一条壕沟，而不是“过几秒换个地方”。
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} t
   * @param {'wide'|'close'|'end'} mode
   */
  #drawTrench(ctx, t, mode) {
    const close = mode === 'close';
    const ending = mode === 'end';
    // 结尾换一张新底片：雪坡战壕里的三人，不再复用开场那张脸。
    const img = ending ? (this.images.trenchBattle ?? this.images.trench) : this.images.trench;
    const dur = this.shot?.dur ?? 12;

    const push = ending
      ? 1.06 + Math.min(0.035, t * 0.0035)
      : close
        ? 1.14 + Math.min(0.035, t * 0.0025)
        : 1.02 + Math.min(0.045, t * 0.0035);
    const panX = close ? -(t / dur) * 14 : ending ? -4 : 0;
    const panY = close ? -5 : ending ? -2 : 1;
    const shake = ending && t > 7.12 && t < 7.62 ? Math.sin(t * 100) * 2.4 : 0;

    ctx.save();
    ctx.translate(shake, shake * 0.4);
    if (img) drawCover(ctx, img, { zoom: push, panX, panY });
    else { ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, 480, 270); }

    // 冷色压一层，压掉像素化后的杂色
    ctx.fillStyle = 'rgba(4, 10, 16, 0.20)';
    ctx.fillRect(0, 0, 480, 270);
    // 开场/近景把背景里的第三个人压成剪影，让两张脸成为唯一的焦点。
    // 结尾的新底片是三人全景，不再压暗，否则会把右边的兵抹掉。
    if (!ending) {
      const back = ctx.createRadialGradient(240, 128, 8, 240, 128, 66);
      back.addColorStop(0, 'rgba(3, 7, 11, 0.86)');
      back.addColorStop(0.5, 'rgba(3, 7, 11, 0.56)');
      back.addColorStop(1, 'rgba(3, 7, 11, 0)');
      ctx.fillStyle = back;
      ctx.fillRect(164, 54, 152, 158);
    }

    // 远处炮火：不密，只是让他们身后的天一直在亮
    drawDistantFlash(ctx, t, 384, 62, 5.1);
    drawDistantFlash(ctx, t, 70, 96, 9.4);

    // 画面外炭火的暖光，和冷蓝对峙
    const ember = 0.55 + Math.sin(t * 2.7) * 0.15;
    glow(ctx, 252, 226, 72, '255, 138, 52', 0.055 * ember);
    drawEmbers(ctx, t, 252, 224);

    // 嘴边的哈气。坐标按开场底片的脸校准；结尾换了新底片，不再套用。
    if (!ending) {
      const leftMouth = close ? [200, 99] : [207, 108];
      const rightMouth = close ? [298, 102] : [294, 111];
      drawBreath(ctx, t, leftMouth[0], leftMouth[1], 0.05, 1);
      drawBreath(ctx, t, rightMouth[0], rightMouth[1], 0.47, -1);
      drawCigarette(ctx, t, rightMouth[0] - 5, rightMouth[1] + 1, close ? 1 : 0.9);
      // 沙袋、壕壁、靠在壕沿上的步枪
      drawTrenchForeground(ctx, t, { alpha: 1 });
    }

    drawSnow(ctx, t, ending ? 1.15 : close ? 0.8 : 0.9);

    // 结尾：说完“炮。别抬头。”之后才落炮。新底片本身没有爆炸，
    // 光、震动和火星都在这里补，落点放在画面右侧的雪坡。
    if (ending && t > 6.9 && t < 8.15) {
      const q = clamp(1 - Math.abs(t - 7.3) / 0.34, 0, 1);
      const halo = clamp(1 - Math.abs(t - 7.3) / 0.8, 0, 1);
      const core = clamp(1 - Math.abs(t - 7.3) / 0.18, 0, 1);
      if (halo > 0) {
        glow(ctx, 372, 142, 190, '255, 146, 68', 0.48 * halo);
        glow(ctx, 318, 174, 250, '255, 196, 128', 0.16 * halo);
        const fire = ctx.createRadialGradient(470, 120, 6, 470, 120, 230);
        fire.addColorStop(0, `rgba(255, 224, 170, ${0.62 * halo})`);
        fire.addColorStop(0.35, `rgba(255, 158, 82, ${0.28 * halo})`);
        fire.addColorStop(1, 'rgba(255, 120, 50, 0)');
        ctx.fillStyle = fire;
        ctx.fillRect(240, 0, 240, 270);
      }
      if (core > 0) {
        // 落点核心：画面右侧雪坡上的一团白热光
        const hit = ctx.createRadialGradient(428, 152, 2, 428, 152, 120);
        hit.addColorStop(0, `rgba(255, 252, 226, ${0.88 * core})`);
        hit.addColorStop(0.18, `rgba(255, 214, 140, ${0.62 * core})`);
        hit.addColorStop(0.55, `rgba(255, 132, 52, ${0.24 * core})`);
        hit.addColorStop(1, 'rgba(255, 90, 30, 0)');
        ctx.fillStyle = hit;
        ctx.fillRect(308, 32, 172, 230);
      }
      if (q > 0) {
        ctx.fillStyle = `rgba(255, 186, 112, ${0.42 * q})`;
        ctx.fillRect(0, 0, 480, 270);
        ctx.fillStyle = `rgba(255, 246, 224, ${0.24 * q})`;
        ctx.fillRect(0, 0, 480, 270);
      }
    }

    drawVignette(ctx, close ? 0.70 : 0.64);
    drawFilmGrain(ctx, t);
    ctx.restore();
  }

  /** 印刷机 + 头版。 @param {CanvasRenderingContext2D} ctx */
  #drawPress(ctx, t) {
    const img = this.images.press;
    if (img) drawCover(ctx, img, { zoom: 1.02 + Math.min(0.035, t * 0.004), panX: -4, panY: 1 });
    else { ctx.fillStyle = '#0a0806'; ctx.fillRect(0, 0, 480, 270); }

    // 印刷车间的暖灯
    glow(ctx, 100, 50, 170, '255, 168, 74', 0.10);
    glow(ctx, 370, 230, 100, '240, 150, 62', 0.06);
    drawSnow(ctx, t, 0.22);
    drawSteamPlume(ctx, t, {
      x: 92, y: 82, count: 5, rise: 44, drift: 14, speed: 0.10, size: 3.4,
    });

    const p = ease(clamp((t - 0.7) / 2.1, 0, 1));
    if (p > 0) {
      // 每一帧重画头版：滚筒和纸纹都在动，不是一张贴图。
      const frame = Math.floor(t * 30);
      if (this.paperCtx && frame !== this.paperFrame) {
        this.paperFrame = frame;
        drawNewspaperShot(this.paperCtx, 1.9 + t);
      }
      const scale = lerp(0.82, 1.04, p);
      const w = 320 * scale;
      const h = 196 * scale;
      const cx = 242;
      const cy = lerp(255, 139, p) + Math.sin(t * 1.8) * 0.6;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.035 + p * 0.012 + Math.sin(t * 2.3) * 0.004);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(-w / 2 + 7, -h / 2 + 9, w, h);
      // 报纸是像素画，关掉平滑，头版字才不会糊成一团灰边。
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.paperCanvas, 68, 52, 320, 196, -w / 2, -h / 2, w, h);
      // 纸边压暗
      ctx.strokeStyle = 'rgba(50, 38, 24, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      // 盖“准印”：纸上的红章是这段戏真正的动作
      drawPressStamp(ctx, t, w, h);
      ctx.restore();
    }

    // 压印闪光
    if (t > 3.42 && t < 3.78) {
      const q = 1 - Math.abs(t - 3.58) / 0.18;
      ctx.fillStyle = `rgba(255, 214, 145, ${0.10 * q})`;
      ctx.fillRect(0, 0, 480, 270);
    }
    drawVignette(ctx, 0.55);
    drawFilmGrain(ctx, t);
  }

  /** 南门街头 + 前景报纸。 @param {CanvasRenderingContext2D} ctx */
  #drawStreet(ctx, t) {
    const img = this.images.street;
    const push = 1.015 + Math.min(0.05, t * 0.0042);
    if (img) drawCover(ctx, img, { zoom: push, panX: -3, panY: 0 });
    else { ctx.fillStyle = '#061018'; ctx.fillRect(0, 0, 480, 270); }

    // 远处的炮击和城市火光
    drawDistantFlash(ctx, t, 330, 115, 2.3);
    drawSnow(ctx, t, 1);
    drawCrows(ctx, t, { y: 45, count: 5, speed: 17, alpha: 0.55, seed: 7 });
    if (img) {
      // 只在画面下半部补一点火星，避免整张图被粒子糊住
      drawEmbers(ctx, t, 120, 238);
    }

    // 路灯的暖色和卡车头灯：静帧里的灯不会呼吸，这里补上
    drawWarmWindows(ctx, t, [
      { x: 29, y: 117, g: 9 },
      { x: 92, y: 118, g: 6 },
      { x: 450, y: 101, g: 12 },
    ], 21);
    const head = 0.6 + Math.sin(t * 3.1) * 0.16;
    glow(ctx, 374, 208, 22, '255, 208, 148', 0.10 * head);

    // 一列兵从南门出发。底图里的人站着，这一列必须真的走。
    drawMarchingColumn(ctx, t, {
      x0: 420,
      y: 238,
      count: 5,
      dir: -1,
      speed: 22,
      spacing: 30,
      scale: 1.18,
      startAt: 0.8,
      lantern: true,
    });

    // 卡车排气
    drawSteamPlume(ctx, t, {
      x: 346, y: 210, count: 5, rise: 26, drift: -18, speed: 0.20, size: 3,
    });

    // 前景：一个背对镜头的人举着报纸。报纸是市民相信的版本。
    const paperIn = ease(clamp((t - 1.7) / 1.8, 0, 1));
    if (paperIn > 0) {
      drawForegroundReader(ctx, t, paperIn);
    }

    drawVignette(ctx, 0.52);
    drawFilmGrain(ctx, t);
  }

  /** 北线铁路：被炸的军列。 @param {CanvasRenderingContext2D} ctx */
  #drawRail(ctx, t) {
    const img = this.images.railBomb;
    const shake = t > 5.6 && t < 6.25 ? Math.sin(t * 88) * 1.6 : 0;
    ctx.save();
    ctx.translate(shake, shake * 0.35);
    if (img) drawCover(ctx, img, { zoom: 1.03 + Math.min(0.05, t * 0.0045), panX: -4, panY: 0 });
    else { ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, 480, 270); }

    ctx.fillStyle = 'rgba(3, 5, 7, 0.14)';
    ctx.fillRect(0, 0, 480, 270);
    drawSnow(ctx, t, 1.05);
    drawCrows(ctx, t, { y: 34, count: 3, speed: 11, alpha: 0.42, seed: 12 });

    // 两节着火的机车往上冒烟，烟比静帧更慢、更高
    drawSteamPlume(ctx, t, {
      x: 112, y: 82, count: 9, rise: 104, drift: 42, speed: 0.085, size: 7, light: true,
    });
    drawSteamPlume(ctx, t, {
      x: 286, y: 76, count: 11, rise: 116, drift: 48, speed: 0.075, size: 8, light: true,
    });
    drawSteamPlume(ctx, t, {
      x: 384, y: 94, count: 7, rise: 88, drift: 34, speed: 0.10, size: 6, light: true,
    });
    // 轮边的白汽
    drawSteamPlume(ctx, t, {
      x: 180, y: 194, count: 5, rise: 26, drift: -12, speed: 0.5, size: 3.2,
    });
    drawEmbers(ctx, t, 286, 190);
    drawEmbers(ctx, t, 190, 172);

    // 火光的呼吸
    const flare = 0.55 + Math.sin(t * 2.6) * 0.2;
    glow(ctx, 286, 188, 92, '245, 128, 48', 0.14 * flare);
    glow(ctx, 178, 160, 58, '224, 86, 38', 0.08 * flare);
    glow(ctx, 400, 120, 44, '220, 80, 40', 0.06 * flare);

    // 又一轮爆炸：火团顶起来，画面震一下
    if (t > 5.6 && t < 6.5) {
      const q = 1 - Math.abs(t - 5.95) / 0.35;
      if (q > 0) {
        ctx.fillStyle = `rgba(255, 172, 92, ${0.13 * q})`;
        ctx.fillRect(0, 0, 480, 270);
        ctx.fillStyle = `rgba(255, 238, 210, ${0.06 * q})`;
        ctx.fillRect(0, 0, 480, 270);
      }
    }

    // 还挂着的信号灯：线路断了，灯还亮
    drawSignalLamp(ctx, 440, 118, t, { alpha: 0.7 });

    // 沿铁轨往回走的人：车停了，人还在动
    drawMarchingColumn(ctx, t, {
      x0: 476, y: 238, count: 3, dir: -1, speed: 17,
      spacing: 26, scale: 1.05, startAt: 0.7, lantern: true,
    });

    drawVignette(ctx, 0.6);
    drawFilmGrain(ctx, t);
    ctx.restore();
  }

  /** 沙盘。 @param {CanvasRenderingContext2D} ctx */
  #drawMap(ctx, t) {
    const p = clamp(t / (this.shot?.dur ?? 9.5), 0, 1);
    ctx.save();
    ctx.translate(240, 135);
    ctx.scale(1.01 + p * 0.025, 1.01 + p * 0.025);
    ctx.translate(-240, -135);
    drawMapShot(ctx, t);
    ctx.restore();
  }

  /**
   * 炮位余火：替代原来那张密不透风的情况通报。
   * 只留一张夜空、一堆火、几个走过的兵，不给观众做视觉搜索。
   * @param {CanvasRenderingContext2D} ctx
   */
  #drawBrief(ctx, t) {
    const img = this.images.gunsNight;
    if (img) drawCover(ctx, img, { zoom: 1.02 + Math.min(0.045, t * 0.006), panX: -2, panY: -1 });
    else { ctx.fillStyle = '#05090d'; ctx.fillRect(0, 0, 480, 270); }

    // 冷色压一层，只把中间的火留亮
    ctx.fillStyle = 'rgba(3, 8, 12, 0.20)';
    ctx.fillRect(0, 0, 480, 270);

    const flick = 0.78 + Math.sin(t * 7.1) * 0.12 + Math.sin(t * 12.7 + 1.7) * 0.06;
    glow(ctx, 206, 104, 150, '255, 150, 70', 0.10 * flick);
    drawEmbers(ctx, t, 212, 142);
    drawSnow(ctx, t, 0.62);
    drawVignette(ctx, 0.62);
    drawFilmGrain(ctx, t);
  }

  /** 办公室/身份。 @param {CanvasRenderingContext2D} ctx */
  #drawOfficeShot(ctx, t) {
    // 最后一段直接使用游戏本体办公室：同一盏灯、同一部电话、同一套像素，
    // 不再从 AI 静帧“像素化”过去，画风在这里必须完全对齐。
    ctx.fillStyle = '#020304';
    ctx.fillRect(0, 0, 480, 270);
    const inP = ease(clamp(t / 1.2, 0, 1));
    if (inP <= 0) return;

    ctx.save();
    ctx.globalAlpha *= inP;
    // 电话在桌上，但先不响；让观众先安静地落到这间屋子里。
    drawOffice(ctx, t, { lampOn: true });
    ctx.restore();

    // 最后 1 秒把电影层淡出，只留下游戏本体办公室，交接不跳
    const endFade = ease(clamp(((this.shot?.dur ?? 10.5) - t) / 1.0, 0, 1));

    // 窗外：探照灯扫过、雪落下、远处炮火
    ctx.save();
    ctx.globalAlpha *= endFade;
    ctx.beginPath();
    ctx.rect(132, 64, 216, 108);
    ctx.clip();
    drawSearchlight(ctx, t, {
      x: 148, y: 34, angle: 1.12, sweep: 0.38, speed: 0.30, length: 250,
      width: 0.22, alpha: 0.05, phase: 0.8,
    });
    drawSnow(ctx, t, 0.34);
    drawWarmWindows(ctx, t, [
      { x: 164, y: 132, g: 5 },
      { x: 186, y: 140, g: 4 },
      { x: 318, y: 128, g: 5 },
      { x: 336, y: 134, g: 3 },
    ], 41);
    drawDistantFlash(ctx, t, 330, 120, 4.4);
    ctx.restore();

    // 身份卡：不抢电话和台灯，放在桌面右下
    const cardP = ease(clamp((t - 2.2) / 1.2, 0, 1)) * endFade;
    if (cardP > 0) drawNameCard(ctx, cardP);
  }

  /**
   * 两个士兵的对话就是旁白。画面继续介绍城市，台词负责局势和态度。
   * @param {CanvasRenderingContext2D} ctx
   * @param {{key:string,dur:number}} shot
   * @param {number} t
   */
  #drawDialogue(ctx, shot, t) {
    const lines = DIALOGUE[shot.key] ?? [];
    const a = clamp((t - 0.7) / 0.5, 0, 1);
    if (a <= 0) return;
    const out = clamp((shot.dur - t) / 0.6, 0, 1);
    const alpha = Math.min(a, out);

    ctx.save();
    ctx.globalAlpha *= alpha;
    // 章节在上黑边，像胶片场记；没有台词的通报/电话也要有场记
    const chapter = CHAPTERS[shot.key];
    if (chapter) {
      text(ctx, chapter, 14, 6, 'rgba(214, 174, 100, 0.86)', FONT_12, 'left');
      ctx.fillStyle = 'rgba(214, 174, 100, 0.26)';
      ctx.fillRect(14, 21, 42, 1);
    }

    if (lines.length === 0) { ctx.restore(); return; }

    // 下黑边只有一句台词：谁在说，说了什么
    let active = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (t >= lines[i].at) active = i;
    }
    if (active < 0) { this.blipLine = null; ctx.restore(); return; }
    const line = lines[active];
    const next = lines[active + 1];
    const reveal = clamp((t - line.at) / 0.5, 0, 1);
    const leave = next
      ? clamp((next.at - t) / 0.28, 0, 1)
      : clamp((shot.dur - t) / 0.5, 0, 1);
    const chars = [...line.text];
    const n = Math.max(0, Math.ceil(chars.length * reveal));
    const value = chars.slice(0, n).join('');

    // 文字逐字出现时按角色出短哔：老兵低沉、间隔慢，新兵偏高、间隔快。
    // 这是替代配音的“说话声”，不是无线电摩斯码。
    if (this.blipLine !== line.id) {
      this.blipLine = line.id;
      this.blipAt = -1;
    }
    if (reveal < 1 && n > 0) {
      const interval = line.who === '老兵' ? 0.075 : 0.052;
      if (this.blipAt < 0 || t - this.blipAt >= interval) {
        const ch = chars[n - 1];
        if (ch && !/[，。！？；…、\s]/.test(ch)) {
          const old = line.who === '老兵';
          this.audio.blip(old ? 132 : 196, old ? 0.04 : 0.028);
          this.blipAt = t;
        }
      }
    }

    const speaker = `${line.who}：`;
    ctx.font = FONT_12_BOLD;
    const sw = ctx.measureText(speaker).width;
    const full = ctx.measureText(line.text).width;
    const total = sw + 6 + full;
    const x = Math.max(14, Math.round(240 - total / 2));
    const y = 250;

    ctx.globalAlpha *= leave;
    text(ctx, speaker, x, y, SPEAKER_COLOR[line.who] ?? 'rgba(220, 214, 198, 0.94)', FONT_12_BOLD, 'left');
    text(ctx, value, x + sw + 6, y, 'rgba(235, 229, 212, 0.95)', FONT_12_BOLD, 'left');
    ctx.restore();
  }

  snapshot() {
    const lines = this.shot ? DIALOGUE[this.shot.key] : null;
    let activeLine = null;
    if (lines) {
      for (const line of lines) {
        if (this.shotT >= line.at) activeLine = line;
      }
    }
    return {
      phase: this.phase,
      shot: this.shot?.key ?? null,
      shotIndex: this.shotIndex,
      shotT: Math.round(this.shotT * 100) / 100,
      duration: this.shot?.dur ?? 0,
      cross: this.cross ? Math.round((this.cross.t / CROSS) * 100) / 100 : 0,
      natural: this.natural,
      finished: this.finished,
      dialogue: activeLine ? { who: activeLine.who, text: activeLine.text } : null,
      voiceIndex: this.voice ? this.voiceIndex : null,
      images: Object.fromEntries(Object.entries(this.images).map(([k, v]) => [k, !!(v && (v.naturalWidth || v.width))])),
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
        this.voiceIndex = -1;
        this.voice?.stop();
        this.#syncFire();
        return true;
      },
      snapshot: () => this.snapshot(),
    };
  }
}

const SHOTS = [
  { key: 'trench', dur: 9.5 },
  { key: 'trenchClose', dur: 16.9 },
  { key: 'city', dur: 12.5 },
  { key: 'ration', dur: 11.3 },
  { key: 'press', dur: 13.7 },
  { key: 'hospital', dur: 11.8 },
  { key: 'street', dur: 20.9 },
  { key: 'rail', dur: 10.7 },
  { key: 'map', dur: 21.1 },
  { key: 'trenchEnd', dur: 9.3 },
  { key: 'brief', dur: 7.0 },
  { key: 'office', dur: 10.5 },
];

const CROSS = 1.0;
const TITLE_CROSS = 0.8;

const CHAPTERS = {
  trench: '序 · 战壕',
  trenchClose: '序 · 战壕',
  city: '一 · 城',
  ration: '二 · 配给',
  press: '三 · 头版',
  hospital: '四 · 伤兵',
  street: '五 · 南门',
  rail: '六 · 北线',
  map: '七 · 沙盘',
  trenchEnd: '八 · 换岗',
  brief: '九 · 炮位',
  office: '十 · 电话',
};

/**
 * 台词文本在 src/data/introDialogue.js，语音生成脚本也用同一份，
 * 避免字幕和声音对不上。
 * @type {Record<string, {id:string,who:string,at:number,text:string}[]>}
 */
const DIALOGUE = {};
for (const line of INTRO_LINES) {
  (DIALOGUE[line.shot] ??= []).push(line);
}

const SPEAKER_COLOR = {
  老兵: 'rgba(214, 166, 96, 0.96)',
  新兵: 'rgba(158, 186, 198, 0.94)',
};

/** @returns {HTMLCanvasElement} */
function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 270;
  return c;
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_12, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(value, Math.round(x), Math.round(y));
}

/** @param {CanvasRenderingContext2D} ctx */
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
 * 盖在头版上的“准印”。从上方压下、停住、抬起，红章留在纸上。
 * 坐标系是纸张局部坐标：x 在 [-w/2, w/2]，y 在 [-h/2, h/2]。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} w
 * @param {number} h
 */
function drawPressStamp(ctx, t, w, h) {
  if (t < 2.8) return;
  const targetX = w * 0.26;
  const targetY = h * 0.40;
  const down = clamp((t - 2.8) / 0.72, 0, 1);
  const up = clamp((t - 4.25) / 0.7, 0, 1);
  const y = t < 4.25
    ? lerp(-74, targetY, ease(down))
    : lerp(targetY, -86, ease(up));
  // 不要在这里 return：印章抬起后，纸上那枚红印必须继续留在版面上。
  const shake = t > 3.52 && t < 3.76 ? Math.sin(t * 92) * 1.4 : 0;

  // 先盖章，再把印章压在上面；抬起时红章才完整露出来
  if (t >= 3.52) {
    ctx.save();
    ctx.translate(targetX, targetY - 8);
    ctx.rotate(-0.10);
    ctx.globalAlpha *= clamp((t - 3.52) / 0.12, 0, 1);
    ctx.strokeStyle = 'rgba(143, 47, 39, 0.88)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-32, -12, 64, 24);
    ctx.strokeStyle = 'rgba(143, 47, 39, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-29, -9, 58, 18);
    text(ctx, '准 印', 0, -7, 'rgba(143, 47, 39, 0.94)', FONT_12, 'center');
    ctx.restore();
    // 油墨飞点
    for (let i = 0; i < 10; i += 1) {
      const a = rand(i + 40) * Math.PI * 2;
      const r = 18 + rand(i + 50) * 18;
      ctx.fillStyle = `rgba(143, 47, 39, ${0.25 + rand(i) * 0.35})`;
      ctx.fillRect(targetX + Math.cos(a) * r, targetY - 6 + Math.sin(a) * r * 0.55, 1, 1);
    }
  }

  ctx.save();
  ctx.globalAlpha *= clamp((4.95 - t) / 0.35, 0, 1);
  ctx.translate(targetX + shake, y);
  ctx.rotate(-0.10);

  // 手柄
  ctx.fillStyle = '#2b1a10';
  ctx.fillRect(-5, -60, 10, 30);
  ctx.fillStyle = '#4a2d19';
  ctx.fillRect(-3, -57, 4, 24);
  ctx.fillStyle = 'rgba(220, 190, 150, 0.12)';
  ctx.fillRect(-5, -60, 1, 28);

  // 木座
  ctx.fillStyle = '#141719';
  ctx.fillRect(-20, -31, 40, 19);
  ctx.fillStyle = '#262a2c';
  ctx.fillRect(-20, -31, 40, 2);
  ctx.fillStyle = '#080a0b';
  ctx.fillRect(-20, -14, 40, 3);
  ctx.fillStyle = 'rgba(200, 210, 205, 0.10)';
  ctx.fillRect(-16, -28, 1, 12);

  // 印面
  ctx.fillStyle = '#5b1f1a';
  ctx.fillRect(-22, -12, 44, 12);
  ctx.fillStyle = 'rgba(143, 47, 39, 0.92)';
  ctx.fillRect(-22, -3, 44, 3);
  ctx.fillStyle = 'rgba(230, 150, 120, 0.16)';
  ctx.fillRect(-22, -12, 44, 1);

  ctx.restore();
}

/**
 * 前景读报人：只画背对镜头的肩、帽子和手，不画脸。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t
 * @param {number} appear
 */
function drawForegroundReader(ctx, t, appear) {
  const sway = Math.sin(t * 0.7) * 0.8;
  ctx.save();
  ctx.globalAlpha *= appear;

  // 肩/大衣的暗部：只压左下角，不抢报纸
  ctx.fillStyle = 'rgba(4, 7, 10, 0.94)';
  ctx.beginPath();
  ctx.moveTo(-32, 270);
  ctx.lineTo(-24, 242);
  ctx.quadraticCurveTo(-6, 230, 22, 226);
  ctx.quadraticCurveTo(44, 228, 56, 244);
  ctx.lineTo(62, 270);
  ctx.closePath();
  ctx.fill();
  // 大衣肩上的冷光
  ctx.strokeStyle = 'rgba(130, 162, 176, 0.20)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, 235);
  ctx.quadraticCurveTo(18, 225, 42, 232);
  ctx.stroke();

  // 礼帽：比之前小，避免变成一坨黑
  ctx.fillStyle = 'rgba(3, 6, 8, 0.97)';
  ctx.beginPath();
  ctx.ellipse(13 + sway, 219, 17, 5, -0.10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(2 + sway, 205, 24, 14);
  ctx.fillStyle = 'rgba(110, 140, 152, 0.12)';
  ctx.fillRect(2 + sway, 205, 24, 1);

  // 举报纸的手臂
  ctx.strokeStyle = 'rgba(5, 8, 10, 0.95)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(48, 245);
  ctx.quadraticCurveTo(66, 232, 88, 224);
  ctx.stroke();

  // 报纸：只用画面内的字，不写旁白
  const px = 30;
  const py = 178;
  const w = 112;
  const h = 64;
  const flutter = Math.sin(t * 1.9) * 0.006;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.075 + flutter);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(4, 6, w, h);
  ctx.fillStyle = '#d9cfb4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8f2f27';
  ctx.fillRect(4, 5, w - 8, 2);
  text(ctx, '援军已在路上', 5, 10, '#1b1711', FONT_12, 'left');
  text(ctx, '南门守军：稳固', 5, 26, '#1b1711', FONT_12, 'left');
  ctx.fillStyle = 'rgba(70, 58, 41, 0.4)';
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(6, 42 + i * 3, 38 + ((i * 13) % 30), 1);
  }
  // 头版照片的灰块
  ctx.fillStyle = 'rgba(50, 52, 52, 0.35)';
  ctx.fillRect(62, 41, 42, 20);
  ctx.fillStyle = 'rgba(225, 216, 193, 0.12)';
  for (let yy = 0; yy < 20; yy += 3) ctx.fillRect(62, 41 + yy, 42, 1);
  ctx.restore();

  // 手：只露一点，说明是人在举着
  ctx.fillStyle = 'rgba(139, 101, 75, 0.9)';
  ctx.fillRect(88, 229, 6, 5);
  ctx.fillStyle = 'rgba(7, 10, 12, 0.9)';
  ctx.fillRect(85, 230, 7, 4);

  ctx.restore();
}

/**
 * 桌面上的身份纸卡。放在台灯和电话右侧，不挡交互。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} p
 */
function drawNameCard(ctx, p) {
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha *= p;
  ctx.translate(232, 208 + (1 - p) * 7);
  ctx.rotate(-0.012);
  const w = 156;
  const h = 32;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(5, 6, w, h);
  ctx.fillStyle = '#d8cfb4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e4dcc4';
  ctx.fillRect(1, 1, w - 2, 2);
  ctx.strokeStyle = 'rgba(70, 55, 36, 0.62)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  // 左侧竖排红条，像委员会的信笺
  ctx.fillStyle = '#8f2f27';
  ctx.fillRect(7, 6, 2, h - 12);
  text(ctx, '北岭城防委员会', 16, 5, '#1d1912', FONT_12, 'left');
  text(ctx, '主  席', 16, 19, '#3a2a15', FONT_12, 'left');

  // 右下角的小圆印
  ctx.strokeStyle = 'rgba(143, 47, 39, 0.55)';
  ctx.beginPath();
  ctx.arc(w - 15, h - 11, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(143, 47, 39, 0.65)';
  ctx.fillRect(w - 16, h - 12, 2, 2);
  ctx.restore();
}
