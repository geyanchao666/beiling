// @ts-check

import { Scene } from './Scene.js';
import {
  drawOffice, DESK_PHONE_BOX, DESK_CAP_BOX, DESK_FILE_BOX,
} from '../art/OfficeArt.js';
import { Subtitles } from '../ui/Subtitles.js';
import { HeadlineChoice } from '../ui/HeadlineChoice.js';
import { SiegeTimeline } from '../ui/SiegeTimeline.js';
import { ConsequenceShot } from '../ui/ConsequenceShot.js';
import { SupplyMap } from '../ui/SupplyMap.js';
import { IntelFolder } from '../ui/IntelFolder.js';
import { DecisionSheet } from '../ui/DecisionSheet.js';
import { INTEL_BY_DAY } from '../data/intel.js';
import {
  drawCover, drawFilmGrain, drawLetterbox, drawVignette,
} from '../art/CinematicArt.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const CALL_LINES = [
  { who: '你', text: '喂。' },
  { who: '电话', text: '北线撤下来了。桥没了。' },
  { who: '电话', text: '南门的人不够。秦戍在等你的话。' },
  { who: '电话', text: '粮仓的实数，不是报表上那个数。' },
  { who: '你', text: '差多少。' },
  { who: '电话', text: '差一半。撑不到解冻。' },
  { who: '你', text: '援军呢。' },
  { who: '电话', text: '朔京没有日期。你比我清楚。' },
  { who: '电话', text: '天一亮，晨报就要印。头版你定。' },
];

const OPTIONS = [
  {
    id: 'hope',
    headline: '城防稳固，援军在路上',
    sub: '援军没有日期。',
    crowd: 1,
    aftermath: [
      { who: '窗外', text: '第一批人往南门走。有人把报纸揣进怀里。' },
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

/** 军帽接出的主线背景：战争、主角、以及他答应过的事。 */
const CAP_FILM = [
  {
    key: 'trench',
    title: '北线 · 三年前',
    lines: [
      '北岭不是前线。至少在战报里不是。',
      '三年前，铁路把这座城和首都连在一起。今年冬天，铁路断了。',
    ],
  },
  {
    key: 'city',
    title: '围城 · 第十七天',
    lines: [
      '敌军从三面合围。友军在北线后撤。',
      '首都的命令只有四个字：守住北岭。',
    ],
  },
  {
    key: 'ration',
    title: '城防委员会 · 05:20',
    lines: [
      '城里还有八万人。粮仓的实数，只够二十天。',
      '你原本在军需处。现在，全城每天吃多少，由你签字。',
    ],
  },
  {
    key: 'press',
    title: '晨报 · 头版',
    lines: [
      '晨报每天都说城防稳固。',
      '你知道那是假的。可你也在那张报纸上签过字。',
    ],
  },
  {
    key: 'office',
    title: '你 · 值班室',
    lines: [
      '你答应过一件事：让这座城活到解冻。',
      '你期望，三十天后，城门还开着。',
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
   *   consequenceImages?: Record<string, HTMLImageElement>,
   *   cinematicImages?: Record<string, HTMLImageElement>,
   *   state?: import('../game/GameState.js').GameState,
   *   supplyEnabled?: boolean,
   *   startAtRinging?: boolean,
   *   startAtDesk?: boolean,
   * }} opts
   */
  constructor({
    keyboard, pointer, audio, sfx,
    consequenceImages = {}, cinematicImages = {},
    state = null, supplyEnabled = false,
    startAtRinging = false, startAtDesk = false,
  }) {
    super('OpeningScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.startAtRinging = startAtRinging;
    this.startAtDesk = startAtDesk;
    this.consequenceImages = consequenceImages;
    this.cinematicImages = cinematicImages;
    this.state = state;
    this.supplyEnabled = supplyEnabled;
    this.supplyDone = Boolean(state?.allocations?.[1]);
    this.supply = new SupplyMap();

    this.subtitles = new Subtitles({
      onBlip: (who) => {
        const freq = who === '电话' ? 470 : who === '你' ? 620 : who === '窗外' ? 720 : 560;
        this.audio.blip(freq, 0.018);
      },
    });
    this.choice = new HeadlineChoice();
    this.intel = new IntelFolder();
    this.sheet = new DecisionSheet();
    this.microChoice = null;
    this.timeline = new SiegeTimeline();
    this.timelineAuto = false;
    this.consequence = new ConsequenceShot();

    /** 后果图关掉后要继续的对白和回调。 */
    /** @type {{ who?: string, text: string }[]} */
    this.consequenceRest = [];
    /** @type {(() => void) | null} */
    this.consequenceDone = null;

    /** @type {'start'|'intro'|'desk'|'capLift'|'capLine'|'capAsk'|'capFilm'|'intel'|'specialIntro'|'special'|'specialAfter'|'ringing'|'call'|'choice'|'aftermath'|'night'|'title'} */
    this.phase = 'start';
    this.t = 0;
    this.phaseT = 0;

    this.ringing = false;
    this.offHook = false;
    this.ringTimer = 0;
    this.artilleryTimer = 5.5;
    this.shake = 0;

    // 转场后的案头：先看帽子和文件袋，电话暂时不响。
    this.desk = { cap: false, file: false };
    this.deskRingTimer = -1;
    // 军官帽拿起动画与“是否观看主线剧情”小流程。
    this.capLift = 0;
    this.capFlowDone = false;
    this.filmShot = 0;
    this.filmT = 0;
    this.filmFade = 0;
    this.filmHold = 0;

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
    this.supply.visible = false;
    this.supplyDone = Boolean(this.state?.allocations?.[1]);
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.advance()),
      this.keyboard.onPress('Enter', () => this.advance()),
      this.keyboard.onPress('KeyE', () => this.advance()),
      this.keyboard.onPress('Digit1', () => this.pick(0)),
      this.keyboard.onPress('Digit2', () => this.pick(1)),
      this.keyboard.onPress('Digit3', () => this.pick(2)),
      this.keyboard.onPress('KeyR', () => this.restart()),
      this.keyboard.onPress('Escape', () => this.escape()),
      this.keyboard.onPress('ArrowLeft', () => this.stepTimeline(-1)),
      this.keyboard.onPress('ArrowRight', () => this.stepTimeline(1)),
      this.pointer.onClick((p) => this.click(p.x, p.y)),
      this.pointer.onMove((p) => this.move(p.x, p.y)),
    );

    // 从电影转场接进来：先亮灯，桌上摆帽子和文件袋，电话在但不响。
    if (this.startAtDesk) {
      this.lampOn = true;
      this.phase = 'desk';
      this.phaseT = 0;
      this.ringing = false;
      this.offHook = false;
      this.desk = { cap: false, file: false };
      this.deskRingTimer = -1;
      this.capLift = 0;
      this.capFlowDone = false;
      this.ambientWanted = true;
    } else if (this.startAtRinging) {
      // 兼容旧入口：直接进入响铃。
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
    this.intel.update(dt);
    this.sheet.update(dt);
    this.timeline.update(dt);
    this.consequence.update(dt);
    this.supply.update(dt);

    // 开场黑幕：点击后 1 秒内退掉
    if (this.phase === 'start') {
      this.startDim = 0.30;
    } else if (this.phase === 'intro') {
      this.startDim = Math.max(0, 0.30 - this.phaseT * 0.4);
    } else {
      this.startDim = 0;
    }

    if (this.phase === 'intro' && this.phaseT > 1.15) {
      this.openIntel();
    }

    // 两件都看过之后，留半秒安静，再翻开第一天的情报夹。
    if (this.phase === 'desk' && this.deskRingTimer >= 0) {
      this.deskRingTimer -= dt;
      if (this.deskRingTimer <= 0) {
        this.deskRingTimer = -1;
        this.openIntel();
      }
    }

    // 军官帽：拿起来 → 沉默 → 问要不要看主线剧情。
    if (this.phase === 'capLift') {
      this.capLift = Math.min(1, this.capLift + dt / 0.55);
      if (this.capLift >= 1) this.#openCapLine();
    }

    // 主线背景：自动往下播，读完一句停 2.4 秒；点击立即下一句。
    if (this.phase === 'capFilm') {
      this.filmT += dt;
      this.filmFade = Math.min(1, this.filmFade + dt / 0.55);
      if (this.subtitles.visible && this.subtitles.isComplete) {
        this.filmHold += dt;
        if (this.filmHold > 2.4) {
          this.filmHold = 0;
          this.subtitles.advance();
        }
      } else {
        this.filmHold = 0;
      }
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
    this.deskRingTimer = -1;
    this.sfx.ring();
  }

  /** 第一天 05:20：先读情报夹；合上后接第一发炮弹。 */
  openIntel() {
    if (this.intel.visible) return;
    const data = INTEL_BY_DAY[1];
    if (!data) {
      this.#startRinging();
      return;
    }
    this.phase = 'intel';
    this.phaseT = 0;
    this.deskRingTimer = -1;
    this.sfx.paper();
    this.intel.open({
      day: 1,
      data,
      images: this.consequenceImages,
      echoLines: [],
      onDone: () => this.openSpecialIntro(),
    });
  }

  openSpecialIntro() {
    const special = INTEL_BY_DAY[1]?.special;
    if (!special?.intro?.length) {
      this.#startRinging();
      return;
    }
    this.phase = 'specialIntro';
    this.phaseT = 0;
    this.subtitles.start(
      special.intro.map((text) => ({ who: special.who ?? '窗外', text })),
      () => this.openSpecialSheet(),
    );
  }

  openSpecialSheet() {
    const special = INTEL_BY_DAY[1]?.special;
    if (!special) {
      this.#startRinging();
      return;
    }
    this.phase = 'special';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: special.title ?? '值班记录',
      day: special.header,
      prompt: special.question,
      options: special.options,
      onPick: (opt) => this.chooseSpecial(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseSpecial(opt) {
    const special = INTEL_BY_DAY[1]?.special;
    if (!special?.results?.[opt.id]) return;
    this.microChoice = opt.id;
    // 桌面城图要用到第一发炮弹的处置结果；先落状态，onContinue 里会幂等重放。
    this.state?.applyMicroChoice(1, opt.id);
    this.sfx.stamp();
    this.phase = 'specialAfter';
    this.phaseT = 0;
    this.subtitles.start(
      (special.results[opt.id].lines ?? []).map((text) => ({ who: special.who ?? '窗外', text })),
      () => this.#startRinging(),
    );
  }

  /** 头版后果之后，按第一发炮弹的处置收一夜，再上标题卡。 */
  openNight() {
    const night = INTEL_BY_DAY[1]?.night;
    if (!night) {
      this.#showTitle();
      return;
    }
    const lines = [...(night.common ?? []), ...(night.variants?.[this.microChoice] ?? [])];
    if (!lines.length) {
      this.#showTitle();
      return;
    }
    this.phase = 'night';
    this.phaseT = 0;
    this.subtitles.start(lines.map((text) => ({ text })), () => this.#showTitle());
  }

  #showTitle() {
    this.phase = 'title';
    this.phaseT = 0;
    this.sfx.bell();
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
   * 案头阶段：点帽子/文件袋，两件都点过之后电话才响。
   * @param {number} x
   * @param {number} y
   */
  #inspectDesk(x, y) {
    const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (inside(DESK_CAP_BOX) && !this.desk.cap && !this.capFlowDone) {
      this.desk.cap = true;
      this.capLift = 0;
      this.phase = 'capLift';
      this.phaseT = 0;
      this.sfx.click(640);
      return;
    }
    if (inside(DESK_FILE_BOX) && !this.desk.file) {
      this.desk.file = true;
      this.sfx.paper();
    }
    this.#maybeRing();
  }

  /** 帽子和文件都看完、且帽子的小流程走完，电话才响。 */
  #maybeRing() {
    if (!this.capFlowDone) return;
    if (this.desk.cap && this.desk.file && this.deskRingTimer < 0) {
      this.deskRingTimer = 0.55;
    }
  }

  /** 帽子的独白只留省略号，别替主角解释。 */
  #openCapLine() {
    this.capLift = 1;
    this.phase = 'capLine';
    this.phaseT = 0;
    this.subtitles.start([{ who: '你', text: '...........' }], () => this.#openCapAsk());
  }

  #openCapAsk() {
    this.phase = 'capAsk';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '值班记录',
      day: '05:20',
      prompt: '是否观看主线剧情？',
      options: [
        { id: 'watch', label: '观看主线剧情', sub: '开场那段' },
        { id: 'skip', label: '先不看', sub: '继续值班' },
      ],
      onPick: (opt) => {
        if (opt.id === 'watch') {
          this.#startCapFilm();
        } else {
          this.#afterCap();
        }
      },
    });
  }

  #startCapFilm() {
    this.phase = 'capFilm';
    this.phaseT = 0;
    this.filmShot = 0;
    this.filmT = 0;
    this.filmFade = 0;
    this.filmHold = 0;
    this.#startFilmShot(0);
  }

  /** @param {number} index */
  #startFilmShot(index) {
    const shot = CAP_FILM[index];
    if (!shot) {
      this.#endCapFilm();
      return;
    }
    this.filmShot = index;
    this.filmT = 0;
    this.filmFade = 0;
    this.filmHold = 0;
    this.sfx.click(480);
    this.subtitles.start(shot.lines.map((text) => ({ text })), () => {
      if (this.phase !== 'capFilm') return;
      if (index + 1 < CAP_FILM.length) this.#startFilmShot(index + 1);
      else this.#endCapFilm();
    });
  }

  #endCapFilm() {
    if (this.phase !== 'capFilm') return;
    this.subtitles.visible = false;
    this.subtitles.onDone = null;
    this.phase = 'desk';
    this.phaseT = 0;
    this.capFlowDone = true;
    this.filmFade = 0;
    this.#maybeRing();
  }

  #afterCap() {
    this.phase = 'desk';
    this.phaseT = 0;
    this.capFlowDone = true;
    this.#maybeRing();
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
    // 头版口径先落状态，桌面城图里的账目/民心才跟得上。onContinue 会幂等重放。
    this.state?.applyOpeningChoice(opt.id);
    this.#showConsequence(
      `opening-${opt.id}`,
      opt.aftermath,
      () => this.#afterHeadline(),
    );
  }

  /** 头版后果之后，第 1 天也摊开桌面城图；分完才收夜。 */
  #afterHeadline() {
    if (this.supplyEnabled && this.state && !this.supplyDone && !this.state.allocations?.[1]) {
      this.phase = 'supply';
      this.phaseT = 0;
      this.sfx.paper();
      this.supply.open({
        day: 1,
        state: this.state,
        images: { ...this.cinematicImages, ...this.consequenceImages },
        onDone: () => {
          this.supplyDone = true;
          this.openNight();
        },
      });
      return;
    }
    this.openNight();
  }

  /**
   * 先看后果静帧，再回办公室放下半句。
   * @param {string} key
   * @param {{ who?: string, text: string }[]} lines
   * @param {() => void} done
   */
  #showConsequence(key, lines, done) {
    const [first, ...rest] = lines;
    if (!first) {
      done();
      return;
    }
    this.consequenceRest = rest;
    this.consequenceDone = done;
    this.consequence.open({
      key,
      speaker: first.who ?? '',
      caption: first.text,
      images: this.consequenceImages,
    });
  }

  /** 后果图至少停留 0.4 秒；剩余对白回到办公室继续。 */
  closeConsequence() {
    if (!this.consequence.ready()) return false;
    this.consequence.close();
    const rest = this.consequenceRest;
    const done = this.consequenceDone;
    this.consequenceRest = [];
    this.consequenceDone = null;
    if (rest.length) this.subtitles.start(rest, done ?? undefined);
    else if (done) done();
    return true;
  }

  escape() {
    if (this.supply.visible) {
      this.supply.escape();
      return;
    }
    if (this.phase === 'capFilm') {
      this.#endCapFilm();
      return;
    }
    if (this.intel.visible) {
      this.intel.close();
      return;
    }
    if (this.timeline.visible) {
      this.closeTimeline();
      return;
    }
    if (this.consequence.visible) this.closeConsequence();
  }

  /** @param {number} i */
  pick(i) {
    if (this.supply.visible) {
      this.supply.pick(i);
      return;
    }
    if (this.sheet.visible) {
      const opt = this.sheet.options[i];
      if (!opt) return;
      this.sheet.index = i;
      this.sheet.confirm();
      return;
    }
    if (!this.choice.visible) return;
    const opt = this.choice.options[i];
    if (!opt) return;
    this.choice.index = i;
    this.choice.confirm();
  }

  /**
   * 空格：开始、推进对白。
   * 案头阶段不能跳过；接电话必须点电话本身，键盘不代劳。
   * 选择阶段不在这里推进，必须点纸片或按 1/2/3。
   */
  advance() {
    if (this.supply.visible) {
      this.supply.advance();
      return true;
    }
    if (this.intel.visible) {
      this.intel.advance();
      return true;
    }
    if (this.sheet.visible) {
      this.sheet.confirm();
      return true;
    }
    if (this.timeline.visible) {
      this.closeTimeline();
      return true;
    }
    if (this.consequence.visible) {
      this.closeConsequence();
      return true;
    }
    if (this.phase === 'start') {
      this.start();
      return true;
    }
    if (this.phase === 'capLine') {
      return this.subtitles.advance();
    }
    if (this.phase === 'capFilm') {
      this.filmHold = 0;
      if (this.subtitles.visible) return this.subtitles.advance();
      return true;
    }
    if (this.phase === 'desk') {
      // 必须真的点帽子和文件袋，不能靠空格跳过案头。
      return false;
    }
    if (this.phase === 'ringing') {
      // 接电话必须真的点电话；键盘不代劳，避免误接。
      return false;
    }
    if (
      this.phase === 'call'
      || this.phase === 'specialIntro'
      || this.phase === 'specialAfter'
      || this.phase === 'aftermath'
      || this.phase === 'night'
    ) {
      return this.subtitles.advance();
    }
    if (this.phase === 'title') {
      this.openTimeline(true);
      return true;
    }
    return false;
  }

  /** 标题卡之后先看 30 天战局，再进第 2 天。 */
  openTimeline(auto = false) {
    this.timelineAuto = auto;
    this.timeline.open({ currentSiege: 17 });
    this.sfx.paper();
  }

  closeTimeline() {
    if (!this.timeline.visible || !this.timeline.ready()) return;
    this.timeline.close();
    this.sfx.paper();
    if (this.timelineAuto) {
      this.timelineAuto = false;
      this.continueToDay();
    }
  }

  /** @param {number} delta */
  stepTimeline(delta) {
    if (this.timeline.visible) this.timeline.step(delta);
  }

  /**
   * 标题卡之后进入第 2 天。用微任务推迟换场，避免同一次点击被新场景重复处理。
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
    if (this.supply.visible) {
      this.supply.click(x, y);
      return;
    }
    if (this.intel.visible) {
      const what = this.intel.click(x, y);
      if (what !== 'none') this.sfx.paper();
      return;
    }
    if (this.sheet.visible) {
      if (this.sheet.clickAt(x, y)) this.sfx.click(640);
      return;
    }
    if (this.timeline.visible) {
      if (this.timeline.clickAt(x, y) === 'close') this.closeTimeline();
      return;
    }
    if (this.consequence.visible) {
      this.closeConsequence();
      return;
    }
    if (this.phase === 'start') {
      this.start();
      return;
    }
    if (this.phase === 'capLine') {
      this.subtitles.advance();
      return;
    }
    if (this.phase === 'capWatch') {
      this.#afterCap();
      return;
    }
    if (this.phase === 'desk') {
      this.#inspectDesk(x, y);
      return;
    }
    if (this.phase === 'ringing') {
      const b = DESK_PHONE_BOX;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) this.answer();
      return;
    }
    if (this.phase === 'choice') {
      this.choice.clickAt(x, y);
      return;
    }
    if (
      this.phase === 'call'
      || this.phase === 'specialIntro'
      || this.phase === 'specialAfter'
      || this.phase === 'aftermath'
      || this.phase === 'night'
    ) {
      this.subtitles.advance();
      return;
    }
    if (this.phase === 'title') {
      this.openTimeline(true);
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    if (this.supply.visible) {
      this.supply.move(x, y);
      return;
    }
    if (this.intel.visible) this.intel.setHover(x, y);
    if (this.sheet.visible) this.sheet.setHover(x, y);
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
    this.desk = { cap: false, file: false };
    this.deskRingTimer = -1;
    this.capLift = 0;
    this.capFlowDone = false;
    this.filmShot = 0;
    this.filmT = 0;
    this.filmFade = 0;
    this.filmHold = 0;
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
    this.intel.visible = false;
    this.intel.onDone = null;
    this.sheet.visible = false;
    this.sheet.onPick = null;
    this.microChoice = null;
    this.timeline.close();
    this.timelineAuto = false;
    this.consequence.close();
    this.consequenceRest = [];
    this.consequenceDone = null;
    this.supply.visible = false;
    this.supplyDone = false;
    this.sfx.stopAmbient();
  }

  /**
   * 主线背景静帧：黑边 + 缓慢推镜 + 字幕，复用序幕的十张电影底图。
   * @param {CanvasRenderingContext2D} ctx
   */
  #drawCapFilm(ctx) {
    const shot = CAP_FILM[this.filmShot] ?? CAP_FILM[0];
    ctx.fillStyle = '#020304';
    ctx.fillRect(0, 0, 480, 270);

    const img = this.cinematicImages?.[shot.key];
    const zoom = 1.015 + Math.min(1, this.filmT / 14) * 0.035;
    const shown = drawCover(ctx, img, { zoom, alpha: Math.min(1, this.filmFade) });
    if (!shown) drawOffice(ctx, this.t, { lampOn: true });

    drawVignette(ctx, 0.42);
    drawFilmGrain(ctx, this.t);
    drawLetterbox(ctx, 25);

    text(ctx, shot.title, 24, 6, 'rgba(215, 160, 82, 0.86)', FONT_8);
    text(ctx, '空格 / 点击 下一句 · Esc 跳过', 456, 6, 'rgba(232, 223, 200, 0.52)', FONT_8, 'right');

    if (this.filmFade < 1) {
      ctx.fillStyle = `rgba(2, 4, 7, ${1 - this.filmFade})`;
      ctx.fillRect(0, 0, 480, 270);
    }
    this.subtitles.render(ctx);
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;

    if (this.phase === 'capFilm') {
      this.#drawCapFilm(ctx);
      return;
    }

    drawOffice(ctx, this.t, {
      ringing: this.ringing,
      offHook: this.offHook,
      chosen: this.chosen,
      headline: this.headline,
      crowd: this.crowd,
      shake: this.shake,
      lampOn: this.lampOn,
      deskItems: this.startAtDesk,
      deskT: this.t,
      capLift: this.capLift,
    });

    if (this.timeline.visible) {
      this.timeline.render(ctx);
      return;
    }

    if (this.consequence.visible) {
      this.consequence.render(ctx);
      return;
    }

    if (this.supply.visible) {
      this.supply.render(ctx);
      return;
    }

    if (this.intel.visible) {
      this.intel.render(ctx);
      return;
    }

    if (this.phase === 'start') {
      ctx.fillStyle = `rgba(0, 0, 0, ${this.startDim})`;
      ctx.fillRect(0, 0, 480, 270);
      spaced(ctx, '北岭', 240, 68, 24, 8, '#e8dfc8');
      text(ctx, '围城第 17 天 · 距解冻 14 天 · 05:40', 240, 100, '#c9a05a', FONT_8, 'center');
      const pulse = 0.82 + Math.sin(this.t * 3) * 0.10;
      text(ctx, '点击开始', 241, 129, 'rgba(0, 0, 0, 0.85)', FONT_12, 'center');
      text(ctx, '点击开始', 240, 128, `rgba(232, 223, 200, ${pulse})`, FONT_12, 'center');
      return;
    }

    this.subtitles.render(ctx);
    this.choice.render(ctx);
    this.sheet.render(ctx);

    if (this.phase === 'desk') {
      // 左上角提示：只留这一行，别再加任务面板。
      const hint = 0.62 + Math.sin(this.t * 1.9) * 0.16;
      const hintText = this.desk.cap
        ? '点击机密文件档案'
        : this.desk.file
          ? '点击军官帽'
          : '点击军官帽和机密文件档案';
      text(ctx, hintText, 14, 7, `rgba(240, 196, 118, ${hint})`, FONT_12);
      ctx.fillStyle = `rgba(190, 135, 60, ${0.24 + hint * 0.25})`;
      ctx.fillRect(14, 22, 150, 1);
    }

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
      text(ctx, '围城第 17 天 · 距解冻 14 天 · 05:40', 240, 136, '#c9a05a', FONT_8, 'center');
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
      desk: { cap: this.desk.cap, file: this.desk.file },
      capLift: this.capLift,
      capFlowDone: this.capFlowDone,
      film: this.phase === 'capFilm'
        ? {
            shot: this.filmShot,
            total: CAP_FILM.length,
            label: CAP_FILM[this.filmShot]?.title ?? '',
            line: this.subtitles.visible ? this.subtitles.index : -1,
          }
        : null,
      deskRingTimer: this.deskRingTimer,
      audio: this.audio.ctx?.state ?? 'none',
      subtitle: this.subtitles.visible
        ? { index: this.subtitles.index, text: this.subtitles.lines[this.subtitles.index]?.text ?? '' }
        : null,
      choice: this.choice.visible ? { index: this.choice.index, options: this.choice.options.map((o) => o.id) } : null,
      intel: this.intel.visible ? this.intel.snapshot() : null,
      sheet: this.sheet.snapshot(),
      microChoice: this.microChoice,
      consequence: this.consequence.snapshot(),
      timeline: this.timeline.snapshot(),
      supplyEnabled: this.supplyEnabled,
      supplyDone: this.supplyDone,
      supply: this.supply.snapshot(),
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
      /** 测试用：跳过开场情报夹/第一发炮弹，直接响铃。 */
      skipMorning: () => {
        if (!['intel', 'specialIntro', 'special', 'specialAfter'].includes(this.phase)) return false;
        this.intel.visible = false;
        this.intel.onDone = null;
        this.sheet.visible = false;
        this.sheet.onPick = null;
        this.subtitles.visible = false;
        this.subtitles.onDone = null;
        this.#startRinging();
        return true;
      },
      restart: () => this.restart(),
      supply: () => this.supply.debug(),
      supplySnapshot: () => this.supply.snapshot(),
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
