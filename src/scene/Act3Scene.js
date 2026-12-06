// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import { Subtitles } from '../ui/Subtitles.js';
import { DecisionSheet } from '../ui/DecisionSheet.js';
import { NewsCard } from '../ui/NewsCard.js';
import { SiegeTimeline } from '../ui/SiegeTimeline.js';
import { ConsequenceShot } from '../ui/ConsequenceShot.js';
import { IntelFolder } from '../ui/IntelFolder.js';
import { RouteBoard } from '../ui/RouteBoard.js';
import { EndingScreen } from '../ui/EndingScreen.js';
import { NEWS_BY_DAY } from '../data/news.js';
import { INTEL_BY_DAY } from '../data/intel.js';
import {
  DAY9_OPTIONS, DAY9_SUB_OPTIONS, AFTER_DAY9, AFTER_DAY9_SUB,
  DAY10_OPTIONS, DAY10_EVAC_OPTIONS, AFTER_DAY10, AFTER_DAY10_EVAC,
  DAY11_ROUTES, DAY11_PREP_OPTIONS, AFTER_DAY11,
  DAY12_OPTIONS, AFTER_DAY12,
  DAY13_OPTIONS, DAY13_CALL_OPTIONS, AFTER_DAY13, AFTER_DAY13_CALL,
  DAY14_EDITIONS, AFTER_DAY14, ENDINGS,
} from '../data/act3.js';
import { ledgerNightLine } from '../game/PublicLedger.js';
import { allocationSummary } from '../game/Supplies.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const PAPER_BY_DAY7 = {
  truth: '南门血战',
  iron: '城防如铁',
  fold: '血战之后，城防仍在',
};

const PAPER_BY_DAY9 = {
  public: '三十天',
  deny: '报馆清查',
  sacrifice: '泄密者已查获',
};

const DAY10_LABELS = {
  medicine: '征药',
  ceasefire: '医疗停火',
  garrison: '先保守军',
  evacuate: '撤空医院',
};

const DAY11_LABELS = {
  hold: '守城',
  autonomy: '自治停火',
  evac: '撤城',
  truth: '公开真相',
};

const ROUTE_IMAGE = {
  hold: 'day11-hold',
  autonomy: 'day11-autonomy',
  evac: 'day11-evac',
  truth: 'day11-truth',
};

const ACTION_IMAGE = {
  hold: { mines: 'day11-hold', guide: 'day11-evac', reserve: 'day11-hold' },
  autonomy: { truce: 'day10-ceasefire', handover: 'day11-autonomy', terms: 'day11-autonomy' },
  evac: { rail: 'day10-evacuate', tunnel: 'day12-tunnel', column: 'day10-evacuate' },
  truth: { broadcast: 'day12-broadcast', press: 'day11-truth', archive: 'day13-lastnight' },
};

const PREP_LINES = {
  stockpile: [{ who: '粮库', text: '最后一批粮被封存。钥匙在你身上，街上开始数日子。' }],
  fortify: [{ who: '南门', text: '预备队填进城墙。秦戍把最后一张牌摊在桌上。' }],
  guarantee: [{ who: '南面', text: '公开保证送到对面。陆廷芳说，公开的纸更容易被撕。' }],
  annex: [{ who: '桌下', text: '秘密附件签了。难看的条款暂时不会有人看见。' }],
  schedule: [{ who: '北门', text: '车次表贴出来。工人先走，队伍没有乱。' }],
  civilians: [{ who: '北门', text: '妇孺先走。车队慢了半拍，但没有人被留下。' }],
  print: [{ who: '印刷间', text: '全文照登。苏敏把最后一个名字核对了两遍。' }],
  withhold: [{ who: '印刷间', text: '守军番号被涂掉。真相少了一块，南门多活一天。' }],
};

const PATH_INTRO = {
  hold: [
    { who: '秦戍', text: '“守城可以。但你要告诉我，援军在哪。”' },
    { who: '你', text: '“北线。四十里。也许明天，也许后天。”' },
    { text: '秦戍把南门钥匙放在桌上。钥匙是热的。' },
  ],
  autonomy: [
    { who: '韩廷', text: '“你要谈，可以。别用北岭的名义签。”' },
    { who: '陆廷芳', text: '“用我的名义。主战派那边，我来压。”' },
    { text: '两条电话线同时响着。你先接了南面。' },
  ],
  evac: [
    { who: '工头', text: '“北线还能走人。车不够，油也不够。”' },
    { who: '秦戍', text: '“南门我守。你们走。”' },
    { text: '没有人问谁先走。名单已经在桌上。' },
  ],
  truth: [
    { who: '苏敏', text: '“印机还能开一次。纸只够一面。”' },
    { who: '你', text: '“那就印最重要的那一面。”' },
    { text: '印刷间的灯亮了。城市在等一张纸。' },
  ],
};

/**
 * 第三幕：第 9–14 天。独立场景，避免把前两幕的日循环继续撑大。
 * 每天共用：晨报 → 情报夹 → 特殊事件 → 主决断 → 后果 → 夜间 → 日结。
 * 第 11 天加路线图，第 14 天直接进结局。
 */
export class Act3Scene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   state: import('../game/GameState.js').GameState,
   *   consequenceImages?: Record<string, HTMLImageElement>,
   *   skipDayCard?: boolean,
   *   onContinue?: () => void,
   * }} opts
   */
  constructor({
    keyboard, pointer, audio, sfx, state,
    consequenceImages = {}, skipDayCard = true, onContinue = () => {},
  }) {
    super('Act3Scene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.state = state;
    this.consequenceImages = consequenceImages;
    this.skipDayCard = skipDayCard;
    this.onContinue = onContinue;

    this.news = new NewsCard();
    this.intel = new IntelFolder();
    this.timeline = new SiegeTimeline();
    this.consequence = new ConsequenceShot();
    this.sheet = new DecisionSheet();
    this.subtitles = new Subtitles({
      onBlip: (who) => {
        const freq = who === '电话' ? 470 : who === '秦戍' ? 520 : 640;
        this.audio.blip(freq, 0.018);
      },
    });
    this.route = new RouteBoard();
    this.ending = new EndingScreen({ images: consequenceImages });

    /** @type {'news'|'intel'|'archive'|'specialIntro'|'special'|'specialAfter'|'main'|'mainAfter'|'sub'|'subAfter'|'routeIntro'|'route'|'routeAfter'|'prep'|'prepAfter'|'actionIntro'|'action'|'actionAfter'|'call'|'callAfter'|'night'|'dayEnd'|'final'|'finalAfter'|'ending'} */
    this.phase = 'news';
    this.phaseT = 0;
    this.t = 0;
    this.continued = false;

    this.endedDay = state.day;
    this.endedFoodDays = state.foodDays;
    this.endedCoalDays = state.coalDays;
    this.endedAmmoDays = state.ammoDays;

    this.consequenceRest = [];
    /** @type {(() => void) | null} */
    this.consequenceDone = null;
    this.archiveT = 0;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.phaseT = 0;
    this.continued = false;
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.advance()),
      this.keyboard.onPress('Enter', () => this.advance()),
      this.keyboard.onPress('KeyE', () => this.advance()),
      this.keyboard.onPress('Digit1', () => this.pick(0)),
      this.keyboard.onPress('Digit2', () => this.pick(1)),
      this.keyboard.onPress('Digit3', () => this.pick(2)),
      this.keyboard.onPress('Digit4', () => this.pick(3)),
      this.keyboard.onPress('Digit5', () => this.pick(4)),
      this.keyboard.onPress('KeyR', () => this.restart()),
      this.keyboard.onPress('Escape', () => this.escape()),
      this.pointer.onClick((p) => this.click(p.x, p.y)),
      this.pointer.onMove((p) => this.move(p.x, p.y)),
    );
    this.openNews();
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
    this.news.update(dt);
    this.intel.update(dt);
    this.timeline.update(dt);
    this.consequence.update(dt);
    this.sheet.update(dt);
    this.subtitles.update(dt);
    this.route.update(dt);
    this.ending.update(dt);
    if (this.phase === 'archive') this.archiveT += dt;

    if (this.audio.ctx?.state === 'running') this.sfx.startAmbient();
  }

  /** 当天晨报上印着的昨日头版。 */
  #frontPage() {
    const c = this.state.choices;
    const d = this.state.day;
    if (d === 9) return PAPER_BY_DAY7[c.day7] ?? '城防如铁';
    if (d === 10) return PAPER_BY_DAY9[c.day9] ?? '报馆清查';
    if (d === 11) return DAY10_LABELS[c.day10] ?? '医院';
    if (d === 12) return DAY11_LABELS[c.day11] ?? '四条路';
    if (d === 13) return '最后一夜';
    if (d === 14) return '解冻前一日';
    return '北岭';
  }

  #frontPageLabel() {
    const d = this.state.day;
    if (d === 9) return '头版 · 第 7 天';
    if (d === 10) return '昨日头版 · 第 9 天';
    if (d === 11) return '昨日决断 · 第 10 天';
    if (d === 12) return '昨日路线 · 第 11 天';
    if (d === 13) return '昨日头版 · 未刊';
    return '今日 · 第 14 天';
  }

  openNews() {
    const data = NEWS_BY_DAY[this.state.day];
    if (!data) {
      this.afterNews();
      return;
    }
    this.phase = 'news';
    this.phaseT = 0;
    this.sfx.paper();
    this.news.open({
      day: this.state.day,
      edition: this.state.day,
      opening: this.state.choices.opening,
      headline: this.#frontPage(),
      headlineLabel: this.#frontPageLabel(),
      world: data.world,
      letter: data.letter,
    });
  }

  closeNews() {
    if (!this.news.ready()) return;
    this.news.close();
    this.afterNews();
  }

  afterNews() {
    if (this.state.day === 14) {
      this.openFinalEdition();
      return;
    }
    if (INTEL_BY_DAY[this.state.day]) {
      this.openIntel();
      return;
    }
    this.openSpecialIntro();
  }

  #echoKey(from) {
    const c = this.state.choices;
    if (from === 'day8') return c.day8Main;
    if (from === 'day9') return c.day9;
    if (from === 'day10') return c.day10;
    if (from === 'day11') return c.day11;
    if (from === 'day12') return c.day12;
    if (from === 'day13') return c.day13;
    return null;
  }

  openIntel() {
    const data = INTEL_BY_DAY[this.state.day];
    const echo = data.echoes?.[0];
    const echoKey = echo ? this.#echoKey(echo.from) : null;
    const echoLines = echo
      ? echo.lines?.[echoKey] ?? Object.values(echo.lines ?? {})[0] ?? []
      : [];
    this.phase = 'intel';
    this.phaseT = 0;
    this.sfx.paper();
    this.intel.open({
      day: this.state.day,
      data,
      images: this.consequenceImages,
      echoLines,
      secrecyText: this.state.knowledgeLine(),
      secrecyLabel: '知情',
      onDone: () => this.afterIntel(),
    });
  }

  afterIntel() {
    if (this.state.day === 9) {
      this.phase = 'archive';
      this.phaseT = 0;
      this.archiveT = 0;
      return;
    }
    this.openSpecialIntro();
  }

  openSpecialIntro() {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    if (!special?.intro?.length) {
      this.afterSpecial();
      return;
    }
    this.phase = 'specialIntro';
    this.phaseT = 0;
    this.subtitles.start(
      special.intro.map((text) => ({ who: special.who ?? '值班室', text })),
      () => this.openSpecial(),
    );
  }

  openSpecial() {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    if (!special) {
      this.afterSpecial();
      return;
    }
    this.phase = 'special';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: special.title ?? '值班记录',
      day: special.header ?? `第 ${this.state.day} 天`,
      prompt: special.question,
      options: special.options,
      onPick: (opt) => this.chooseSpecial(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseSpecial(opt) {
    const id = this.state.applyMicroChoice(this.state.day, opt.id);
    if (!id) return;
    const special = INTEL_BY_DAY[this.state.day]?.special;
    const lines = special?.results?.[id]?.lines ?? [];
    this.sfx.stamp();
    this.phase = 'specialAfter';
    this.phaseT = 0;
    this.subtitles.start(
      lines.map((text) => ({ who: special?.who ?? '值班室', text })),
      () => this.afterSpecial(),
    );
  }

  afterSpecial() {
    const d = this.state.day;
    if (d === 9) {
      this.openMain();
      return;
    }
    if (d === 10) {
      this.openHospitalShot();
      return;
    }
    if (d === 11) {
      this.openRouteIntro();
      return;
    }
    if (d === 12) {
      this.openActionIntro();
      return;
    }
    if (d === 13) {
      this.openMain();
      return;
    }
    this.openMain();
  }

  /** 第 10 天：先看一眼医院，再签处置单。 */
  openHospitalShot() {
    this.#showConsequence(
      'hospital',
      [
        { who: '医院', text: '走廊里躺着一百多人。窗外每隔一刻钟落一次炮。' },
        { who: '院长', text: '“今天没有止痛药了。”' },
      ],
      () => this.openMain(),
    );
  }

  /** 第 11 天：三条电话线同时响，然后摊开路线图。 */
  openRouteIntro() {
    this.phase = 'routeIntro';
    this.phaseT = 0;
    this.sfx.paper();
    this.subtitles.start(
      [
        { who: '电话', text: '秦戍：南门还有三百七十四人。守，还是走？' },
        { who: '电话', text: '韩廷：首都要一份稳定报告。今天必须给。' },
        { who: '电话', text: '苏敏：印机还能开一次。你想让城里看见什么？' },
        { who: '你', text: '把地图铺开。四条路，今天选一条。' },
      ],
      () => this.openRoute(),
    );
  }

  openRoute() {
    this.phase = 'route';
    this.phaseT = 0;
    this.sfx.paper();
    this.route.open({
      routes: DAY11_ROUTES,
      availability: this.state.routeAvailability(),
      onPick: (picked) => this.chooseRoute(picked),
    });
  }

  /** @param {{ id: string }} picked */
  chooseRoute(picked) {
    const id = this.state.applyDay11Choice(picked.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'routeAfter';
    this.phaseT = 0;
    this.#showConsequence(
      ROUTE_IMAGE[id] ?? 'defense-hold',
      AFTER_DAY11[id] ?? AFTER_DAY11.hold,
      () => this.openPrep(),
    );
  }

  openPrep() {
    const path = this.state.path ?? 'hold';
    const options = DAY11_PREP_OPTIONS[path] ?? DAY11_PREP_OPTIONS.hold;
    this.phase = 'prep';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '路线配套 · 最后一道命令',
      day: `第 ${this.state.day} 天 · ${DAY11_LABELS[path] ?? '路线'}`,
      prompt: '这条路上，先做哪一件事？',
      options,
      onPick: (opt) => this.choosePrep(opt),
    });
  }

  /** @param {{ id: string }} opt */
  choosePrep(opt) {
    const id = this.state.applyDay11Prep(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'prepAfter';
    this.phaseT = 0;
    this.subtitles.start(
      PREP_LINES[id] ?? [{ who: '办公室', text: '命令传下去了。' }],
      () => this.openNight(),
    );
  }

  /** 第 12 天：先让路线自己说话，再给最后动作。 */
  openActionIntro() {
    const path = this.state.path ?? 'hold';
    this.phase = 'actionIntro';
    this.phaseT = 0;
    this.subtitles.start(PATH_INTRO[path] ?? PATH_INTRO.hold, () => this.openAction());
  }

  openAction() {
    const path = this.state.path ?? 'hold';
    const options = [...(DAY12_OPTIONS[path] ?? DAY12_OPTIONS.hold)];
    if (this.state.eastSeed >= 2) {
      options.push({
        id: 'east',
        label: '把电台调到东缘',
        sub: '那段没有呼号的信号还在。',
      });
    }
    this.phase = 'action';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '第 12 天 · 最后动作',
      day: `围城第 ${this.state.siegeDay} 天 · 解冻前三天`,
      prompt: '路已经选了。今天把哪一件事做完？',
      options,
      onPick: (opt) => this.chooseAction(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseAction(opt) {
    if (opt.id === 'east') {
      this.state.seedEast(4);
      this.state.choices.day12 = 'east';
      this.state.flags.eastCall = true;
      this.sfx.stamp();
      this.phase = 'actionAfter';
      this.phaseT = 0;
      this.#showConsequence(
        'day12-broadcast',
        [
          { who: '东缘', text: '你把频率调到最东边。静电里有一个很轻的呼号，重复着一句：往东，雪会停。' },
          { text: '你记下了频率。没有告诉任何人。' },
        ],
        () => this.openNight(),
      );
      return;
    }

    const path = this.state.path ?? 'hold';
    const id = this.state.applyDay12Choice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'actionAfter';
    this.phaseT = 0;
    const lines = AFTER_DAY12[path]?.[id] ?? [{ who: '办公室', text: '命令传下去了。' }];
    const image = ACTION_IMAGE[path]?.[id] ?? ROUTE_IMAGE[path] ?? 'white-flag';
    this.#showConsequence(image, lines, () => this.openNight());
  }

  /** 第 9/10/13 天的主决断。 */
  openMain() {
    const d = this.state.day;
    const config = d === 9
      ? {
          header: '北岭城防委员会 · 今日决断',
          prompt: '旧报已经传遍全城。今天怎么接？',
          options: DAY9_OPTIONS,
        }
      : d === 10
        ? {
            header: '医院 · 今日决断',
            prompt: '药、煤、车，只够做一件事。先救谁？',
            options: DAY10_OPTIONS,
          }
        : d === 13
          ? {
              header: '最后一夜 · 私人决断',
              prompt: '天亮之前，你还能做一件事。',
              options: DAY13_OPTIONS,
            }
          : {
              header: '北岭城防委员会 · 今日决断',
              prompt: '今天怎么走？',
              options: DAY9_OPTIONS,
            };
    this.phase = 'main';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: config.header,
      day: `第 ${d} 天 · 围城第 ${this.state.siegeDay} 天`,
      prompt: config.prompt,
      options: config.options,
      onPick: (opt) => this.chooseMain(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseMain(opt) {
    const d = this.state.day;
    if (d === 9) {
      const id = this.state.applyDay9Choice(opt.id);
      if (!id) return;
      this.sfx.stamp();
      this.phase = 'mainAfter';
      this.phaseT = 0;
      this.#showConsequence(
        `day9-${id}`,
        AFTER_DAY9[id] ?? AFTER_DAY9.deny,
        () => this.openSub(),
      );
      return;
    }
    if (d === 10) {
      const id = this.state.applyDay10Choice(opt.id);
      if (!id) return;
      this.sfx.stamp();
      this.phase = 'mainAfter';
      this.phaseT = 0;
      this.#showConsequence(
        id === 'garrison' ? 'day11-hold' : `day10-${id}`,
        AFTER_DAY10[id] ?? AFTER_DAY10.medicine,
        () => {
          if (id === 'evacuate') this.openEvac();
          else this.openNight();
        },
      );
      return;
    }
    if (d === 13) {
      const id = this.state.applyDay13Choice(opt.id);
      if (!id) return;
      this.sfx.stamp();
      this.phase = 'mainAfter';
      this.phaseT = 0;
      this.#showConsequence(
        'day13-lastnight',
        AFTER_DAY13[id] ?? AFTER_DAY13.nothing,
        () => {
          if (id === 'call') this.openCall();
          else this.openNight();
        },
      );
    }
  }

  /** 第 9 天后续：把泄密变成筹码，还是先稳住南门。 */
  openSub() {
    this.phase = 'sub';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '后续 · 两条线',
      day: `第 ${this.state.day} 天 · 07:20`,
      prompt: '旧报已经出城。下一步先走哪条线？',
      options: DAY9_SUB_OPTIONS,
      onPick: (opt) => this.chooseSub(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseSub(opt) {
    const id = this.state.applyDay9SubChoice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'subAfter';
    this.phaseT = 0;
    const key = `${this.state.choices.day9}_${id}`;
    this.subtitles.start(
      AFTER_DAY9_SUB[key] ?? AFTER_DAY9_SUB.public_talks,
      () => this.openNight(),
    );
  }

  /** 第 10 天 evacuate 分支：先运谁。 */
  openEvac() {
    this.phase = 'sub';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '撤空医院 · 车队顺序',
      day: `第 ${this.state.day} 天 · 08:10`,
      prompt: '车只够走三趟。第一趟运谁？',
      options: DAY10_EVAC_OPTIONS,
      onPick: (opt) => this.chooseEvac(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseEvac(opt) {
    const id = this.state.applyDay10EvacChoice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'subAfter';
    this.phaseT = 0;
    this.#showConsequence(
      'day10-evacuate',
      AFTER_DAY10_EVAC[id] ?? AFTER_DAY10_EVAC.wounded,
      () => this.openNight(),
    );
  }

  /** 第 13 天 call 分支：只打一个电话。 */
  openCall() {
    this.phase = 'call';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '最后一夜 · 总机',
      day: `第 ${this.state.day} 天 · 23:40`,
      prompt: '只接一条线。打给谁？',
      options: DAY13_CALL_OPTIONS,
      onPick: (opt) => this.chooseCall(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseCall(opt) {
    const id = this.state.applyDay13Call(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'callAfter';
    this.phaseT = 0;
    this.subtitles.start(
      AFTER_DAY13_CALL[id] ?? AFTER_DAY13_CALL.qin,
      () => this.openNight(),
    );
  }

  /** 第 14 天：最后一份头版。 */
  openFinalEdition() {
    this.phase = 'final';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '第 14 天 · 最后一份头版',
      day: '解冻前一日 · 05:40',
      prompt: '印机还能开一次。头版印什么？',
      options: DAY14_EDITIONS,
      onPick: (opt) => this.chooseFinal(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseFinal(opt) {
    const id = this.state.applyDay14Choice(opt.id);
    if (!id) return;
    this.state.settleEnding();
    this.sfx.stamp();
    this.phase = 'finalAfter';
    this.phaseT = 0;
    this.#showConsequence(
      'day14-dawn',
      AFTER_DAY14[id] ?? AFTER_DAY14.blank,
      () => this.openEnding(),
    );
  }

  openEnding() {
    const id = this.state.settleEnding();
    const data = ENDINGS[id] ?? ENDINGS.silence;
    this.phase = 'ending';
    this.phaseT = 0;
    this.sheet.visible = false;
    this.intel.visible = false;
    this.news.visible = false;
    this.consequence.close();
    this.sfx.bell();
    this.ending.open({
      ending: { ...data, id },
      state: this.state,
      onRestart: () => this.restart(),
    });
  }

  /** 夜间收束：按当天的特殊事件与路线加短句，再进日结。 */
  openNight() {
    const day = this.state.day;
    const data = INTEL_BY_DAY[day];
    const choice = this.state.choices[`micro${day}`];
    const night = data?.night;
    const lines = [
      ...(night?.common ?? []),
      ...(night?.variants?.[choice] ?? []),
      ...this.#act3NightLines(day),
    ].map((text) => ({ text }));
    if (day >= 9) lines.push({ who: '知情', text: this.state.knowledgeLine() });
    lines.push({ who: '账', text: ledgerNightLine(this.state) });
    const allocation = this.state.allocationForDay(day);
    if (allocation) lines.push({ who: '分配', text: `物资已签发：${allocationSummary(allocation)}。` });
    if (!lines.length) {
      this.endDay();
      return;
    }
    this.phase = 'night';
    this.phaseT = 0;
    this.subtitles.start(lines, () => this.endDay());
  }

  #act3NightLines(day) {
    const f = this.state.flags;
    const lines = [];
    if (day === 9) {
      if (f.plateKept) lines.push('档案室的铁柜里，印版还在。');
      else if (f.plateBroken) lines.push('炉子里的铁水冷了。印刷间没有开灯。');
      else if (f.plateWithSu) lines.push('苏敏窗上的灯，一直亮到后半夜。');
      if (f.publicKnows) lines.push('街上有人在念旧报上的日期。');
      else if (f.suSacrificed) lines.push('苏敏的名字被从报馆门口摘了下来。');
    } else if (day === 10) {
      if (f.ceasefire) lines.push('火线上没有炮声。担架队还在走。');
      else if (f.medicineTaken) lines.push('药箱空了。走廊里的呻吟轻了一半。');
      else if (f.hospitalEvacuated) lines.push('医院空了一半。楼里的灯一盏盏灭掉。');
      else if (f.garrisonAid) lines.push('南门的人把药箱放在脚边，没有拆。');
    } else if (day === 11) {
      lines.push(`路线：${DAY11_LABELS[this.state.path] ?? '未定'}。命令已经传下去。`);
      if (f.lastReserve) lines.push('粮库的锁换了。钥匙在你身上。');
      if (f.termsGuaranteed) lines.push('公开保证的抄件锁在保险箱里。');
    } else if (day === 12) {
      if (f.tunnelOpen) lines.push('北线隧道里，有人举着灯往前走。');
      if (f.tunnelBlocked) lines.push('城门下的引线埋在雪里，谁也看不见。');
      if (f.broadcastDay13) lines.push('电台的频率还开着。城里有人没有睡。');
      if (f.luInPower) lines.push('南面的主和派上台了。主战派没有开枪。');
      if (f.eastCall) lines.push('东缘的频率被你写在纸上，又擦掉了。');
    } else if (day === 13) {
      if (f.archiveWritten) lines.push('铁箱合上。钥匙放在灯下。');
      if (f.evidenceBurned) lines.push('炉子里最后一张纸烧完。屋子里全是灰。');
      if (f.lastCall) lines.push('电话线还热着。总机没有拔线。');
      if (f.lastBroadcast) lines.push('窗外有人在跟着电台念。');
      if (f.didNothing) lines.push('你坐了一夜。雪没有停。');
    }
    return lines.slice(0, 2);
  }

  endDay() {
    this.endedDay = this.state.day;
    this.endedFoodDays = this.state.foodDays;
    this.endedCoalDays = this.state.coalDays;
    this.endedAmmoDays = this.state.ammoDays;
    if (this.endedDay < 14) this.state.advanceDay();
    this.phase = 'dayEnd';
    this.phaseT = 0;
    this.sfx.bell();
  }

  /** 日结卡停留半秒后，点击/空格进入下一天。 */
  continueNext() {
    if (this.phase !== 'dayEnd' || this.continued || this.phaseT < 0.5) return;
    this.continued = true;
    queueMicrotask(() => this.onContinue());
  }

  restart() {
    window.location.reload();
  }

  escape() {
    if (this.ending.visible) return;
    if (this.timeline.visible) this.timeline.close?.();
    if (this.consequence.visible) this.consequence.close();
    if (this.subtitles.visible) this.subtitles.visible = false;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    if (this.ending.visible) return;
    if (this.news.visible) this.news.setHover?.(x, y);
    if (this.intel.visible) this.intel.setHover(x, y);
    if (this.sheet.visible) this.sheet.setHover(x, y);
    if (this.route.visible) this.route.move(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  click(x, y) {
    if (this.ending.visible) {
      this.ending.advance();
      return;
    }
    if (this.timeline.visible) {
      if (this.timeline.ready()) this.closeTimeline();
      return;
    }
    if (this.consequence.visible) {
      this.closeConsequence();
      return;
    }
    if (this.phase === 'archive') {
      if (this.archiveT >= 0.3) this.closeArchive();
      return;
    }
    if (this.intel.visible) {
      const what = this.intel.click(x, y);
      if (what !== 'none') this.sfx.paper();
      return;
    }
    if (this.news.visible) {
      const what = this.news.hitTest(x, y);
      if (what === 'timeline') this.openTimeline();
      else this.closeNews();
      return;
    }
    if (this.route.visible) {
      if (this.route.click(x, y)) this.sfx.stamp();
      return;
    }
    if (this.sheet.visible) {
      if (this.sheet.clickAt(x, y)) this.sfx.click(640);
      return;
    }
    if (this.subtitles.visible) {
      this.subtitles.advance();
      return;
    }
    if (this.phase === 'dayEnd') this.continueNext();
  }

  /** @param {number} i */
  pick(i) {
    if (this.ending.visible) {
      this.ending.advance();
      return;
    }
    if (this.route.visible) {
      if (this.route.ready()) {
        this.route.index = i;
        this.route.pick(i);
        this.sfx.stamp();
      }
      return;
    }
    if (this.sheet.visible) {
      this.sheet.index = i;
      this.sheet.confirm();
      this.sfx.click(640);
      return;
    }
    if (this.subtitles.visible) {
      this.subtitles.advance();
      return;
    }
  }

  /** @returns {boolean} */
  advance() {
    if (this.ending.visible) {
      this.ending.advance();
      return true;
    }
    if (this.timeline.visible) {
      if (this.timeline.ready()) this.closeTimeline();
      return true;
    }
    if (this.consequence.visible) {
      this.closeConsequence();
      return true;
    }
    if (this.phase === 'archive') {
      if (this.archiveT >= 0.3) this.closeArchive();
      return true;
    }
    if (this.intel.visible) {
      this.intel.advance();
      return true;
    }
    if (this.news.visible) {
      this.closeNews();
      return true;
    }
    if (this.route.visible) {
      this.route.pick(this.route.index);
      return true;
    }
    if (this.sheet.visible) {
      this.sheet.confirm();
      return true;
    }
    if (this.subtitles.visible) {
      this.subtitles.advance();
      return true;
    }
    if (this.phase === 'dayEnd') {
      this.continueNext();
      return true;
    }
    return false;
  }

  openTimeline() {
    this.timeline.open({ currentSiege: this.state.siegeDay });
    this.sfx.paper();
  }

  closeTimeline() {
    if (!this.timeline.visible) return;
    this.timeline.close?.();
    this.timeline.visible = false;
  }

  /**
   * @param {string} key
   * @param {{ who?: string, text: string }[]} lines
   * @param {() => void} done
   */
  #showConsequence(key, lines, done) {
    const all = lines.length ? lines : [{ text: '事情已经做下。' }];
    const [first, ...rest] = all;
    this.consequenceRest = rest;
    this.consequenceDone = done;
    this.consequence.open({
      key,
      speaker: first.who ?? '',
      caption: first.text,
      images: this.consequenceImages,
    });
  }

  closeConsequence() {
    if (!this.consequence.ready()) return;
    this.consequence.close();
    const rest = this.consequenceRest;
    const done = this.consequenceDone;
    this.consequenceRest = [];
    this.consequenceDone = null;
    if (rest.length) this.subtitles.start(rest, done ?? undefined);
    else if (done) done();
  }

  /**
   * 第 9 天的旧报档案：把前几天的公开口径并排摊开。
   * @param {CanvasRenderingContext2D} ctx
   */
  #renderArchive(ctx) {
    const p = Math.min(1, this.archiveT / 0.3);
    ctx.fillStyle = `rgba(2, 4, 7, ${0.62 * p})`;
    ctx.fillRect(0, 0, 480, 270);

    const rows = [
      ['第 1 天', this.state.choices.opening === 'hope' ? '城防稳固，援军在路上'
        : this.state.choices.opening === 'silent' ? '照常出报，只字不提'
          : '南门告急，市民勿慌', '开场头版'],
      ['第 4 天', this.state.choices.day4 === 'suppress' ? '抢粮已平息'
        : this.state.choices.day4 === 'publish-original' ? '传单上的字'
          : this.state.choices.day4 === 'publish-debunk' ? '传单系伪造'
            : '配给照旧', '抢粮与传单'],
      ['第 6 天', this.state.choices.day6 === 'han' ? '白旗已交首都'
        : this.state.choices.day6 === 'relief' ? '援军将至'
          : this.state.choices.day6 === 'both' ? '援军将至，南门未开'
            : '南门未开', '白旗与援军'],
      ['第 7 天', PAPER_BY_DAY7[this.state.choices.day7] ?? '城防如铁', '两版头版'],
      ['第 8 天', '正式条件未刊', '期限七十二小时'],
      ['第 9 天', PAPER_BY_DAY9[this.state.choices.day9] ?? '未定', '今天'],
    ];

    ctx.font = FONT_24;
    ctx.fillStyle = '#e8dfc8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('旧报档案', 34, 18);
    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(201, 160, 90, 0.9)';
    ctx.fillText('这三十天，城里被告知了什么', 150, 24);

    for (let i = 0; i < rows.length; i += 1) {
      const [day, label, note] = rows[i];
      const y = 46 + i * 31;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(34, y + 3, 412, 26);
      ctx.fillStyle = i === rows.length - 1 ? '#e7ddc1' : '#d8cfb4';
      ctx.fillRect(30, y, 412, 26);
      ctx.strokeStyle = 'rgba(90, 74, 50, 0.55)';
      ctx.strokeRect(30.5, y + 0.5, 411, 25);
      ctx.font = FONT_8;
      ctx.fillStyle = '#8f2f27';
      ctx.fillText(day, 38, y + 7);
      ctx.font = FONT_12;
      ctx.fillStyle = '#241d14';
      ctx.fillText(label, 92, y + 5);
      ctx.font = FONT_8;
      ctx.fillStyle = 'rgba(80, 66, 48, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText(note, 434, y + 8);
      ctx.textAlign = 'left';
    }

    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(232, 223, 200, 0.74)';
    ctx.fillText('报馆的档案柜没有锁。每一版都留着。', 34, 244);
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    ctx.fillStyle = `rgba(200, 210, 215, ${pulse})`;
    ctx.textAlign = 'right';
    ctx.fillText('点击继续 · 今天的决断', 442, 244);
    ctx.textAlign = 'left';
  }

  closeArchive() {
    if (this.phase !== 'archive') return;
    this.openSpecialIntro();
  }

  /** 日结卡：第三幕按天显示不同的落点。 */
  #renderAct3End(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.90)';
    ctx.fillRect(56, 52, 368, 180);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 60, 208, 1);

    const d = this.endedDay;
    ctx.font = FONT_8;
    ctx.fillStyle = '#c9a05a';
    ctx.textAlign = 'center';
    ctx.fillText(`第 ${d} 天 · 围城第 ${16 + d} 天 · 距解冻 ${15 - d} 天`, 240, 70);

    ctx.font = FONT_12;
    ctx.fillStyle = '#e8dfc8';
    if (d === 9) ctx.fillText('旧报已处置', 240, 92);
    else if (d === 10) ctx.fillText('医院已处置', 240, 92);
    else if (d === 11) ctx.fillText('路线已选定', 240, 92);
    else if (d === 12) ctx.fillText('最后动作已下', 240, 92);
    else ctx.fillText('最后一夜已过', 240, 92);

    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(232, 223, 200, 0.88)';
    const detail = d === 9
      ? `旧报：${this.state.choices.day9 === 'public' ? '公开' : this.state.choices.day9 === 'deny' ? '否认' : '牺牲苏敏'} · 后续：${this.state.choices.day9Sub === 'talks' ? '加速谈判' : '找秦戍'}`
      : d === 10
        ? `医院：${DAY10_LABELS[this.state.choices.day10] ?? '未定'}${this.state.choices.day10Evac ? ` · ${this.state.choices.day10Evac === 'wounded' ? '先运伤员' : this.state.choices.day10Evac === 'families' ? '先运家属' : '连器械搬空'}` : ''}`
        : d === 11
          ? `路线：${DAY11_LABELS[this.state.path] ?? '未定'} · 配套：${this.state.choices.day11Prep ?? '未定'}`
          : d === 12
            ? `路线：${DAY11_LABELS[this.state.path] ?? '未定'} · 动作：${this.state.choices.day12 ?? '未定'}`
            : `最后一夜：${this.state.choices.day13 ?? '未定'}${this.state.choices.day13Call ? ` · 电话：${this.state.choices.day13Call}` : ''}`;
    ctx.fillText(detail, 240, 114);

    ctx.fillStyle = 'rgba(232, 223, 200, 0.70)';
    ctx.fillText(
      `粮 ${this.endedFoodDays} 天 / 明晨 ${this.state.foodDays} · 煤 ${this.endedCoalDays} 天 / 明晨 ${this.state.coalDays} · 弹 ${this.endedAmmoDays} / ${this.state.ammoDays}`,
      240,
      134,
    );
    ctx.fillStyle = '#c9a05a';
    ctx.fillText(this.state.knowledgeLine(), 240, 150);
    ctx.fillStyle = 'rgba(232, 223, 200, 0.70)';
    ctx.fillText(`哗变风险 ${this.state.coupRisk()} · 路线 ${DAY11_LABELS[this.state.path] ?? '未定'}`, 240, 164);

    ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
    ctx.fillRect(136, 178, 208, 1);

    ctx.font = FONT_12;
    ctx.fillStyle = '#e8dfc8';
    ctx.fillText(d === 13 ? '第 13 天结束 · 明天解冻' : `第 ${d} 天结束`, 240, 188);
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    ctx.font = FONT_8;
    ctx.fillStyle = `rgba(200, 210, 215, ${pulse})`;
    ctx.fillText(d === 13 ? '点击进入最后一天 · 按 R 重玩' : '点击继续 · 按 R 重玩', 240, 210);
    ctx.textAlign = 'left';
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;

    drawOffice(ctx, this.t, {
      ringing: false,
      offHook: false,
      chosen: this.state.choices.opening,
      headline: '',
      crowd: this.state.choices.opening === 'hope' ? 1 : this.state.choices.opening === 'silent' ? 3 : 2,
      shake: 0,
      lampOn: true,
    });

    if (this.ending.visible) {
      this.ending.render(ctx);
      return;
    }

    if (this.timeline.visible) {
      this.timeline.render(ctx);
      return;
    }

    if (this.consequence.visible) {
      this.consequence.render(ctx);
      return;
    }

    if (this.phase === 'archive') {
      this.#renderArchive(ctx);
      return;
    }

    if (this.intel.visible) {
      this.intel.render(ctx);
      return;
    }

    if (this.route.visible) {
      this.route.render(ctx);
      return;
    }

    if (this.news.visible) {
      this.news.render(ctx);
      return;
    }

    if (this.sheet.visible) {
      this.sheet.render(ctx);
      return;
    }

    this.subtitles.render(ctx);

    if (this.phase === 'dayEnd') this.#renderAct3End(ctx);
  }

  snapshot() {
    return {
      phase: this.phase,
      phaseT: this.phaseT,
      day: this.state.day,
      siegeDay: this.state.siegeDay,
      daysToThaw: this.state.daysToThaw,
      endedDay: this.endedDay,
      continued: this.continued,
      stats: { ...this.state.stats },
      factions: { ...this.state.factions },
      foodDays: this.state.foodDays,
      coalDays: this.state.coalDays,
      ammoDays: this.state.ammoDays,
      path: this.state.path,
      choices: { ...this.state.choices },
      flags: { ...this.state.flags },
      knowledge: this.state.knowledge(),
      coupRisk: this.state.coupRisk(),
      route: this.route.snapshot(),
      ending: this.ending.snapshot(),
      news: this.news.snapshot(),
      intel: this.intel.visible ? this.intel.snapshot() : null,
      sheet: this.sheet.snapshot(),
      consequence: this.consequence.snapshot(),
      subtitle: this.subtitles.visible
        ? {
            index: this.subtitles.index,
            text: this.subtitles.lines[this.subtitles.index]?.text ?? '',
          }
        : null,
    };
  }

  debug() {
    return {
      phase: () => this.phase,
      advance: () => this.advance(),
      pick: (i) => this.pick(Number(i)),
      answer: () => this.advance(),
      restart: () => this.restart(),
      snapshot: () => this.snapshot(),
      /** 测试用：跳过晨报/情报/特殊事件，直接进当天主决断。 */
      skipMorning: () => {
        if (!['intel', 'archive', 'specialIntro', 'special', 'specialAfter', 'routeIntro'].includes(this.phase)) return false;
        this.intel.visible = false;
        this.intel.onDone = null;
        this.news.visible = false;
        this.sheet.visible = false;
        this.sheet.onPick = null;
        this.subtitles.visible = false;
        this.subtitles.onDone = null;
        this.afterSpecial();
        return true;
      },
      /** 测试用：跳过夜间，直接日结。 */
      skipEvening: () => {
        if (this.phase !== 'night') return false;
        this.subtitles.visible = false;
        this.subtitles.onDone = null;
        this.endDay();
        return true;
      },
    };
  }
}
