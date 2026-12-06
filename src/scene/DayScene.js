// @ts-check

import { Scene } from './Scene.js';
import { drawOffice } from '../art/OfficeArt.js';
import { Subtitles } from '../ui/Subtitles.js';
import { DecisionSheet } from '../ui/DecisionSheet.js';
import { RationBoard } from '../ui/RationBoard.js';
import { RationLedger } from '../ui/RationLedger.js';
import { NewsCard } from '../ui/NewsCard.js';
import { SiegeTimeline } from '../ui/SiegeTimeline.js';
import { ConsequenceShot } from '../ui/ConsequenceShot.js';
import { LeafletCard } from '../ui/LeafletCard.js';
import { PhoneBook } from '../ui/PhoneBook.js';
import { HeadlineChoice } from '../ui/HeadlineChoice.js';
import { PressRoom } from '../ui/PressRoom.js';
import { IntelFolder } from '../ui/IntelFolder.js';
import { RadioSet } from '../ui/RadioSet.js';
import { SafeBox } from '../ui/SafeBox.js';
import { ClueBoard } from '../ui/ClueBoard.js';
import { KeyEventScene } from '../ui/KeyEventScene.js';
import { NEWS_BY_DAY } from '../data/news.js';
import { INTEL_BY_DAY } from '../data/intel.js';
import {
  DAY6_OPTIONS, AFTER_DAY6, MESSENGER_OPTIONS, AFTER_MESSENGER,
  DAY7_HEADLINES, DAY7_PHONE, AFTER_DAY7,
  DAY8_OPTIONS, AFTER_DAY8, TELL_OPTIONS, AFTER_TELL,
  NIGHT_DAY6, NIGHT_DAY7, NIGHT_DAY8, DEADLINE_LINES,
} from '../data/act2.js';
import {
  DAY6_SPY_MEETING, DAY6_HAN_PRESSURE, DAY6_GATE_SUPPLY, DAY6_BOTH_SUPPLY,
  DAY7_SU_ECHO, DAY8_COURT, NEXT_DAY_TEASERS,
} from '../data/keyEvents.js';
import { saveAct1Checkpoint } from '../game/SaveStore.js';
import { ledgerNightLine } from '../game/PublicLedger.js';
import { allocationSummary } from '../game/Supplies.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const CALL_LINES = [
  { who: '电话', text: '配给办公室把实数放你桌上了。' },
  { who: '电话', text: '粮只够九天。南门难民还在往里挤。' },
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
  { id: 'split', label: '拆半，三家各分一点', sub: '谁都暖不了。至少没人立刻翻脸。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
const AFTER_RATION = {
  truth: [
    { who: '窗外', text: '配给队从街口排到桥下。没有人回头。' },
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
    { who: '窗外', text: '病房里终于有了热气。秦戍没有再打电话来。' },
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
  split: [
    { who: '窗外', text: '医院的炉子半温。南门的煤堆矮了一截。调车场的灯也亮着。' },
    { text: '没有人来道谢。也没有人翻脸。' },
  ],
};

const RATION_LABELS = { truth: '公布实数', adjust: '临时调整', old: '维持旧数字' };
const COAL_LABELS = { hospital: '先保医院', garrison: '先保守军', workers: '先保工人', split: '拆半分' };

/** 第 4 天：抢粮 + 敌传单第一次写“自治”。 */
const DAY4_CALL_LINES = [
  { who: '电话', text: '配给站被抢了。人还没散。' },
  { who: '电话', text: '南境的传单落在街上。上面写着“自治”。' },
  { who: '电话', text: '苏敏问头版印不印。周铁说，工人两天没吃饱。' },
  { who: '你', text: '传单先放我桌上。' },
];

const DAY4_OPTIONS = [
  { id: 'suppress', label: '镇压，抓带头的', sub: '秩序会回来。信任不会。' },
  { id: 'requisition', label: '征用商会粮仓', sub: '工人有粮。商会会记住。' },
  { id: 'publish', label: '登报回应传单', sub: '把“自治”放上头版。' },
];

/** 第 4 天的头版：三张校样，接第 1 天的校样夹。 */
const DAY4_HEADLINES = [
  { id: 'debunk', headline: '传单是伪造的', sub: '今天稳住' },
  { id: 'original', headline: '南境的条件', sub: '登原文，加驳斥' },
  { id: 'investigate', headline: '本报暂不刊登', sub: '先查来源' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
const AFTER_DAY4 = {
  suppress: [
    { who: '窗外', text: '街口安静了。抓走的人里，有两个是配给站的。' },
    { text: '雪把脚印盖住了。' },
  ],
  requisition: [
    { who: '窗外', text: '商会的粮仓开了。周铁说，工人能撑到月底。' },
    { text: '商会的人站在雪里，没说话。' },
  ],
  'publish-debunk': [
    { who: '窗外', text: '报上说传单是伪造的。街上的传单却多了。' },
    { text: '苏敏没有再打电话来。' },
  ],
  'publish-original': [
    { who: '窗外', text: '“自治”两个字第一次上了头版。韩廷的电话来得比雪快。' },
    { text: '首都的电报只有一行：谁批准的。' },
  ],
  'publish-investigate': [
    { who: '窗外', text: '查来源的人还没回来。传单在雪里化成了纸浆。' },
    { text: '街上暂时没有新的传单。' },
  ],
};

const DAY4_LABELS = {
  suppress: '镇压',
  requisition: '征粮',
  'publish-debunk': '辟谣',
  'publish-original': '登原文',
  'publish-investigate': '查来源',
};

/** 第 5 天：煤只够三天，三边都要；印刷间还有一次社论。 */
const DAY5_CALL_LINES = [
  { who: '电话', text: '医院说，煤只够三天。走廊里已经住不下了。' },
  { who: '电话', text: '周铁说，调车场停工待煤。工人问，粮和煤是不是都先给南门。' },
  { who: '电话', text: '秦戍要煤修隧道。他说，援军到了北线，隧道不通就白等。' },
  { who: '电话', text: '苏敏拿到了传单来源。韩廷要审查，秦戍要多写援军。' },
  { who: '你', text: '让他们都等今天这一车。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
const AFTER_COAL5 = {
  hospital: [
    { who: '窗外', text: '病房里终于有了热气。调车场的灯，灭了一夜。' },
    { text: '医院的人说，炉子能撑到天亮。' },
  ],
  garrison: [
    { who: '窗外', text: '南门的煤堆高了。医院走廊的灯暗了一排。' },
    { text: '秦戍说，隧道能往前挖了。' },
  ],
  workers: [
    { who: '窗外', text: '调车场的灯亮了。铁轨和隧道都有人了。' },
    { text: '医院在等下一车煤。' },
  ],
  split: [
    { who: '窗外', text: '医院、南门、调车场，各分到一点。' },
    { text: '谁的炉子都不够烧到天亮。' },
  ],
};

const PRESS_OPTIONS = [
  { id: 'official', label: '只登援军，别碰传单', sub: '秩序稳。真相少一截。' },
  { id: 'editorial', label: '写一篇同仇敌忾', sub: '城里会紧。报馆会记住。' },
  { id: 'leak', label: '把传单来源放出去', sub: '真相会涨。首都会看见。' },
  { id: 'seize', label: '查封印刷间', sub: '秩序会回来。报馆会记住。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
const AFTER_PRESS = {
  official: [
    { who: '印刷间', text: '头版只有援军。苏敏把传单来源锁进抽屉。' },
    { text: '印机声一直响到半夜。' },
  ],
  editorial: [
    { who: '印刷间', text: '印机响到半夜。第二天，街上有人跟着社论喊口号。' },
    { text: '苏敏说，纸够用。' },
  ],
  leak: [
    { who: '印刷间', text: '传单来源上了报。韩廷的电话比印机还响。' },
    { text: '苏敏没有回家。' },
  ],
  seize: [
    { who: '印刷间', text: '印刷间贴了封条。苏敏站在门外，没进来。' },
    { text: '城里的报，明天只有一种声音。' },
  ],
};

const PRESS_LABELS = {
  official: '官方稿',
  editorial: '社论',
  leak: '放来源',
  seize: '查封',
};

const HOSPITAL_LINES = [
  { who: '医院', text: '走廊里的伤员一直排到门口。' },
  { text: '医生把最后一块煤添进炉子。' },
  { text: '烟囱只冒了一会儿烟。' },
];

const WHITE_FLAG_LINES = [
  { who: '窗外', text: '傍晚，南门城头有人举起一块白布。' },
  { text: '消息还没送到你桌上。' },
];

/** 第 5 天晨报的昨日头版，跟第 4 天登报选择走。 */
const DAY4_FRONT_PAGE = {
  'publish-debunk': '传单是伪造的',
  'publish-original': '南境的条件',
  'publish-investigate': '本报暂不刊登',
};

/** 第 6–8 天的公开口径短标签。 */
const OPENING_PAPERS = {
  hope: '城防稳固，援军在路上',
  partial: '南门告急，市民勿慌',
  silent: '照常出报，只字不提',
};
const DAY4_PAPERS = {
  suppress: '镇压抢粮',
  requisition: '征用商会粮仓',
  'publish-debunk': '传单是伪造的',
  'publish-original': '南境的条件',
  'publish-investigate': '本报暂不刊登',
};
const DAY6_PAPERS = {
  relief: '援军已动',
  negotiate: '南门停炮',
  han: '白旗上报',
  both: '两边都做',
};
const DAY7_PAPERS = {
  truth: '南门血战',
  iron: '城防如铁',
  fold: '血战之后，城防仍在',
};
const DAY6_LABELS = { relief: '援军', negotiate: '谈判', han: '交给韩廷', both: '两边' };
const MESSENGER_LABELS = { release: '放回', detain: '关押', kill: '处决' };
const DAY8_LABELS = { negotiate: '正式谈', refuse: '公开拒绝', pressure: '逼首都' };
const TELL_LABELS = { qin: '秦戍', han: '韩廷', su: '苏敏', all: '都告诉', none: '谁也不告诉' };
const COURT_LABELS = { supplied: '给粮煤', delayed: '拖', refused: '拒' };

/**
 * 第 2 天（原 D-29）：第一个完整日循环。
 * 晨电 → 配给令 → 煤调拨 → 窗外后果 → 日结（tick 进第 3 天）。
 * 当前切片只做这一天；第 3 天沙盘/预备队下一步接。
 */
export class DayScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   state: import('../game/GameState.js').GameState,
   *   consequenceImages?: Record<string, HTMLImageElement>,
   *   supplyEnabled?: boolean,
   *   skipDayCard?: boolean,
   *   skipBriefing?: boolean,
   *   onContinue?: () => void,
   * }} opts
   */
  constructor({
    keyboard, pointer, audio, sfx, state,
    consequenceImages = {}, supplyEnabled = false,
    skipDayCard = false, skipBriefing = false, onContinue = () => {},
  }) {
    super('DayScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.state = state;
    this.supplyEnabled = supplyEnabled;
    this.skipDayCard = skipDayCard;
    this.skipBriefing = skipBriefing;
    this.onContinue = onContinue;
    this.continued = false;
    this.consequenceImages = consequenceImages;

    this.subtitles = new Subtitles({
      onBlip: (who) => {
        const freq = who === '电话' ? 470 : who === '你' ? 620 : who === '窗外' ? 720 : 560;
        this.audio.blip(freq, 0.018);
      },
    });
    this.board = new RationBoard();
    this.ledger = new RationLedger();
    this.sheet = new DecisionSheet();
    this.leaflet = new LeafletCard();
    this.phonebook = new PhoneBook();
    this.headline = new HeadlineChoice();
    this.press = new PressRoom();
    this.whiteFlag = false;
    this.news = new NewsCard();
    this.intel = new IntelFolder();
    this.timeline = new SiegeTimeline();
    this.consequence = new ConsequenceShot();
    this.radio = new RadioSet();
    this.safe = new SafeBox();
    this.clue = new ClueBoard();
    this.key = new KeyEventScene();
    /** 第二次线索板：告诉谁之后，红线要跟着变。 */
    this.clueAfterTell = false;

    /** @type {{ who?: string, text: string }[]} */
    this.consequenceRest = [];
    /** @type {(() => void) | null} */
    this.consequenceDone = null;

    /** @type {'dayCard'|'news'|'intel'|'specialIntro'|'special'|'specialAfter'|'ringing'|'call'|'ledger'|'ration'|'rationAfter'|'coal'|'coalAfter'|'night'|'leaflet'|'phonebook'|'day4'|'day4Sub'|'day4After'|'press'|'pressAfter'|'hospitalAfter'|'whiteFlag'|'radio'|'whiteFlagShot'|'day6Main'|'day6After'|'messenger'|'messengerAfter'|'day7Phone'|'day7Proofs'|'day7After'|'day7OldPapers'|'safe'|'clue'|'day8Main'|'day8After'|'tell'|'tellAfter'|'deadline'|'key'|'dayEnd'} */
    this.phase = 'dayCard';
    this.t = 0;
    this.phaseT = 0;
    /** 日结卡上“刚结束的是第几天”；tick 后 state.day 已是下一天。 */
    this.endedDay = state.day;
    this.endedFoodDays = state.foodDays;
    this.endedCoalDays = state.coalDays;
    this.endedAmmoDays = state.ammoDays;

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
    this.continued = false;
    this.ambientWanted = true;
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
      this.keyboard.onPress('ArrowLeft', () => this.stepTimeline(-1)),
      this.keyboard.onPress('ArrowRight', () => this.stepTimeline(1)),
      this.pointer.onClick((p) => this.click(p.x, p.y)),
      this.pointer.onMove((p) => this.move(p.x, p.y)),
      this.pointer.onUp((p) => this.up(p.x, p.y)),
    );

    // 案头已经读过晨报和情报夹时，直接从电话开始；
    // 否则从军情图进入时跳过日卡，但仍按旧顺序看晨报。
    if (this.skipBriefing) {
      this.beginRinging();
    } else if (this.skipDayCard) {
      this.openNews();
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
    this.board.update(dt);
    this.sheet.update(dt);
    this.leaflet.update(dt);
    this.phonebook.update(dt);
    this.headline.update(dt);
    this.press.update(dt);
    this.ledger.update(dt);
    this.news.update(dt);
    this.intel.update(dt);
    this.timeline.update(dt);
    this.consequence.update(dt);
    this.radio.update(dt);
    this.safe.update(dt);
    this.clue.update(dt);
    this.key.update(dt);

    if (this.ambientWanted && this.audio.ctx?.state === 'running') {
      this.sfx.startAmbient();
      this.ambientWanted = false;
    }

    if (this.phase === 'dayCard' && this.phaseT > 1.6) {
      this.openNews();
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
        this.phase === 'ledger' ||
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

  /** 当天晨报上印着的昨日头版。 */
  #frontPage() {
    const c = this.state.choices;
    if (this.state.day === 5) return DAY4_FRONT_PAGE[c.day4];
    if (this.state.day === 6) {
      return Object.prototype.hasOwnProperty.call(DAY4_FRONT_PAGE, c.day4)
        ? DAY4_FRONT_PAGE[c.day4]
        : OPENING_PAPERS[c.opening] ?? OPENING_PAPERS.partial;
    }
    if (this.state.day === 7) return '南门白旗，未证实';
    if (this.state.day === 8) return DAY7_PAPERS[c.day7] ?? '城防如铁';
    return undefined;
  }

  /** 晨报上这块“头版”到底是哪一天的。 */
  #frontPageLabel() {
    if (this.state.day === 5) return '头版 · 第 4 天';
    if (this.state.day === 6) {
      return Object.prototype.hasOwnProperty.call(DAY4_FRONT_PAGE, this.state.choices.day4)
        ? '头版 · 第 4 天'
        : '头版 · 开场';
    }
    if (this.state.day === 7) return '昨日传闻 · 未刊';
    if (this.state.day === 8) return '头版 · 第 7 天';
    return undefined;
  }

  /** 早晨先看报；没有当日报纸就直接进电话。 */
  openNews() {
    const data = NEWS_BY_DAY[this.state.day];
    if (!data) {
      this.beginRinging();
      return;
    }
    this.phase = 'news';
    this.phaseT = 0;
    this.sfx.paper();
    this.news.open({
      day: this.state.day,
      edition: 1,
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
    if (INTEL_BY_DAY[this.state.day]) {
      this.openIntel();
      return;
    }
    this.beginRinging();
  }

  /** 晨报之后、电话之前：翻开当天情报夹。 */
  openIntel() {
    const data = INTEL_BY_DAY[this.state.day];
    if (!data) {
      this.beginRinging();
      return;
    }
    const echo = data.echoes?.[0];
    let echoKey = null;
    if (echo?.from === 'opening') echoKey = this.state.choices.opening;
    else if (echo?.from === 'defense') echoKey = this.state.choices.defense;
    else if (echo?.from === 'day4') echoKey = this.state.choices.day4;
    else if (echo?.from === 'ration') echoKey = this.state.choices.ration;
    else if (echo?.from === 'coal') echoKey = this.state.choices.coal;
    else if (echo?.from === 'coal5') echoKey = this.state.choices.coal5;
    else if (echo?.from === 'press') echoKey = this.state.choices.press;
    else if (echo?.from === 'day6') echoKey = this.state.choices.day6;
    else if (echo?.from === 'messenger6') echoKey = this.state.choices.messenger6;
    else if (echo?.from === 'day7') echoKey = this.state.choices.day7;
    const echoLines = echo
      ? echo.lines[echoKey] ?? Object.values(echo.lines)[0] ?? []
      : [];
    this.phase = 'intel';
    this.phaseT = 0;
    this.sfx.paper();
    this.intel.open({
      day: this.state.day,
      data,
      images: this.consequenceImages,
      echoLines,
      ...(this.state.day >= 6
        ? { secrecyText: this.state.knowledgeLine(), secrecyLabel: '知情' }
        : {}),
      onDone: () => this.afterIntel(),
    });
  }

  /** 第二幕：情报夹之后先接当天的主道具；第一幕仍是特殊事件。 */
  afterIntel() {
    if (this.state.day === 6) {
      this.openRadio();
      return;
    }
    if (this.state.day === 8) {
      this.openSafe();
      return;
    }
    if (
      this.state.day === 7 &&
      (this.state.flags.spyPaper || this.state.flags.spyMemory) &&
      !this.state.flags.spyEchoSeen
    ) {
      this.openDay7Echo();
      return;
    }
    this.openSpecialIntro();
  }

  /** 合上情报夹后，后门有人敲门：先用字幕把人和事说清。 */
  openSpecialIntro() {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    if (!special?.intro?.length) {
      this.beginRinging();
      return;
    }
    this.phase = 'specialIntro';
    this.phaseT = 0;
    this.offHook = false;
    this.subtitles.start(
      special.intro.map((text) => ({ who: special.who ?? '值班室', text })),
      () => this.openSpecial(),
    );
  }

  /** 特殊事件处置单：2–3 个选项，效果写进 choices.microN。 */
  openSpecial() {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    if (!special) {
      this.beginRinging();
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
    const id = this.state.applyMicroChoice(this.state.day, opt.id);
    if (!id) return;
    const lines = INTEL_BY_DAY[this.state.day]?.special?.results?.[id]?.lines ?? [];
    this.sfx.stamp();
    this.phase = 'specialAfter';
    this.phaseT = 0;
    const special = INTEL_BY_DAY[this.state.day]?.special;
    this.subtitles.start(
      lines.map((text) => ({ who: special?.who ?? '值班室', text })),
      () => this.afterSpecial(),
    );
  }

  /** 特殊事件之后：第 6/7/8 天进入主选择，第一幕回到电话。 */
  afterSpecial() {
    if (this.state.day === 6) {
      this.openWhiteFlagShot();
      return;
    }
    if (this.state.day === 7) {
      this.openDay7Phone();
      return;
    }
    if (this.state.day === 8) {
      this.openCourtPressure();
      return;
    }
    this.beginRinging();
  }

  /** 第 6 天：电台。调到最东边，能听见援军先遣队。 */
  openRadio() {
    this.phase = 'radio';
    this.phaseT = 0;
    this.sfx.paper();
    this.radio.open({ onEast: () => this.state.seedEast(2) });
  }

  closeRadio() {
    this.radio.close();
    this.openSpecialIntro();
  }

  /** 白旗不是传闻：先让玩家看见它，再问怎么处置。 */
  openWhiteFlagShot() {
    this.phase = 'whiteFlagShot';
    this.phaseT = 0;
    this.#showConsequence(
      'white-flag',
      [{ who: '南门', text: '天亮前，一个人举着白布站在门洞外。没有武器，只有一封信。' }],
      () => this.openDay6Main(),
    );
  }

  openDay6Main() {
    this.phase = 'day6Main';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '北岭城防委员会 · 今日决断',
      day: `第 ${this.state.day} 天 · 06:10`,
      prompt: '白旗是真的。援军也在路上。今天先走哪一步？',
      options: DAY6_OPTIONS,
      onPick: (opt) => this.chooseDay6(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseDay6(opt) {
    const id = this.state.applyDay6Choice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.openDay6Key(id);
  }

  /**
   * 第 6 天四条线各自有一场关键事件，选完主选择后先演，再放后果图。
   * 谈判：四拍密室；交给韩廷：两拍冷逼；援军：两拍煤单；两边：两拍优先级。
   * @param {string} id
   */
  openDay6Key(id) {
    const data = id === 'negotiate'
      ? DAY6_SPY_MEETING
      : id === 'han'
        ? DAY6_HAN_PRESSURE
        : id === 'relief'
          ? DAY6_GATE_SUPPLY
          : DAY6_BOTH_SUPPLY;
    this.phase = 'key';
    this.phaseT = 0;
    this.sfx.paper();
    this.key.open({
      data,
      images: this.consequenceImages,
      onChoose: (beat, option) => {
        this.state.applyKeyChoice(data.id, beat.id, option.id);
      },
      onDone: () => this.showDay6After(id),
    });
  }

  /** @param {string} id */
  showDay6After(id) {
    this.phase = 'day6After';
    this.phaseT = 0;
    this.#showConsequence(`day6-${id}`, this.#day6KeyLines(id), () => this.openMessenger());
  }

  /**
   * 主后果之后，补一句这场关键事件真正改变了什么。
   * @param {string} id
   * @returns {{ who?: string, text: string }[]}
   */
  #day6KeyLines(id) {
    const base = AFTER_DAY6[id] ?? AFTER_DAY6.relief;
    const f = this.state.flags;
    const extra = [];
    if (id === 'negotiate') {
      if (f.hanKnows) extra.push('韩廷知道了。首都的回电比南境的条件先到。');
      else if (f.qinKnows) extra.push('秦戍知道了。他没问条件，只问南门还能不能守。');
      else if (f.spyPaper) extra.push('带蜡封的副本锁进抽屉。只有你和机要秘书见过。');
      else if (f.spyMemory) extra.push('条件凭记忆写下来。纸上没有抬头。');
      else if (f.spyVerbal) extra.push('你没留纸。只留下一句“三天，从今晚算”。');
      if (f.spyWeiSuspicious) extra.push('魏克的人在查电报房。');
    } else if (id === 'han') {
      if (f.hanHasCopy) extra.push('韩廷带走了白旗抄件。南境会知道你交了什么。');
      else if (f.hanWithheld) extra.push('韩廷空手走了。门口的车停了很久才发动。');
      else if (f.hanChallenged) extra.push('韩廷没有回答援军在哪。他把钟看了一眼。');
      if (f.courtPledge) extra.push('“北岭不降”四个字，已经发往首都。');
      if (f.spyRefused) extra.push('密电烧了。南边 03 没有再呼号。');
      else if (f.spyFiled) extra.push('密电进了档案柜。首都迟早会翻到这一页。');
      else if (f.spyRefusedCold) extra.push('回话只有四个字：北岭不谈。南面的炮恢复了。');
    } else if (id === 'relief') {
      if (f.southCoal) extra.push('最后一批煤进了南门。隧道停了一夜。');
      else if (f.tunnelCoal) extra.push('煤进了隧道。南门换岗的人，手冻得拉不开枪栓。');
      else if (f.splitCoal) extra.push('煤拆成两半。南门和隧道都只亮半夜。');
      if (f.gateBackchannel) extra.push('一句“可以谈”递了出去。南面的炮停了一晚。');
    } else {
      if (f.bothSouth) extra.push('煤先给了南门。密电在抽屉里压了一天。');
      else if (f.bothTunnel) extra.push('煤先给了隧道。南边把沉默当成回话。');
      else if (f.bothSplit) extra.push('煤拆半，回话只给一句。两边都没有被喂饱。');
      if (f.bothWeiNamed) extra.push('回话里提了魏克。南境安静了半天。');
      else if (f.bothWeiHidden) extra.push('回话里没有魏克。南境开始试探你的底线。');
    }
    return [...base, ...extra.slice(0, 3).map((text) => ({ text }))];
  }

  openMessenger() {
    this.phase = 'messenger';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '南门信使 · 处置',
      day: `第 ${this.state.day} 天 · 07:20`,
      prompt: '门洞里那个人，还在等。',
      options: MESSENGER_OPTIONS,
      onPick: (opt) => this.chooseMessenger(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseMessenger(opt) {
    const id = this.state.applyMessengerChoice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'messengerAfter';
    this.phaseT = 0;
    this.#showConsequence('white-flag', this.#messengerLines(id), () => this.openNight());
  }

  /**
   * 信使的处置也会被前一场关键事件改写：门洞外有没有第二双眼睛，
   * 取决于密室、煤单和两边的选择。
   * @param {string} id
   * @returns {{ who?: string, text: string }[]}
   */
  #messengerLines(id) {
    const lines = [...(AFTER_MESSENGER[id] ?? AFTER_MESSENGER.detain)];
    const f = this.state.flags;
    if (f.spyWeiSuspicious) {
      lines.push({ text: '南门军士说，昨夜有人在电报房后面站了很久。' });
    } else if (f.gateBackchannel || f.bothSouth || f.bothSplit) {
      lines.push({ text: '南境没有立刻回话。白旗还挂在门洞。' });
    } else if (f.hanHasCopy) {
      lines.push({ text: '韩廷的抄件已经发走。南门的人不知道信使还能活多久。' });
    }
    return lines;
  }

  /**
   * 第 7 天：如果昨天拿回了条件，苏敏会先看到副本。
   * 这一拍只决定副本去哪，不改第 7 天的头版路线。
   */
  openDay7Echo() {
    this.phase = 'key';
    this.phaseT = 0;
    this.sfx.paper();
    this.key.open({
      data: DAY7_SU_ECHO,
      images: this.consequenceImages,
      onChoose: (beat, option) => {
        this.state.applyKeyChoice(DAY7_SU_ECHO.id, beat.id, option.id);
      },
      onDone: () => {
        this.state.flags.spyEchoSeen = true;
        this.openSpecialIntro();
      },
    });
  }

  /** 第 7 天：秦戍与韩廷的电话，然后推版。 */
  openDay7Phone() {
    this.phase = 'day7Phone';
    this.phaseT = 0;
    this.subtitles.start(this.#day7PhoneLines(), () => this.openDay7Proofs());
  }

  /**
   * 昨天的关键事件会改电话里的顺序和用词，但不会改头版三选一。
   * @returns {{ who?: string, text: string }[]}
   */
  #day7PhoneLines() {
    const lines = [...DAY7_PHONE];
    const f = this.state.flags;
    const extra = [];
    if (f.courtPledge) {
      extra.push({ who: '电话', text: '韩廷：你说过北岭不降。今天的头版，别让我难做。' });
    }
    if (f.spyWeiSuspicious) {
      extra.push({ who: '电话', text: '秦戍：魏克的人在查门洞。你让不让他查？' });
    }
    if (f.spyPaper || f.suHasCopy || f.spyMemory) {
      extra.push({ who: '电话', text: '苏敏：你手里那份条件，最好别让第二个人看见。' });
    }
    if (f.hanHasCopy) {
      extra.push({ who: '电话', text: '韩廷：白旗抄件在我手里。首都记得你交过什么。' });
    }
    if (f.gateBackchannel || f.bothSouth || f.bothSplit) {
      extra.push({ who: '电话', text: '秦戍：南边昨晚没开炮。守军都在问，是不是有回话。' });
    }
    return [...lines.slice(0, 2), ...extra.slice(0, 2), ...lines.slice(2)];
  }

  openDay7Proofs() {
    this.phase = 'day7Proofs';
    this.phaseT = 0;
    this.sfx.paper();
    this.headline.open('今天头版推哪一版？', DAY7_HEADLINES, (opt) => this.chooseDay7(opt));
  }

  /** @param {{ id: string }} opt */
  chooseDay7(opt) {
    const id = this.state.applyDay7Choice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'day7After';
    this.phaseT = 0;
    this.#showConsequence(`day7-${id}`, this.#day7AfterLines(id), () => this.openOldPapers());
  }

  /**
   * 头版印出来之后，补一句昨天/今天的关键事件在报馆里的回声。
   * @param {string} id
   * @returns {{ who?: string, text: string }[]}
   */
  #day7AfterLines(id) {
    const base = [...(AFTER_DAY7[id] ?? AFTER_DAY7.fold)];
    const f = this.state.flags;
    if (f.suHasCopy) base.push({ text: '苏敏把条件副本压在头版下面。她没有问你要不要印。' });
    else if (f.suBurnedCopy) base.push({ text: '废纸篓里有一小团纸灰。条件副本已经不在了。' });
    else if (f.hanHasCopy) base.push({ text: '韩廷的抄件和今天的报纸并排放在首都的桌上。' });
    if (f.courtPledge && id === 'truth') base.push({ text: '“北岭不降”和“南门血战”同一天见报。韩廷没有再来电话。' });
    return base;
  }

  /** 三天前的头版，和今天的头版放在一起。 */
  openOldPapers() {
    this.phase = 'day7OldPapers';
    this.phaseT = 0;
    this.sfx.paper();
  }

  closeOldPapers() {
    if (this.phase !== 'day7OldPapers' || this.phaseT < 0.25) return;
    this.openNight();
  }

  /** 第 8 天：保险箱。转三下，看到正式条件。 */
  openSafe() {
    this.phase = 'safe';
    this.phaseT = 0;
    this.sfx.paper();
    this.safe.open();
  }

  closeSafe() {
    if (!this.safe.opened) return false;
    this.safe.close();
    this.openSpecialIntro();
    return true;
  }

  /**
   * 第 8 天：正式条件到桌上之前，首都先来要一句话和两车粮。
   * 这一场不改路线，只改粮煤、首都/守军关系和后面的措辞。
   */
  openCourtPressure() {
    this.phase = 'key';
    this.phaseT = 0;
    this.sfx.paper();
    this.key.open({
      data: DAY8_COURT,
      images: this.consequenceImages,
      onChoose: (beat, option) => {
        this.state.applyKeyChoice(DAY8_COURT.id, beat.id, option.id);
      },
      onDone: () => this.openClue(),
    });
  }

  openClue() {
    this.phase = 'clue';
    this.phaseT = 0;
    this.clueAfterTell = false;
    this.sfx.paper();
    const k = this.state.knowledge();
    this.clue.open({
      knowledge: k,
      publicLevel: k.publicLevel,
      context: this.#courtContext(),
    });
  }

  /** 告诉谁之后再看一眼线索板：新红线就是刚才的选择。 */
  openClueAfterTell() {
    this.phase = 'clue';
    this.phaseT = 0;
    this.clueAfterTell = true;
    this.sfx.paper();
    const k = this.state.knowledge();
    this.clue.open({
      knowledge: k,
      publicLevel: k.publicLevel,
      context: this.#courtContext(),
    });
  }

  /** 首都索粮的结果，写在线索板底部；不属于 knowledge。 */
  #courtContext() {
    const f = this.state.flags;
    if (f.courtSupplied) return '首都：粮煤已交。守军知道车出了城。';
    if (f.courtDelayed) return '首都：在等回电。期限照走。';
    if (f.courtRefused) return '首都：粮煤已拒。援军协调停摆。';
    return '首都：专线刚挂断。';
  }

  #courtLabel() {
    const f = this.state.flags;
    if (f.courtSupplied) return COURT_LABELS.supplied;
    if (f.courtDelayed) return COURT_LABELS.delayed;
    if (f.courtRefused) return COURT_LABELS.refused;
    return '未回';
  }

  /** 第 8 天结尾给第 9 天留的钩子，只显示。 */
  #nextDayTeaser() {
    const f = this.state.flags;
    if (f.courtSupplied) return NEXT_DAY_TEASERS.courtSupplied;
    if (f.courtDelayed) return NEXT_DAY_TEASERS.courtDelayed;
    if (f.courtRefused) return NEXT_DAY_TEASERS.courtRefused;
    if (f.spyPaper) return NEXT_DAY_TEASERS.spyPaper;
    if (f.spyWeiSuspicious) return NEXT_DAY_TEASERS.spyWeiSuspicious;
    return NEXT_DAY_TEASERS.default;
  }

  /** 第 8 天三选一的提示语，跟首都索粮的结果走。 */
  #day8Prompt() {
    const f = this.state.flags;
    if (f.courtSupplied) return '粮车已经出城。条件还在桌上，期限七十二小时。';
    if (f.courtRefused) return '首都的电报冷得像铁。条件还在桌上。';
    if (f.courtDelayed) return '首都还没有回电。条件还在桌上。';
    return '条件在桌上，期限七十二小时。你怎么办？';
  }

  closeClue() {
    this.clue.close();
    if (this.clueAfterTell) {
      this.openDeadline();
      return;
    }
    this.openDay8Main();
  }

  openDay8Main() {
    this.phase = 'day8Main';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '南境正式条件 · 处置',
      day: `第 ${this.state.day} 天 · 06:40`,
      prompt: this.#day8Prompt(),
      options: DAY8_OPTIONS,
      onPick: (opt) => this.chooseDay8(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseDay8(opt) {
    const id = this.state.applyDay8Choice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'day8After';
    this.phaseT = 0;
    this.#showConsequence(`day8-${id}`, this.#day8AfterLines(id), () => this.openTell());
  }

  /**
   * 正式条件的后果，接上首都索粮/密室副本留下的尾巴。
   * @param {string} id
   * @returns {{ who?: string, text: string }[]}
   */
  #day8AfterLines(id) {
    const base = [...(AFTER_DAY8[id] ?? AFTER_DAY8.negotiate)];
    const f = this.state.flags;
    if (f.courtSupplied) {
      base.push({ text: '粮车已经出了北门。南门的煤堆，今天没有再长。' });
    } else if (f.courtRefused) {
      base.push({ text: '首都的回电只有一行：援军协调暂停。秦戍把电报折起来，没说话。' });
    } else if (f.courtDelayed) {
      base.push({ text: '首都还没有回电。韩廷的专线一直占着。' });
    }
    if (f.spyPaper) base.push({ text: '带蜡封的条件副本还在你抽屉里。纸边已经卷了。' });
    return base;
  }

  openTell() {
    this.phase = 'tell';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '知情者 · 决定',
      day: `第 ${this.state.day} 天 · 07:30`,
      prompt: this.state.flags.courtRefused ? '首都在等你的回电。条件，告诉谁？' : '条件，告诉谁？',
      options: TELL_OPTIONS,
      onPick: (opt) => this.chooseTell(opt),
    });
  }

  /** @param {{ id: string }} opt */
  chooseTell(opt) {
    const id = this.state.applyTellChoice(opt.id);
    if (!id) return;
    this.sfx.stamp();
    this.phase = 'tellAfter';
    this.phaseT = 0;
    const key = `day8-${this.state.choices.day8Main ?? 'negotiate'}`;
    this.#showConsequence(key, this.#tellLines(id), () => this.openClueAfterTell());
  }

  /**
   * 告诉谁之后，补一句首都索粮/条件副本对这个人意味着什么。
   * @param {string} id
   * @returns {{ who?: string, text: string }[]}
   */
  #tellLines(id) {
    const base = [...(AFTER_TELL[id] ?? AFTER_TELL.none)];
    const f = this.state.flags;
    if (f.courtRefused && (id === 'han' || id === 'all')) {
      base.push({ text: '韩廷知道首都卡了援军。他没有替你解释。' });
    } else if (f.courtSupplied && (id === 'qin' || id === 'all')) {
      base.push({ text: '秦戍知道粮车出了城。他只问了一句：南门的煤呢？' });
    }
    if (f.spyPaper && (id === 'su' || id === 'all')) {
      base.push({ text: '苏敏看到了蜡封副本。她认得纸上的南境公文纸。' });
    }
    return base;
  }

  openDeadline() {
    this.phase = 'deadline';
    this.phaseT = 0;
    this.subtitles.start(this.#deadlineLines(), () => this.openNight());
  }

  /** 期限前的最后一句，跟首都索粮和条件副本走。 */
  #deadlineLines() {
    const lines = [...DEADLINE_LINES];
    const f = this.state.flags;
    if (f.courtSupplied) {
      lines.push({ who: '窗外', text: '粮车已经出了北门。城墙上有人看着车尾灯。' });
    } else if (f.courtRefused) {
      lines.push({ who: '窗外', text: '首都的回电没有来。南门的炮也没有再响。' });
    }
    if (f.spyPaper) {
      lines.push({ text: '抽屉里那张带蜡封的纸，还在等一个签名。' });
    }
    return lines;
  }

  /** 夜里收束：按今天的小选择换一组短句，再进日结。 */
  openNight() {
    const day = this.state.day;
    const data = INTEL_BY_DAY[day];
    const choice = this.state.choices[`micro${day}`];
    const night = data?.night;
    if (!night) {
      this.endDay();
      return;
    }
    const mainNight = day === 6
      ? NIGHT_DAY6[this.state.choices.day6]
      : day === 7
        ? NIGHT_DAY7[this.state.choices.day7]
        : day === 8
          ? NIGHT_DAY8[this.state.choices.day8Main]
          : null;
    const lines = [
      ...(night.common ?? []),
      ...(night.variants?.[choice] ?? []),
      ...(mainNight ?? []),
      ...this.#keyNightLines(day),
    ].map((text) => ({ text }));
    // S7：夜里把“谁知道”念出来，不只藏在 flag 里。
    if (day >= 6) lines.push({ who: '知情', text: this.state.knowledgeLine() });
    // 核心命题：每天夜里结一次“公布/隐瞒”的账，代价必须有人付。
    lines.push({ who: '账', text: ledgerNightLine(this.state) });
    if (this.supplyEnabled) {
      const allocation = this.state.allocationForDay(day);
      if (allocation) lines.push({ who: '分配', text: `物资已签发：${allocationSummary(allocation)}。` });
    }
    if (!lines.length) {
      this.endDay();
      return;
    }
    this.phase = 'night';
    this.phaseT = 0;
    this.subtitles.start(lines, () => this.endDay());
  }

  /** 关键事件在夜里的余响。只加一两句，不盖过主选择。 */
  #keyNightLines(day) {
    const f = this.state.flags;
    const lines = [];
    if (day === 6) {
      if (f.spyPaper) lines.push('抽屉里那张带蜡封的纸，夜里没有动。');
      else if (f.spyMemory) lines.push('你把条件凭记忆写了一遍，又烧了。');
      if (f.courtPledge) lines.push('“北岭不降”已经发往首都。电报房的灯灭了。');
      if (f.spyRefused) lines.push('南边 03 没有再呼号。密电只剩一撮灰。');
      if (f.southCoal) lines.push('南门的煤堆重新盖上雪。隧道停了一夜。');
      if (f.bothWeiNamed) lines.push('南边没有回话。魏克的名字在桌上放了一夜。');
    } else if (day === 7) {
      if (f.suHasCopy) lines.push('苏敏把条件副本压在头版下面。');
      else if (f.suBurnedCopy) lines.push('废纸篓里有一小团纸灰。');
      if (f.spyWeiSuspicious) lines.push('电报房外，昨夜有人站了很久。');
    } else if (day === 8) {
      if (f.courtSupplied) lines.push('北门外的车辙，被新雪盖了一半。');
      else if (f.courtRefused) lines.push('首都的电报没有再来。援军协调停着。');
      if (f.spyPaper) lines.push('蜡封副本还在抽屉里。期限也在走。');
    }
    return lines.slice(0, 2);
  }

  openTimeline() {
    this.timeline.open({ currentSiege: this.state.siegeDay });
    this.sfx.paper();
  }

  closeTimeline() {
    if (!this.timeline.visible) return;
    this.timeline.close();
    this.state.flags.timelineSeen = true;
    this.sfx.paper();
  }

  escape() {
    if (this.key.visible) return;
    if (this.radio.visible) {
      this.closeRadio();
      return;
    }
    if (this.safe.visible) {
      if (this.safe.opened) this.closeSafe();
      return;
    }
    if (this.clue.visible) {
      this.closeClue();
      return;
    }
    if (this.phase === 'day7OldPapers') {
      this.closeOldPapers();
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
    if (this.phonebook.visible) {
      this.phonebook.advance();
      return;
    }
    if (this.consequence.visible) this.closeConsequence();
  }

  /** @param {number} delta */
  stepTimeline(delta) {
    if (this.timeline.visible) this.timeline.step(delta);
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
    const lines = this.state.day === 5
      ? DAY5_CALL_LINES
      : this.state.day === 4 ? DAY4_CALL_LINES : CALL_LINES;
    this.subtitles.start(lines, () => this.afterCall());
  }

  /**
   * 旧模式：第 2 天进账本，第 4 天先看传单，第 5 天直接分煤。
   * 新模式：晨间桌面城图已经签过当天物资，电话之后直接接当天主事。
   */
  afterCall() {
    if (this.state.day === 4) {
      this.openLeaflet();
      return;
    }
    if (this.supplyEnabled) {
      if (this.state.day === 5) {
        this.openPressRoom();
        return;
      }
      this.openNight();
      return;
    }
    if (this.state.day === 5) {
      this.openCoal5();
      return;
    }
    this.openLedger();
  }

  /** 第 4 天的物理动作：传单落在桌上，拿起后可撕掉或放回。 */
  openLeaflet() {
    this.phase = 'leaflet';
    this.phaseT = 0;
    this.offHook = false;
    this.sfx.paper();
    this.leaflet.open({
      onDone: (torn) => {
        this.state.flags.leafletTorn = torn;
        this.openPhonebook();
      },
    });
  }

  /** 做处置前先查电话簿；三个号码都能拨，问不问由玩家决定。 */
  openPhonebook() {
    this.phase = 'phonebook';
    this.phaseT = 0;
    this.sfx.paper();
    this.phonebook.open({ onDone: () => this.openDay4() });
  }

  openDay4() {
    this.phase = 'day4';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: '北岭城防委员会 · 今日处置',
      day: `第 ${this.state.day} 天 · 08:20`,
      prompt: '街上抢粮。传单写着“自治”。今天怎么办？',
      options: DAY4_OPTIONS,
      onPick: (opt) => this.chooseDay4(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseDay4(opt) {
    if (opt.id === 'publish') {
      this.openDay4Sub();
      return;
    }
    const id = this.state.applyDay4Choice(opt.id);
    this.crowd = opt.id === 'suppress' ? 1 : opt.id === 'requisition' ? 3 : 2;
    this.sfx.stamp();
    this.phase = 'day4After';
    this.phaseT = 0;
    this.#showConsequence(`day4-${id}`, this.#day4Lines(id), () => this.openNight());
  }

  openDay4Sub() {
    this.phase = 'day4Sub';
    this.phaseT = 0;
    this.sfx.paper();
    this.headline.open(
      '“自治”两个字，登不登？',
      DAY4_HEADLINES,
      (opt) => this.chooseDay4Sub(opt),
    );
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseDay4Sub(opt) {
    const id = this.state.applyDay4Choice('publish', opt.id);
    this.crowd = 2;
    this.sfx.stamp();
    this.phase = 'day4After';
    this.phaseT = 0;
    this.#showConsequence(`day4-${id}`, this.#day4Lines(id), () => this.openNight());
  }

  /**
   * 辟谣的后果跟第 1 天头版走：希望→有人信；沉默→传单更多。
   * @param {string} id
   * @returns {{ who?: string, text: string }[]}
   */
  #day4Lines(id) {
    if (id === 'publish-debunk' && this.state.choices.opening === 'hope') {
      return [
        { who: '窗外', text: '报上说传单是伪造的。街上的队伍散了，有人把旧头版折好收起来。' },
        { text: '这次有人信。' },
      ];
    }
    if (id === 'publish-debunk' && this.state.choices.opening === 'silent') {
      return [
        { who: '窗外', text: '报上说伪造。传单却从门缝里塞进来，比昨天还多。' },
        { text: '沉默太久了。城里没人替报纸说话。' },
      ];
    }
    return AFTER_DAY4[id];
  }

  /** 电话之后先看账本：账面与实存的落差，是今天所有决定的起点。 */
  openLedger() {
    this.phase = 'ledger';
    this.phaseT = 0;
    this.offHook = false;
    this.sfx.paper();
    this.ledger.open({
      day: this.state.day,
      foodDays: this.state.foodDays,
      coalDays: this.state.coalDays,
      ammoDays: this.state.ammoDays,
    });
  }

  /** 开页动画结束后，点击翻开配给令。 */
  openRationFromLedger() {
    if (!this.ledger.ready()) return;
    this.ledger.close();
    this.openRation();
  }

  openRation() {
    this.phase = 'ration';
    this.phaseT = 0;
    this.offHook = false;
    this.sfx.paper();
    this.board.open({
      mode: 'ration',
      day: this.state.day,
      time: '05:40',
      current: this.#boardCurrent(),
      options: RATION_OPTIONS.map((opt) => ({
        ...opt,
        effect: this.state.rationEffect(opt.id) ?? {},
      })),
      onPick: (opt) => this.chooseRation(opt),
    });
  }

  /** 日结卡上的一行物资分配摘要；旧模式返回空串。 */
  #allocationLine(day) {
    if (!this.supplyEnabled) return '';
    const result = this.state.allocationForDay(day);
    return result ? allocationSummary(result) : '';
  }

  /** 配给板预览用的当前库存/阵营快照。 */
  #boardCurrent() {
    return {
      foodDays: this.state.foodDays,
      coalDays: this.state.coalDays,
      stats: { ...this.state.stats },
      factions: { ...this.state.factions },
    };
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseRation(opt) {
    const id = this.state.applyRationChoice(opt.id);
    this.crowd = id === 'old' ? 1 : 2;
    this.sfx.stamp();
    this.phase = 'rationAfter';
    this.phaseT = 0;
    this.#showConsequence(`ration-${id}`, AFTER_RATION[id], () => this.openCoal());
  }

  openCoal() {
    this.phase = 'coal';
    this.phaseT = 0;
    this.sfx.paper();
    this.board.open({
      mode: 'coal',
      day: this.state.day,
      time: '07:10',
      current: this.#boardCurrent(),
      options: COAL_OPTIONS.map((opt) => ({
        ...opt,
        effect: this.state.coalEffect(opt.id) ?? {},
      })),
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
    this.#showConsequence(`coal-${id}`, AFTER_COAL[id], () => this.openNight());
  }

  /** 第 5 天的煤：同一辆车，医院/南门/调车场三处要。 */
  openCoal5() {
    this.phase = 'coal';
    this.phaseT = 0;
    this.offHook = false;
    this.sfx.paper();
    this.board.open({
      mode: 'coal',
      day: this.state.day,
      time: '07:10',
      current: this.#boardCurrent(),
      options: COAL_OPTIONS.map((opt) => ({
        ...opt,
        effect: this.state.coalEffect(opt.id) ?? {},
      })),
      onPick: (opt) => this.chooseCoal5(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseCoal5(opt) {
    const id = this.state.applyCoal5Choice(opt.id);
    this.crowd = id === 'hospital' ? 2 : id === 'workers' ? 3 : id === 'garrison' ? 1 : 2;
    this.sfx.stamp();
    this.phase = 'coalAfter';
    this.phaseT = 0;
    this.#showConsequence(`coal-${id}`, AFTER_COAL5[id], () => this.openPressRoom());
  }

  /** 印刷间：拉手柄，四张社论校样。 */
  openPressRoom() {
    this.phase = 'press';
    this.phaseT = 0;
    this.sfx.paper();
    this.press.open({
      image: this.consequenceImages['press'] ?? null,
      options: PRESS_OPTIONS,
      onPick: (opt) => this.choosePress(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  choosePress(opt) {
    const id = this.state.applyPressChoice(opt.id);
    this.sfx.stamp();
    this.phase = 'pressAfter';
    this.phaseT = 0;
    this.subtitles.start(AFTER_PRESS[id] ?? AFTER_PRESS.official, () => this.showHospital());
  }

  /** 第一幕收尾：医院走廊 → 南门白旗预兆。 */
  showHospital() {
    this.phase = 'hospitalAfter';
    this.phaseT = 0;
    this.#showConsequence('hospital', HOSPITAL_LINES, () => this.showWhiteFlag());
  }

  showWhiteFlag() {
    this.phase = 'whiteFlag';
    this.phaseT = 0;
    this.whiteFlag = true;
    this.state.flags.whiteFlagSeen = true;
    this.subtitles.start(WHITE_FLAG_LINES, () => this.openNight());
  }

  /**
   * 选择后先放一张后果静帧；第一句作为画面说明，其余回办公室用字幕说完。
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

  endDay() {
    // 傍晚结算：先记下今天的余量，再走夜间消耗，进入下一天。
    this.endedDay = this.state.day;
    this.endedFoodDays = this.state.foodDays;
    this.endedCoalDays = this.state.coalDays;
    this.endedAmmoDays = this.state.ammoDays;
    this.state.advanceDay();
    this.phase = 'dayEnd';
    this.phaseT = 0;
    this.sfx.bell();
    // 第一幕收尾：记下第 6 天 05:40 的状态，第二幕从这里接。
    if (this.endedDay === 5) saveAct1Checkpoint(this.state.snapshot());
  }

  /** @param {number} i */
  pick(i) {
    if (this.key.visible) {
      if (this.key.pick(i)) this.sfx.stamp();
      return;
    }
    if (this.press.visible) {
      if (this.press.pulled) {
        this.press.pick(i);
        this.sfx.click(620);
      }
      return;
    }
    if (this.phonebook.visible) {
      if (i < 3) {
        this.phonebook.pick(i);
        this.sfx.click(880);
      }
      return;
    }
    if (this.board.visible) {
      if (!this.board.ready()) return;
      this.board.pick(i);
      if (this.board.selected) this.sfx.click(620);
      return;
    }
    if (this.sheet.visible) {
      const opt = this.sheet.options[i];
      if (!opt) return;
      this.sheet.index = i;
      this.sheet.confirm();
      return;
    }
    if (this.headline.visible) {
      if (!this.headline.options[i]) return;
      this.headline.index = i;
      this.headline.confirm();
      this.sfx.click(640);
    }
  }

  /** @returns {boolean} */
  advance() {
    if (this.key.visible) {
      this.key.advance();
      return true;
    }
    if (this.intel.visible) {
      this.intel.advance();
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
    if (this.radio.visible) {
      this.radio.listen();
      return true;
    }
    if (this.safe.visible) {
      this.safe.click(240, 132);
      return true;
    }
    if (this.clue.visible) {
      this.closeClue();
      return true;
    }
    if (this.phase === 'day7OldPapers') {
      this.closeOldPapers();
      return true;
    }
    if (this.press.visible) {
      if (!this.press.pulled) {
        if (this.press.ready() && this.press.pull()) this.sfx.click(480);
      } else {
        this.press.confirm();
      }
      return true;
    }
    if (this.phonebook.visible) {
      this.phonebook.advance();
      return true;
    }
    if (this.leaflet.visible) {
      if (this.leaflet.ready()) this.leaflet.click(240, 100);
      return true;
    }
    if (this.sheet.visible) {
      this.sheet.confirm();
      return true;
    }
    if (this.headline.visible) {
      this.headline.confirm();
      return true;
    }
    if (this.board.visible) {
      if (this.board.ready()) this.board.confirm();
      return true;
    }
    if (this.phase === 'dayEnd') {
      this.continueNext();
      return true;
    }
    if (this.phase === 'dayCard') {
      this.openNews();
      return true;
    }
    if (this.phase === 'news') {
      this.closeNews();
      return true;
    }
    if (this.phase === 'ringing') {
      this.answer();
      return true;
    }
    if (this.phase === 'ledger') {
      this.openRationFromLedger();
      return true;
    }
    if (
      this.phase === 'call' ||
      this.phase === 'specialIntro' ||
      this.phase === 'specialAfter' ||
      this.phase === 'rationAfter' ||
      this.phase === 'coalAfter' ||
      this.phase === 'night' ||
      this.phase === 'day4After' ||
      this.phase === 'pressAfter' ||
      this.phase === 'hospitalAfter' ||
      this.phase === 'whiteFlag' ||
      this.phase === 'day6After' ||
      this.phase === 'messengerAfter' ||
      this.phase === 'day7Phone' ||
      this.phase === 'day7After' ||
      this.phase === 'day8After' ||
      this.phase === 'tellAfter' ||
      this.phase === 'deadline'
    ) {
      return this.subtitles.advance();
    }
    return false;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  click(x, y) {
    if (this.key.visible) {
      const what = this.key.click(x, y);
      if (what === 'option') this.sfx.stamp();
      return;
    }
    if (this.intel.visible) {
      const what = this.intel.click(x, y);
      if (what !== 'none') this.sfx.paper();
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
    if (this.radio.visible) {
      const what = this.radio.click(x, y);
      if (what === 'tune') this.sfx.click(520);
      else if (what === 'listen') this.sfx.click(760);
      else if (what === 'close') {
        this.sfx.paper();
        this.closeRadio();
      }
      return;
    }
    if (this.safe.visible) {
      const what = this.safe.click(x, y);
      if (what === 'dial') this.sfx.click(300);
      else if (what === 'close') {
        this.sfx.paper();
        this.closeSafe();
      }
      return;
    }
    if (this.clue.visible) {
      const what = this.clue.click(x, y);
      if (what === 'card') this.sfx.paper();
      else if (what === 'close') {
        this.sfx.paper();
        this.closeClue();
      }
      return;
    }
    if (this.phase === 'day7OldPapers') {
      this.closeOldPapers();
      return;
    }
    if (this.press.visible) {
      const what = this.press.click(x, y);
      if (what === 'pull') this.sfx.click(480);
      else if (what === 'pick') this.sfx.click(620);
      return;
    }
    if (this.phonebook.visible) {
      const what = this.phonebook.click(x, y);
      if (what === 'dial') this.sfx.click(880);
      else if (what === 'dismiss') this.sfx.click(620);
      else if (what === 'close') this.sfx.paper();
      return;
    }
    if (this.leaflet.visible) {
      const what = this.leaflet.click(x, y);
      if (what !== 'none') this.sfx.click(what === 'tear' ? 520 : 640);
      return;
    }
    if (this.sheet.visible) {
      this.sheet.clickAt(x, y);
      return;
    }
    if (this.headline.visible) {
      if (this.headline.clickAt(x, y)) this.sfx.click(640);
      return;
    }
    if (this.phase === 'dayEnd') {
      this.continueNext();
      return;
    }
    if (this.phase === 'dayCard') {
      this.openNews();
      return;
    }
    if (this.phase === 'news') {
      if (this.news.hitTest(x, y) === 'timeline') {
        this.openTimeline();
        return;
      }
      this.closeNews();
      return;
    }
    if (this.phase === 'ringing') {
      this.answer();
      return;
    }
    if (this.phase === 'ledger') {
      this.openRationFromLedger();
      return;
    }
    if (this.board.visible) {
      if (this.board.down({ x, y }) === 'token') this.sfx.paper();
      return;
    }
    if (
      this.phase === 'call' ||
      this.phase === 'specialIntro' ||
      this.phase === 'specialAfter' ||
      this.phase === 'rationAfter' ||
      this.phase === 'coalAfter' ||
      this.phase === 'night' ||
      this.phase === 'day4After' ||
      this.phase === 'pressAfter' ||
      this.phase === 'hospitalAfter' ||
      this.phase === 'whiteFlag' ||
      this.phase === 'day6After' ||
      this.phase === 'messengerAfter' ||
      this.phase === 'day7Phone' ||
      this.phase === 'day7After' ||
      this.phase === 'day8After' ||
      this.phase === 'tellAfter' ||
      this.phase === 'deadline'
    ) {
      this.subtitles.advance();
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    if (this.key.visible) {
      this.key.move(x, y);
      return;
    }
    if (this.intel.visible) this.intel.setHover(x, y);
    if (this.board.visible) this.board.move({ x, y });
    if (this.sheet.visible) this.sheet.setHover(x, y);
    if (this.phonebook.visible) this.phonebook.setHover(x, y);
    if (this.headline.visible) this.headline.setHover(x, y);
    if (this.press.visible) this.press.setHover(x, y);
    if (this.radio.visible) this.radio.move(x, y);
    if (this.safe.visible) this.safe.move(x, y);
    if (this.clue.visible) this.clue.move(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  up(x, y) {
    if (!this.board.visible) return;
    if (this.board.up({ x, y }) === 'selected') this.sfx.click(620);
  }

  /** 日结卡停留半秒后，点击/空格进入下一天。 */
  continueNext() {
    if (this.phase !== 'dayEnd' || this.continued || this.phaseT < 0.5) return;
    this.continued = true;
    // 第 8 天结束进第三幕；第 9–14 天由 Act3Scene 接管。
    queueMicrotask(() => this.onContinue());
  }

  restart() {
    window.location.reload();
  }

  /** 第 7 天：把第 1/4/6 天的公开口径和今天并排。 */
  #renderOldPapers(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.50)';
    ctx.fillRect(0, 0, 480, 270);
    text(ctx, '旧报对照', 48, 26, '#c9a05a', FONT_12);
    text(ctx, '这三天，城里被告知了什么', 132, 30, 'rgba(224, 211, 180, 0.72)', FONT_8);

    const rows = [
      ['第 1 天', OPENING_PAPERS[this.state.choices.opening] ?? OPENING_PAPERS.partial, '开场头版'],
      ['第 4 天', DAY4_PAPERS[this.state.choices.day4] ?? '未改头版', '抢粮与传单'],
      ['第 6 天', DAY6_PAPERS[this.state.choices.day6] ?? '白旗未定', '白旗与援军'],
    ];
    for (let i = 0; i < rows.length; i += 1) {
      const [day, label, note] = rows[i];
      const x = 48;
      const y = 50 + i * 50;
      const w = 384;
      const h = 42;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(x + 4, y + 4, w, h);
      ctx.fillStyle = i === 2 ? '#e7ddc1' : '#d8cfb4';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(90, 74, 50, 0.55)';
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      text(ctx, day, x + 10, y + 6, '#8f2f27', FONT_8);
      text(ctx, label, x + 10, y + 17, '#241d14', FONT_12);
      text(ctx, note, x + w - 10, y + 8, 'rgba(80, 66, 48, 0.72)', FONT_8, 'right');
      ctx.fillStyle = 'rgba(143, 47, 39, 0.25)';
      ctx.fillRect(x + 8, y + h - 3, w - 16, 1);
    }

    text(
      ctx,
      `今天：${DAY7_PAPERS[this.state.choices.day7] ?? '待定'}`,
      48,
      208,
      '#e8dfc8',
      FONT_12,
    );
    text(ctx, this.state.knowledgeLine(), 48, 228, 'rgba(232, 223, 200, 0.72)', FONT_8);
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击继续 · 今晚收束', 48, 246, `rgba(200, 210, 215, ${pulse})`, FONT_8);
  }

  /** 南门城头的一点白，第一幕钩子。 */
  #drawWhiteFlag(ctx) {
    const x = 286;
    const y = 72;
    const wave = Math.sin(this.t * 2.4) * 1.6;
    ctx.save();
    ctx.fillStyle = 'rgba(210, 220, 214, 0.75)';
    ctx.fillRect(x, y, 1, 26);
    ctx.fillStyle = 'rgba(240, 238, 228, 0.92)';
    ctx.beginPath();
    ctx.moveTo(x + 1, y);
    ctx.lineTo(x + 13 + wave, y + 3);
    ctx.lineTo(x + 11 + wave, y + 10);
    ctx.lineTo(x + 1, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 40, 44, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const glow = ctx.createRadialGradient(x + 8, y + 6, 2, x + 8, y + 6, 22);
    glow.addColorStop(0, 'rgba(236, 240, 230, 0.20)');
    glow.addColorStop(1, 'rgba(236, 240, 230, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 18, y - 16, 52, 52);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderDayCard(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.55)';
    ctx.fillRect(0, 0, 480, 270);
    ctx.fillStyle = 'rgba(2, 4, 7, 0.86)';
    ctx.fillRect(72, 84, 336, 132);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 90, 208, 1);

    text(ctx, `第 ${this.state.day} 天`, 240, 100, '#e8dfc8', FONT_24, 'center');
    text(
      ctx,
      `围城第 ${this.state.siegeDay} 天 · 距解冻 ${this.state.daysToThaw} 天 · 05:40`,
      240,
      136,
      '#c9a05a',
      FONT_8,
      'center',
    );
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击继续', 240, 160, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  /** 第 4 天日结：今天处置的是传单，不是配给令。 */
  renderDay4End(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.88)';
    ctx.fillRect(56, 64, 368, 156);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 72, 208, 1);

    const d = this.endedDay;
    text(
      ctx,
      `第 ${d} 天 · 围城第 ${16 + d} 天 · 距解冻 ${15 - d} 天`,
      240,
      82,
      '#c9a05a',
      FONT_8,
      'center',
    );
    text(ctx, '传单已处置', 240, 104, '#e8dfc8', FONT_12, 'center');

    const what = DAY4_LABELS[this.state.choices.day4 ?? 'publish-investigate'] ?? '查来源';
    const paper = this.state.flags.leafletTorn ? '撕掉了' : '留在了桌上';
    text(ctx, `处置：${what} · 传单${paper}`, 240, 126, 'rgba(232, 223, 200, 0.88)', FONT_8, 'center');
    const alloc = this.#allocationLine(d);
    if (alloc) {
      text(ctx, `分配：${alloc}`, 240, 136, '#c9a05a', FONT_8, 'center');
    }
    text(
      ctx,
      `粮 ${this.endedFoodDays} 天 / 明晨 ${this.state.foodDays} · 煤 ${this.endedCoalDays} 天 / 明晨 ${this.state.coalDays}`,
      240,
      alloc ? 146 : 144,
      'rgba(232, 223, 200, 0.70)',
      FONT_8,
      'center',
    );

    ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
    ctx.fillRect(136, 160, 208, 1);

    text(ctx, `第 ${d} 天结束`, 240, 170, '#e8dfc8', FONT_12, 'center');
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击继续 · 按 R 重看', 240, 194, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  /** 第 5 天日结：煤与社论，第一幕收尾。 */
  renderDay5End(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.90)';
    ctx.fillRect(56, 64, 368, 156);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 72, 208, 1);

    const d = this.endedDay;
    text(
      ctx,
      `第 ${d} 天 · 围城第 ${16 + d} 天 · 距解冻 ${15 - d} 天`,
      240,
      82,
      '#c9a05a',
      FONT_8,
      'center',
    );
    text(ctx, '煤已调拨', 240, 104, '#e8dfc8', FONT_12, 'center');

    const coal = COAL_LABELS[this.state.choices.coal5 ?? 'hospital'] ?? '先保医院';
    const press = PRESS_LABELS[this.state.choices.press ?? 'official'] ?? '官方稿';
    const alloc = this.#allocationLine(d);
    text(
      ctx,
      alloc ? `分配：${alloc} · 印刷间：${press}` : `煤：${coal} · 印刷间：${press}`,
      240,
      126,
      'rgba(232, 223, 200, 0.88)',
      FONT_8,
      'center',
    );
    text(
      ctx,
      `粮 ${this.endedFoodDays} 天 / 明晨 ${this.state.foodDays} · 煤 ${this.endedCoalDays} 天 / 明晨 ${this.state.coalDays}`,
      240,
      144,
      'rgba(232, 223, 200, 0.70)',
      FONT_8,
      'center',
    );

    ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
    ctx.fillRect(136, 160, 208, 1);

    text(ctx, `第 ${d} 天结束 · 第一幕完`, 240, 170, '#e8dfc8', FONT_12, 'center');
    text(ctx, '第一幕存档点已记录', 240, 190, '#c9a05a', FONT_8, 'center');
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击进入第 6 天 · 第二幕', 240, 206, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  /** 第 6–8 天日结：把主选择、知情者和余量放在一张卡上。 */
  renderAct2End(ctx) {
    ctx.fillStyle = 'rgba(2, 4, 7, 0.90)';
    ctx.fillRect(56, 56, 368, 172);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 64, 208, 1);

    const d = this.endedDay;
    text(
      ctx,
      `第 ${d} 天 · 围城第 ${16 + d} 天 · 距解冻 ${15 - d} 天`,
      240,
      74,
      '#c9a05a',
      FONT_8,
      'center',
    );

    if (d === 6) {
      text(ctx, '白旗已处置', 240, 96, '#e8dfc8', FONT_12, 'center');
      text(
        ctx,
        `主：${DAY6_LABELS[this.state.choices.day6] ?? '未定'} · 信使：${MESSENGER_LABELS[this.state.choices.messenger6] ?? '未定'}`,
        240,
        118,
        'rgba(232, 223, 200, 0.88)',
        FONT_8,
        'center',
      );
    } else if (d === 7) {
      text(ctx, '头版已印', 240, 96, '#e8dfc8', FONT_12, 'center');
      text(
        ctx,
        `头版：${DAY7_PAPERS[this.state.choices.day7] ?? '未定'}`,
        240,
        118,
        'rgba(232, 223, 200, 0.88)',
        FONT_8,
        'center',
      );
    } else {
      text(ctx, '条件已到', 240, 96, '#e8dfc8', FONT_12, 'center');
      text(
        ctx,
        `条件：${DAY8_LABELS[this.state.choices.day8Main] ?? '未定'} · 告诉：${TELL_LABELS[this.state.choices.day8Tell] ?? '未定'}`,
        240,
        118,
        'rgba(232, 223, 200, 0.88)',
        FONT_8,
        'center',
      );
      text(
        ctx,
        `首都索粮：${this.#courtLabel()} · ${this.state.flags.spyPaper ? '条件副本在你手里' : '条件只在保险箱'}`,
        240,
        130,
        'rgba(201, 160, 90, 0.92)',
        FONT_8,
        'center',
      );
    }

    const alloc = this.#allocationLine(d);
    const stockY = alloc ? (d === 8 ? 150 : 142) : (d === 8 ? 146 : 138);
    if (alloc) {
      text(ctx, `物资：${alloc}`, 240, d === 8 ? 140 : 130, '#c9a05a', FONT_8, 'center');
    }
    text(
      ctx,
      `粮 ${this.endedFoodDays} 天 / 明晨 ${this.state.foodDays} · 煤 ${this.endedCoalDays} 天 / 明晨 ${this.state.coalDays} · 弹 ${this.endedAmmoDays} / ${this.state.ammoDays}`,
      240,
      stockY,
      'rgba(232, 223, 200, 0.70)',
      FONT_8,
      'center',
    );
    text(ctx, this.state.knowledgeLine(), 240, alloc ? (d === 8 ? 162 : 154) : (d === 8 ? 162 : 156), '#c9a05a', FONT_8, 'center');

    ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
    ctx.fillRect(136, d === 8 ? 172 : 170, 208, 1);

    if (d >= 8) {
      text(ctx, '第 8 天结束 · 第二幕完', 240, 184, '#e8dfc8', FONT_12, 'center');
      const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
      text(ctx, `${this.#nextDayTeaser()} · 点击进入第三幕`, 240, 206, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
    } else {
      text(ctx, `第 ${d} 天结束`, 240, 180, '#e8dfc8', FONT_12, 'center');
      const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
      text(ctx, '点击继续', 240, 204, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderDayEnd(ctx) {
    if (this.endedDay === 4) {
      this.renderDay4End(ctx);
      return;
    }
    if (this.endedDay === 5) {
      this.renderDay5End(ctx);
      return;
    }
    if (this.endedDay >= 6) {
      this.renderAct2End(ctx);
      return;
    }
    ctx.fillStyle = 'rgba(2, 4, 7, 0.88)';
    ctx.fillRect(56, 64, 368, 156);
    ctx.fillStyle = 'rgba(223, 162, 60, 0.50)';
    ctx.fillRect(136, 72, 208, 1);

    const d = this.endedDay;
    text(
      ctx,
      `第 ${d} 天 · 围城第 ${16 + d} 天 · 距解冻 ${15 - d} 天`,
      240,
      82,
      '#c9a05a',
      FONT_8,
      'center',
    );
    text(ctx, '配给令已签', 240, 104, '#e8dfc8', FONT_12, 'center');

    const ration = RATION_LABELS[this.state.choices.ration ?? 'adjust'];
    const coal = COAL_LABELS[this.state.choices.coal ?? 'hospital'];
    const alloc = this.#allocationLine(d);
    text(
      ctx,
      alloc ? `分配：${alloc}` : `配给：${ration} · 煤：${coal}`,
      240,
      126,
      'rgba(232, 223, 200, 0.88)',
      FONT_8,
      'center',
    );
    text(
      ctx,
      `粮 ${this.endedFoodDays} 天 / 明晨 ${this.state.foodDays} · 煤 ${this.endedCoalDays} 天 / 明晨 ${this.state.coalDays} · 南门：两个连`,
      240,
      144,
      'rgba(232, 223, 200, 0.70)',
      FONT_8,
      'center',
    );

    ctx.fillStyle = 'rgba(223, 162, 60, 0.38)';
    ctx.fillRect(136, 160, 208, 1);

    text(ctx, `第 ${d} 天结束`, 240, 170, '#e8dfc8', FONT_12, 'center');
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击继续 · 按 R 重看', 240, 194, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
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

    if (this.timeline.visible) {
      this.timeline.render(ctx);
      return;
    }

    if (this.key.visible) {
      this.key.render(ctx);
      return;
    }

    if (this.consequence.visible) {
      this.consequence.render(ctx);
      return;
    }

    if (this.whiteFlag) this.#drawWhiteFlag(ctx);

    if (this.radio.visible) {
      this.radio.render(ctx);
      return;
    }

    if (this.safe.visible) {
      this.safe.render(ctx);
      return;
    }

    if (this.clue.visible) {
      this.clue.render(ctx);
      return;
    }

    if (this.phase === 'day7OldPapers') {
      this.#renderOldPapers(ctx);
      return;
    }

    if (this.intel.visible) {
      this.intel.render(ctx);
      return;
    }

    if (this.leaflet.visible) {
      this.leaflet.render(ctx);
      return;
    }

    if (this.phonebook.visible) {
      this.phonebook.render(ctx);
      return;
    }

    if (this.headline.visible) {
      this.headline.render(ctx);
      return;
    }

    if (this.press.visible) {
      this.press.render(ctx);
      return;
    }

    if (this.phase === 'dayCard') {
      this.renderDayCard(ctx);
      return;
    }

    if (this.phase === 'news') {
      this.news.render(ctx);
      return;
    }

    if (this.phase === 'ledger') {
      this.ledger.render(ctx);
      return;
    }

    this.subtitles.render(ctx);
    this.sheet.render(ctx);
    this.board.render(ctx);

    if (this.phase === 'dayEnd') {
      this.renderDayEnd(ctx);
    }
  }

  snapshot() {
    return {
      phase: this.phase,
      phaseT: this.phaseT,
      day: this.state.day,
      siegeDay: this.state.siegeDay,
      daysToThaw: this.state.daysToThaw,
      endedDay: this.endedDay,
      endedFoodDays: this.endedFoodDays,
      endedCoalDays: this.endedCoalDays,
      endedAmmoDays: this.endedAmmoDays,
      continued: this.continued,
      stats: { ...this.state.stats },
      factions: { ...this.state.factions },
      foodDays: this.state.foodDays,
      coalDays: this.state.coalDays,
      ammoDays: this.state.ammoDays,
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
      board: this.board.snapshot(),
      sheet: this.sheet.snapshot(),
      leaflet: this.leaflet.snapshot(),
      phonebook: this.phonebook.snapshot(),
      headline: this.headline.snapshot(),
      press: this.press.snapshot(),
      whiteFlag: this.whiteFlag,
      ledger: this.ledger.snapshot(),
      news: this.news.snapshot(),
      intel: this.intel.visible ? this.intel.snapshot() : null,
      consequence: this.consequence.snapshot(),
      timeline: this.timeline.snapshot(),
      radio: this.radio.snapshot(),
      safe: this.safe.snapshot(),
      clue: this.clue.snapshot(),
      key: this.key.snapshot(),
      clueAfterTell: this.clueAfterTell,
      knowledge: this.state.knowledge(),
      knowledgeLine: this.state.knowledgeLine(),
      errors: window.__errors ?? [],
    };
  }

  debug() {
    return {
      phase: () => this.phase,
      advance: () => this.advance(),
      answer: () => this.answer(),
      pick: (i) => this.pick(Number(i)),
      key: () => this.key.snapshot(),
      /** 测试用：跳过当天的情报夹/特殊事件，直接响铃。 */
      skipMorning: () => {
        if (!['intel', 'specialIntro', 'special', 'specialAfter'].includes(this.phase)) return false;
        this.intel.visible = false;
        this.intel.onDone = null;
        this.sheet.visible = false;
        this.sheet.onPick = null;
        this.subtitles.visible = false;
        this.subtitles.onDone = null;
        this.beginRinging();
        return true;
      },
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
