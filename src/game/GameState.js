// @ts-check

/**
 * 一局游戏的状态。场景只读/调用这里，不把数值写死在 DayScene 里。
 * 游戏日 1–14；围城第 17–30 天。当前覆盖第 1 天开局 + 第 2 天配给/煤
 * + 第 3 天沙盘防守；完整 14 天剧情树落成后再把这里扩成完整状态机。
 */

import { INTEL_BY_DAY } from '../data/intel.js';
import {
  coalChoiceFromDraft, dailyIssue, evaluateAllocation,
} from './Supplies.js';

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));

const OPENING_EFFECTS = Object.freeze({
  hope: { stats: { trust: 8, order: 4, truth: -4 }, factions: { press: -4, garrison: 4 } },
  partial: { stats: { trust: 2, order: -2, truth: 4 }, factions: { press: 2 } },
  silent: { stats: { trust: -6, order: 3, truth: -6 }, factions: { press: -4, garrison: -3 } },
});

const RATION_EFFECTS = Object.freeze({
  truth: { stats: { trust: -6, order: -5, supply: 6, truth: 10 }, food: 1 },
  adjust: { stats: { trust: 2, order: 3, supply: 3, truth: -2 }, food: 0 },
  old: { stats: { trust: 5, order: 2, supply: -5, truth: -3 }, food: -1 },
});

const COAL_EFFECTS = Object.freeze({
  hospital: { stats: { trust: 4, order: 3, supply: -2 }, factions: { garrison: -2 }, coal: -3 },
  garrison: { stats: { trust: -2, order: 2, supply: -2 }, factions: { garrison: 5 }, coal: -4 },
  workers: { stats: { trust: -1, supply: -2 }, factions: { workers: 6, relief: 3, garrison: -2 }, coal: -4 },
  // 拆半：谁都分到一点，谁都不够。没有好答案，但也不会有哪一方立刻翻脸。
  split: { stats: { trust: -1, order: 1, supply: -2 }, factions: { garrison: -1, workers: -1, relief: -1 }, coal: -4 },
});

/**
 * 第 3 天沙盘：预备队只有一份。
 * south=压南门，hold=留着，counter=出城反击（反击失败另有 COUNTER_FAIL）。
 * 数值是首版意图值，最终由试玩平衡；文档口径见计划书第 3 天。
 */
const DEFENSE_EFFECTS = Object.freeze({
  south: {
    stats: { order: 5, supply: -6 },
    factions: { garrison: 6, relief: 2, enemyHardliner: 3 },
    ammo: -2,
    threat: -2,
    reserveUsed: true,
  },
  hold: {
    stats: { order: 3, supply: -4 },
    factions: { garrison: -4, relief: 3, enemyHardliner: 5 },
    ammo: -3,
    threat: 1,
    reserveUsed: false,
  },
  counter: {
    stats: { trust: 5, supply: -10 },
    factions: { garrison: 8, enemyHardliner: 6, relief: -2 },
    ammo: -5,
    threat: -3,
    reserveUsed: true,
  },
});

/** 反击失败：士气与秩序回落，南门反而更近。 */
const COUNTER_FAIL = Object.freeze({
  stats: { order: -5, trust: -2 },
  factions: { garrison: -5 },
  threat: 5,
});

/**
 * 第 4 天：抢粮 + 敌方传单第一次写“自治”。
 * 主选择镇压/征粮/登报；登报再分辟谣/原文+驳斥/查来源。
 * publish-original 是第一次把“自治”公开放上头版，记 offerRumor。
 */
const DAY4_EFFECTS = Object.freeze({
  suppress: {
    stats: { order: 6, trust: -5, supply: -2 },
    factions: { workers: -6, council: 2 },
  },
  requisition: {
    stats: { supply: 10, trust: -2, order: 1 },
    factions: { council: -10, workers: 4 },
    food: 2,
  },
  'publish-debunk': {
    stats: { trust: 4, truth: -6, order: 2 },
    factions: { press: -4, capital: 2 },
  },
  'publish-original': {
    stats: { truth: 10, trust: -5, order: -3 },
    factions: { press: 6, capital: -5 },
    offerRumor: true,
  },
  'publish-investigate': {
    stats: { truth: 5, trust: -2, order: 1 },
    factions: { press: 2, capital: 2 },
  },
});

/**
 * 辟谣不是每次都一样有效：第 1 天选了“希望/半真/沉默”，
 * 决定街上还信不信这份报纸。
 */
const DAY4_DEBUNK_VARIANTS = Object.freeze({
  hope: { stats: { trust: 6, truth: -6, order: 2 }, factions: { press: -2, capital: 2 } },
  partial: { stats: { trust: 4, truth: -6, order: 2 }, factions: { press: -4, capital: 2 } },
  silent: { stats: { trust: -8, truth: -6, order: -1 }, factions: { press: -6, capital: 2 } },
});

/**
 * 第 5 天印刷间：一战式的四选一社论。
 * 不计入 8 个头版日；只动状态/阵营。
 */
const PRESS_EFFECTS = Object.freeze({
  official: { stats: { order: 4, truth: -5, trust: 1 }, factions: { press: -6, capital: 3 } },
  editorial: { stats: { trust: 5, order: -2 }, factions: { press: 6, capital: -2 } },
  leak: { stats: { truth: 8, order: -2, trust: 1 }, factions: { press: 5, capital: -6 } },
  seize: { stats: { order: 6, trust: -6, truth: -4 }, factions: { press: -12, capital: 2 } },
});

/**
 * 第 6 天：援军与白旗。四条主选择，两边做替代前两条，不叠加。
 * 数值按 14 天计划：援军 +20 / 谈判 +15 / 两边 +15、+10、真相 +5。
 */
const DAY6_EFFECTS = Object.freeze({
  relief: {
    stats: { order: -3, supply: -4 },
    factions: { relief: 20, garrison: 4 },
    flags: { reliefCommitted: true },
  },
  negotiate: {
    stats: { truth: 5, order: -1 },
    factions: { talks: 15, capital: -5 },
    flags: { talksOpen: true, talksSecret: true },
  },
  han: {
    stats: { truth: -2, order: 2 },
    factions: { capital: 8, talks: -5 },
    flags: { hanKnows: true },
  },
  both: {
    stats: { truth: 5, order: -2, supply: -2 },
    factions: { relief: 15, talks: 10, capital: -3 },
    flags: { reliefCommitted: true, talksOpen: true, talksSecret: true },
  },
});

/** 第 6 天信使处置：放/关/杀；不替代主选择，但会回声。 */
const MESSENGER_EFFECTS = Object.freeze({
  release: { stats: { truth: 2 }, factions: { talks: 5, enemyGeneral: 3 } },
  detain: { stats: { order: 3 }, factions: { talks: -3, capital: 2 } },
  kill: { stats: { order: 5, trust: -5, truth: -2 }, factions: { talks: -10, enemyGeneral: -5 } },
});

/** 第 7 天：两版头版。真相 / 城防如铁 / 折中。 */
const DAY7_EFFECTS = Object.freeze({
  truth: { stats: { truth: 10, trust: 2, order: -2 }, factions: { press: 6, garrison: 4 } },
  iron: { stats: { trust: 6, order: 4, truth: -6 }, factions: { press: -5, capital: 3 } },
  fold: { stats: { trust: 4, truth: 4, order: -2 }, factions: { press: 1, capital: -2 } },
});

/** 第 8 天：正式条件。正式谈 / 公开拒绝 / 拿 offer 逼首都。 */
const DAY8_EFFECTS = Object.freeze({
  negotiate: {
    stats: { truth: 10, order: -1 },
    factions: { talks: 20, capital: -10 },
    flags: { talksOpen: true },
  },
  refuse: {
    stats: { trust: 6, truth: 4, order: 2 },
    factions: { garrison: 8, talks: -12 },
    flags: { publicRefusal: true },
  },
  pressure: {
    stats: { truth: 10, trust: -2 },
    factions: { relief: 10, talks: 5, capital: -6 },
    flags: { capitalPressured: true },
  },
});

/** 第 8 天“告诉谁”。五个分支；知情者只用于显示与后续回响，不参与结局判定。 */
const TELL_EFFECTS = Object.freeze({
  qin: { stats: { truth: 5 }, factions: { garrison: 4, capital: -3 }, flags: { qinKnows: true } },
  han: { stats: { truth: 3 }, factions: { capital: 5 }, flags: { hanKnows: true } },
  su: { stats: { truth: 10 }, factions: { press: 8, capital: -3 }, flags: { pressKnows: true } },
  all: {
    stats: { truth: 15, trust: 3 },
    factions: { capital: -6 },
    flags: { qinKnows: true, hanKnows: true, pressKnows: true },
  },
  none: { stats: { truth: -4, order: -2 } },
});

/**
 * 关键事件的分拍效果。每个事件/每拍/每个选项只结算一次；重复调用返回第一次的选择。
 * 这里只动剧情会读到的数值、阵营和 flag，不参与结局判定。
 */
const KEY_EFFECTS = Object.freeze({
  spy6: {
    brief: {
      'listen-only': { stats: { order: 2, truth: 1 }, flags: { spyCautious: true } },
      'buy-time': {
        stats: { truth: 3 },
        factions: { talks: 3, capital: -1 },
        flags: { spyBoughtTime: true },
      },
      'probe-wei': { stats: { truth: 2 }, flags: { spyWeiProbe: true } },
    },
    room1: {
      'ask-terms': { stats: { truth: 1, order: 1 } },
      'ask-wei': {
        stats: { truth: 2 },
        factions: { talks: -1 },
        flags: { spyWeiSuspicious: true },
      },
      'refuse-city': { stats: { order: 2 }, factions: { talks: -2 }, flags: { spyNoCity: true } },
    },
    room2: {
      memorize: { stats: { truth: 2, order: 1 }, flags: { spyMemory: true, spyTermsKnown: true } },
      'wax-seal': {
        stats: { truth: 3 },
        factions: { capital: -2 },
        flags: { spyPaper: true, spyTermsKnown: true },
      },
      'verbal-only': {
        stats: { order: 2, truth: 1 },
        flags: { spyVerbal: true, spyTermsKnown: true },
      },
    },
    debrief: {
      'keep-secret': { stats: { order: 2, truth: -1 }, flags: { spyKept: true } },
      'tell-han': {
        stats: { truth: 1 },
        factions: { capital: 4, talks: -2 },
        flags: { hanKnows: true, hanBriefedSpy: true },
      },
      'tell-qin': {
        stats: { truth: 1 },
        factions: { garrison: 3, talks: -2 },
        flags: { qinKnows: true, qinBriefedSpy: true },
      },
    },
  },
  han6: {
    pressure: {
      pledge: {
        stats: { order: 1 },
        factions: { capital: 5, talks: -3 },
        flags: { courtPledge: true },
      },
      hedge: { stats: { order: 2, truth: 1 }, factions: { capital: -2 } },
      'ask-relief': {
        stats: { truth: 3 },
        factions: { capital: -3, relief: 2 },
        flags: { hanAskedRelief: true },
      },
    },
    copy: {
      'hand-copy': { factions: { capital: 4, talks: -2 }, flags: { hanHasCopy: true } },
      withhold: { stats: { order: 2 }, factions: { capital: -5 }, flags: { hanWithheld: true } },
      challenge: {
        stats: { truth: 3 },
        factions: { capital: -2 },
        flags: { hanChallenged: true },
      },
    },
    cipher: {
      burn: { stats: { order: 2 }, factions: { talks: -3 }, flags: { spyRefused: true } },
      file: { stats: { truth: 2 }, factions: { capital: -2 }, flags: { spyFiled: true } },
      'cold-refuse': {
        stats: { order: 3 },
        factions: { talks: -5 },
        flags: { spyRefusedCold: true },
      },
    },
  },
  gate6: {
    coal: {
      south: {
        coal: -1,
        factions: { garrison: 5, relief: 2 },
        flags: { southCoal: true },
      },
      tunnel: {
        coal: -1,
        factions: { relief: 5, garrison: -4 },
        flags: { tunnelCoal: true },
      },
      split: {
        coal: -1,
        factions: { garrison: 2, relief: 2 },
        flags: { splitCoal: true },
      },
    },
    word: {
      send: {
        stats: { truth: 2 },
        factions: { talks: 4, capital: -2 },
        flags: { gateBackchannel: true },
      },
      no: { stats: { order: 2 }, factions: { talks: -3 } },
      han: { factions: { capital: 2, talks: -1 }, flags: { hanGate: true } },
    },
  },
  both6: {
    priority: {
      south: {
        coal: -1,
        factions: { garrison: 5, relief: 2 },
        flags: { bothSouth: true },
      },
      tunnel: {
        coal: -1,
        factions: { relief: 5, garrison: -3 },
        flags: { bothTunnel: true },
      },
      split: {
        coal: -1,
        factions: { garrison: 2, relief: 2 },
        flags: { bothSplit: true },
      },
    },
    wei: {
      mention: { stats: { truth: 3 }, flags: { spyWeiSuspicious: true, bothWeiNamed: true } },
      hide: { stats: { order: 2 }, flags: { bothWeiHidden: true } },
      qin: { factions: { garrison: 3 }, flags: { qinGate: true } },
    },
  },
  spy7: {
    copy: {
      'keep-copy': {
        stats: { truth: 3 },
        factions: { press: 4, capital: -2 },
        flags: { suHasCopy: true },
      },
      'burn-copy': {
        stats: { order: 3 },
        factions: { press: -3 },
        flags: { suBurnedCopy: true },
      },
      'give-han': {
        stats: { truth: 1 },
        factions: { capital: 4, press: -4 },
        flags: { hanHasCopy: true, hanKnows: true },
      },
    },
  },
  court8: {
    oath: {
      pledge: {
        stats: { order: 2 },
        factions: { capital: 4 },
        flags: { courtPledge8: true },
      },
      hedge: {
        stats: { truth: 2 },
        factions: { capital: -2 },
        flags: { courtHedge: true },
      },
      pushback: {
        stats: { truth: 3 },
        factions: { capital: -4, relief: 2 },
        flags: { courtPushback: true },
      },
    },
    supply: {
      give: {
        food: -2,
        coal: -1,
        factions: { capital: 3, garrison: -2 },
        flags: { courtSupplied: true },
      },
      delay: { stats: { order: 1 }, factions: { capital: -4 }, flags: { courtDelayed: true } },
      refuse: {
        stats: { trust: 2 },
        factions: { capital: -8, garrison: 4 },
        flags: { courtRefused: true },
      },
    },
  },
});

/**
 * 第三幕（第 9–14 天）的主选择。路线/结局从这里开始真正读取数值，
 * 但第 1–8 天的旧选择不被重算，保证前面的线不被改写。
 */
const DAY9_EFFECTS = Object.freeze({
  public: {
    stats: { truth: 10, trust: 5, order: -5 },
    factions: { press: 8, capital: -8 },
    flags: { publicKnows: true, leak: true, leakSource: 'self', truthLeak: true },
  },
  deny: {
    stats: { truth: -8, trust: -3, order: 6 },
    factions: { press: -6, capital: 5 },
    flags: { leak: true, leakSource: 'denied', truthLeak: true, leakCleaned: true },
  },
  sacrifice: {
    stats: { truth: -4, trust: -8, order: 2 },
    factions: { press: -10, capital: 8 },
    flags: { leak: true, leakSource: 'su', truthLeak: true, suSacrificed: true },
  },
});

const DAY9_SUB_EFFECTS = Object.freeze({
  talks: {
    stats: { truth: 2 },
    factions: { talks: 12, capital: -5 },
    flags: { talksAccelerated: true },
  },
  qin: {
    stats: { order: 2 },
    factions: { garrison: 6 },
    flags: { qinKnows: true, qinFound: true },
  },
});

const DAY10_EFFECTS = Object.freeze({
  medicine: {
    stats: { trust: 6, order: -2, supply: -5 },
    factions: { workers: 2, garrison: -3 },
    flags: { medicineTaken: true, hospitalSaved: true },
  },
  ceasefire: {
    stats: { truth: 4, order: 2 },
    factions: { talks: 15, enemyGeneral: 5 },
    flags: { ceasefire: true, medicalTruce: true },
  },
  garrison: {
    stats: { trust: -4, order: 5 },
    factions: { garrison: 7 },
    flags: { garrisonAid: true },
  },
  evacuate: {
    stats: { trust: 3, order: -3, truth: 2 },
    factions: { workers: 2 },
    flags: { evacPrepared: true, hospitalEvacuated: true },
  },
});

const DAY10_EVAC_EFFECTS = Object.freeze({
  wounded: {
    stats: { trust: 3, order: -1 },
    factions: { garrison: 3 },
    flags: { evacWounded: true },
  },
  families: {
    stats: { trust: 5, order: -2 },
    factions: { workers: 5, garrison: -3 },
    flags: { evacFamilies: true },
  },
  empty: {
    stats: { truth: 3, order: 2 },
    factions: { press: 4, garrison: -4 },
    flags: { evacEmpty: true },
  },
});

const DAY11_EFFECTS = Object.freeze({
  hold: {
    stats: { order: 6, supply: -2 },
    factions: { garrison: 4, relief: 2 },
    flags: { pathHold: true },
  },
  autonomy: {
    stats: { order: -3, truth: 3 },
    factions: { talks: 10, enemyGeneral: 6, capital: -6 },
    flags: { pathAutonomy: true },
  },
  evac: {
    stats: { trust: 3, order: -2 },
    factions: { workers: 4 },
    flags: { pathEvac: true, evacPrepared: true },
  },
  truth: {
    stats: { truth: 8, order: -3 },
    factions: { press: 8, capital: -5 },
    flags: { pathTruth: true },
  },
});

const DAY11_PREP_EFFECTS = Object.freeze({
  hold: {
    stockpile: { stats: { supply: 5, trust: -2 }, flags: { lastReserve: true } },
    fortify: { stats: { order: 4 }, factions: { garrison: 4 }, flags: { southFortified: true } },
  },
  autonomy: {
    guarantee: { stats: { truth: 3 }, factions: { talks: 6, capital: -3 }, flags: { termsGuaranteed: true } },
    annex: { stats: { order: 3, truth: -2 }, factions: { talks: -3 }, flags: { secretAnnex: true } },
  },
  evac: {
    schedule: { stats: { order: 4 }, factions: { workers: 4 }, flags: { railSchedule: true } },
    civilians: { stats: { trust: 5, order: -3 }, factions: { workers: -2 }, flags: { civiliansFirst: true } },
  },
  truth: {
    print: { stats: { truth: 5, order: -3 }, factions: { press: 5 }, flags: { fullPrint: true } },
    withhold: { stats: { order: 4, truth: -3 }, factions: { press: -3 }, flags: { namesWithheld: true } },
  },
});

const DAY12_EFFECTS = Object.freeze({
  hold: {
    mines: { stats: { order: 4 }, factions: { garrison: 4 }, flags: { tunnelBlocked: true, minesSet: true } },
    guide: { stats: { truth: 2 }, factions: { relief: 6 }, flags: { reliefGuided: true } },
    reserve: { stats: { supply: 4, trust: -2 }, flags: { reserveOpened: true } },
  },
  autonomy: {
    truce: { stats: { order: 4, truth: 2 }, factions: { talks: 8, enemyGeneral: 4 }, flags: { localTruce: true } },
    handover: { stats: { order: -4, truth: 4 }, factions: { council: 6, capital: -8 }, flags: { handoverReady: true } },
    terms: { stats: { truth: 5 }, factions: { talks: 8 }, flags: { luInPower: true, termsSigned: true } },
  },
  evac: {
    rail: { stats: { order: 3 }, factions: { workers: 6 }, flags: { railOpen: true, tunnelOpen: true } },
    tunnel: { stats: { order: -2 }, factions: { workers: 4, garrison: -2 }, flags: { tunnelOpen: true } },
    column: { stats: { trust: 5, order: -4 }, factions: { workers: -3 }, flags: { nightColumn: true } },
  },
  truth: {
    broadcast: { stats: { truth: 10, order: -4 }, factions: { press: 6, capital: -6 }, flags: { broadcastDay13: true, publicKnows: true } },
    press: { stats: { truth: 6, trust: 3 }, factions: { press: 8 }, flags: { finalPrint: true, publicKnows: true } },
    archive: { stats: { truth: 8, order: 2 }, factions: { press: 3, capital: -3 }, flags: { archiveWritten: true } },
  },
});

const DAY13_EFFECTS = Object.freeze({
  archive: { stats: { truth: 6, order: 2 }, flags: { archiveWritten: true } },
  burn: { stats: { truth: -8, order: 4 }, factions: { capital: 4 }, flags: { evidenceBurned: true } },
  call: { stats: { trust: 3 }, flags: { lastCall: true } },
  broadcast: { stats: { truth: 8, order: -4 }, factions: { press: 6 }, flags: { lastBroadcast: true, publicKnows: true } },
  nothing: { stats: { truth: -2, order: 1 }, flags: { didNothing: true } },
});

const DAY13_CALL_EFFECTS = Object.freeze({
  qin: { stats: { order: 2 }, factions: { garrison: 5 }, flags: { callQin: true } },
  han: { stats: { truth: -2 }, factions: { capital: 4 }, flags: { callHan: true } },
  su: { stats: { truth: 5 }, factions: { press: 6 }, flags: { callSu: true } },
});

const DAY14_EFFECTS = Object.freeze({
  truth: { stats: { truth: 5, order: -2 }, factions: { press: 4 }, flags: { finalEdition: 'truth' } },
  iron: { stats: { order: 4, truth: -4 }, factions: { capital: 3 }, flags: { finalEdition: 'iron' } },
  blank: { stats: { truth: -2, order: 2 }, flags: { finalEdition: 'blank' } },
});

export class GameState {
  constructor() {
    this.day = 1;
    this.stats = { trust: 50, order: 55, supply: 50, truth: 10 };
    this.factions = {
      garrison: 60,
      capital: 60,
      press: 50,
      workers: 45,
      council: 50,
      enemyGeneral: 60,
      enemyHardliner: 40,
      relief: 15,
      talks: 0,
    };
    this.foodDays = 10;
    this.coalDays = 14;
    this.ammoDays = 12;
    /** 每面敌军最近距离（km）。null 表示该方向暂时没有敌军情报。 */
    this.threat = { south: 6, north: null, east: null, west: null };
    /** 东缘彩蛋进度 0–4：第 3/6/10/12 天各一次。 */
    this.eastSeed = 0;
    this.choices = {
      opening: null,
      ration: null,
      coal: null,
      defense: null,
      day4: null,
      day4Main: null,
      day4Sub: null,
      coal5: null,
      press: null,
      day6: null,
      messenger6: null,
      day7: null,
      day8Main: null,
      day8Tell: null,
      day9: null,
      day9Sub: null,
      day10: null,
      day10Evac: null,
      day11: null,
      day11Prep: null,
      day12: null,
      day13: null,
      day13Call: null,
      day14: null,
      /** 关键事件：`eventId:beatId -> optionId`。只给剧情/显示读。 */
      keyEvents: {},
    };
    this.flags = {};
    /**
     * 第 1–14 天的物资分配记录。
     * @type {Record<number, {
     *   input: Record<string, { food: number, coal: number, ammo: number }>,
     *   effective: Record<string, { food: number, coal: number, ammo: number }>,
     *   ledgerPublic: boolean,
     *   result: ReturnType<typeof evaluateAllocation>,
     * }>}
     */
    this.allocations = {};
    /** 每天在桌上翻过哪些道具：day -> { propId: true }。 */
    this.deskSeen = {};
    /** 累计短缺天数/份额，只用来给哗变风险加一道真实压力。 */
    this.allocationTotals = {
      days: 0,
      hospitalShortDays: 0,
      streetsShortDays: 0,
      frontShortDays: 0,
      cityShortDays: 0,
      hospitalShortUnits: 0,
      streetsShortUnits: 0,
      frontShortUnits: 0,
      cityShortUnits: 0,
      /** 真正被放到最后的次数：前线拿到 0 份弹 / 街道拿到 0 份粮。 */
      frontStarvedDays: 0,
      streetsStarvedDays: 0,
    };
    /** 第 11 天选定的路线：hold / autonomy / evac / truth。 */
    this.path = null;
    /** 结局结算后的 id；只在最后一天写入。 */
    this.ending = null;
  }

  /** 围城第几天（游戏第 1 天 = 围城第 17 天）。 */
  get siegeDay() {
    return 16 + this.day;
  }

  /** 距解冻几天（游戏第 1 天 = 14；第 14 天日终解冻）。 */
  get daysToThaw() {
    return 15 - this.day;
  }

  /**
   * 日终结算：进入下一天，粮/煤/弹各消耗 1 天。
   * 先加 day，再扣资源；资源不能为负。第 14 天是最后一天，不再推进。
   */
  advanceDay() {
    if (this.day >= 14) return this.day;
    this.day += 1;
    this.foodDays = Math.max(0, this.foodDays - 1);
    this.coalDays = Math.max(0, this.coalDays - 1);
    this.ammoDays = Math.max(0, this.ammoDays - 1);
    // 第 6 天：北隧道自动在修；南门白旗已经出现（不是玩家选择）。
    if (this.day === 6) {
      this.flags.tunnelRepairing = true;
      this.flags.whiteFlagSeen = true;
    }
    return this.day;
  }

  /** @param {string | null | undefined} id */
  applyOpeningChoice(id) {
    if (this.choices.opening) return this.choices.opening;
    const choice = id === 'hope' || id === 'partial' || id === 'silent' ? id : 'partial';
    this.choices.opening = choice;
    this.#apply(OPENING_EFFECTS[choice]);
    return choice;
  }

  /** 只读预览用：配给/煤的效果表，UI 不自己写数值。 */
  rationEffect(id) {
    return RATION_EFFECTS[id] ?? null;
  }

  coalEffect(id) {
    return COAL_EFFECTS[id] ?? null;
  }

  /** @param {string} id */
  applyRationChoice(id) {
    if (this.choices.ration) return this.choices.ration;
    const choice = id in RATION_EFFECTS ? id : 'adjust';
    this.choices.ration = choice;
    this.#apply(RATION_EFFECTS[choice]);
    return choice;
  }

  /** @param {string} id */
  applyCoalChoice(id) {
    if (this.choices.coal) return this.choices.coal;
    const choice = id in COAL_EFFECTS ? id : 'hospital';
    this.choices.coal = choice;
    this.#apply(COAL_EFFECTS[choice]);
    return choice;
  }

  /**
   * 第 3 天沙盘防守。反击是否成功在结算前判定：
   * 守军 >=55 且弹药 >=8 天，才压得住南境的反扑。
   * @param {string} id
   * @returns {{ choice: string, counterWon: boolean | null }}
   */
  applyDefenseChoice(id) {
    if (this.choices.defense) {
      return { choice: this.choices.defense, counterWon: this.flags.counterWon ?? null };
    }
    const choice = id in DEFENSE_EFFECTS ? id : 'hold';
    const effect = DEFENSE_EFFECTS[choice];
    const counterWon = choice === 'counter' ? this.factions.garrison >= 55 && this.ammoDays >= 8 : null;

    this.choices.defense = choice;
    this.#apply(effect);
    this.ammoDays = clamp(this.ammoDays + effect.ammo, 0, 99);
    this.threat.south = clamp((this.threat.south ?? 0) + effect.threat, 0, 15);
    this.flags.reserveUsed = effect.reserveUsed;
    this.flags.counterWon = counterWon;
    if (counterWon === false) {
      this.#apply(COUNTER_FAIL);
      this.threat.south = clamp(this.threat.south + COUNTER_FAIL.threat, 0, 15);
      this.flags.counterFailed = true;
    }
    return { choice, counterWon };
  }

  /** 今天四地区能领到的份额；UI 不自己算。 */
  allocationIssue() {
    return dailyIssue(this);
  }

  /** @param {number} [day] */
  allocationForDay(day = this.day) {
    return this.allocations[day]?.result ?? null;
  }

  /** @param {number} [day] */
  deskSeenFor(day = this.day) {
    return { ...(this.deskSeen[day] ?? {}) };
  }

  /** @param {string} id @param {number} [day] */
  markDeskSeen(id, day = this.day) {
    this.deskSeen[day] ??= {};
    this.deskSeen[day][id] = true;
    return this.deskSeen[day];
  }

  /** 最近一次分配（日结/夜间回执用）。 */
  lastAllocation() {
    const days = Object.keys(this.allocations).map(Number).sort((a, b) => b - a);
    return days.length ? this.allocations[days[0]]?.result ?? null : null;
  }

  /**
   * 第 1–14 天每天一次：把当天份额分给四个地区。
   * 重复调用返回第一次的结果，不重复结算。
   * @param {Record<string, { food?: number, coal?: number, ammo?: number }>} draft
   * @param {boolean} [ledgerPublic]
   * @returns {ReturnType<typeof evaluateAllocation>}
   */
  applyAllocation(draft, ledgerPublic = true) {
    const existing = this.allocations[this.day];
    if (existing) return existing.result;

    const result = evaluateAllocation(this, draft, ledgerPublic);
    this.#apply({ stats: result.stats, factions: result.factions, flags: result.flags });

    // 旧的“配给令 / 煤调拨”不再单独问，但情报回响和旧文案还要读这两个字段。
    // 公布实数 = 旧配给令的 truth；内部掌握 = adjust。煤去向按最大的一份推。
    this.choices.ration = result.ledgerPublic ? 'truth' : 'adjust';
    const coalChoice = coalChoiceFromDraft(result.effective);
    this.choices.coal = coalChoice;
    if (this.day === 5) this.choices.coal5 = coalChoice;

    this.allocations[this.day] = {
      input: result.input,
      effective: result.effective,
      ledgerPublic: result.ledgerPublic,
      result,
    };

    const totals = this.allocationTotals;
    const beforeRisk = this.coupRisk();
    totals.days += 1;
    for (const region of result.regions) {
      if (region.short <= 0) continue;
      const key = `${region.id}ShortDays`;
      const unitKey = `${region.id}ShortUnits`;
      if (key in totals) totals[key] += 1;
      if (unitKey in totals) totals[unitKey] += region.short;
    }
    // 哗变风险只在“有弹却一份不给前线 / 有粮却一份不给街道”时累加；
    // 库存见底导致的不可避免短缺不算玩家偏心。
    if (result.issue.ammo > 0 && result.byId.front.alloc.ammo === 0) totals.frontStarvedDays += 1;
    if (result.issue.food > 0 && result.byId.streets.alloc.food === 0) totals.streetsStarvedDays += 1;
    result.coupRiskAdded = this.coupRisk() - beforeRisk;
    return result;
  }

  /** 第 5 天的第二次煤分配；与第 2 天的 choices.coal 分开记。 */
  applyCoal5Choice(id) {
    if (this.choices.coal5) return this.choices.coal5;
    const choice = id in COAL_EFFECTS ? id : 'hospital';
    this.choices.coal5 = choice;
    this.#apply(COAL_EFFECTS[choice]);
    return choice;
  }

  /** 第 5 天印刷间社论；可选，不计入头版日。 */
  applyPressChoice(id) {
    if (this.choices.press) return this.choices.press;
    const choice = id in PRESS_EFFECTS ? id : 'official';
    this.choices.press = choice;
    this.#apply(PRESS_EFFECTS[choice]);
    return choice;
  }

  /**
   * 第 4 天：抢粮/传单处置。登报会多一层子选择。
   * @param {'suppress'|'requisition'|'publish'} main
   * @param {'debunk'|'original'|'investigate'|null} sub
   * @returns {string}
   */
  applyDay4Choice(main, sub = null) {
    if (this.choices.day4) return this.choices.day4;
    const id = main === 'publish' ? `publish-${sub ?? 'investigate'}` : main;
    const effect = id === 'publish-debunk'
      ? (DAY4_DEBUNK_VARIANTS[this.choices.opening] ?? DAY4_EFFECTS[id])
      : (DAY4_EFFECTS[id] ?? DAY4_EFFECTS['publish-investigate']);
    this.choices.day4 = id;
    this.choices.day4Main = main;
    this.choices.day4Sub = main === 'publish' ? (sub ?? 'investigate') : null;
    this.#apply(effect);
    if (effect.offerRumor) this.flags.offerRumor = true;
    return id;
  }

  /**
   * 每日情报夹里的特殊事件小选择。每天只记一次，重复调用返回第一次的选择。
   * 效果只从 `intel.js` 的 results[id].effect 取；未知选项不记录、不生效。
   * @param {number} day
   * @param {string} id
   * @returns {string | null}
   */
  applyMicroChoice(day, id) {
    const key = `micro${day}`;
    const choices = /** @type {Record<string, string | null>} */ (this.choices);
    if (choices[key]) return choices[key];
    const special = INTEL_BY_DAY[day]?.special;
    const known = special?.options?.some((option) => option.id === id);
    if (!known) return null;
    choices[key] = id;
    const effect = special.results?.[id]?.effect;
    if (effect) this.#apply(effect);
    return id;
  }

  /** 第 6 天主选择：援军/谈判/交给韩廷/两边。 */
  applyDay6Choice(id) {
    if (this.choices.day6) return this.choices.day6;
    const choice = id in DAY6_EFFECTS ? id : 'relief';
    this.choices.day6 = choice;
    this.#apply(DAY6_EFFECTS[choice]);
    // 白旗已经看见；北隧道从第 6 天起自动在修。
    this.flags.whiteFlagSeen = true;
    this.flags.tunnelRepairing = true;
    return choice;
  }

  /** 第 6 天信使处置：放/关/杀。 */
  applyMessengerChoice(id) {
    if (this.choices.messenger6) return this.choices.messenger6;
    const choice = id in MESSENGER_EFFECTS ? id : 'detain';
    this.choices.messenger6 = choice;
    this.#apply(MESSENGER_EFFECTS[choice]);
    this.flags.whiteFlagSeen = true;
    return choice;
  }

  /** 第 7 天头版：真相/城防如铁/折中。 */
  applyDay7Choice(id) {
    if (this.choices.day7) return this.choices.day7;
    const choice = id in DAY7_EFFECTS ? id : 'fold';
    this.choices.day7 = choice;
    this.flags.publicHeadline = choice;
    this.#apply(DAY7_EFFECTS[choice]);
    return choice;
  }

  /** 第 8 天正式条件：正式谈/公开拒绝/逼首都。 */
  applyDay8Choice(id) {
    if (this.choices.day8Main) return this.choices.day8Main;
    const choice = id in DAY8_EFFECTS ? id : 'negotiate';
    this.choices.day8Main = choice;
    // 正式条件已经送到桌上；无论怎么选，offerFormal 都成立。
    this.flags.offerFormal = true;
    this.#apply(DAY8_EFFECTS[choice]);
    return choice;
  }

  /** 第 8 天“告诉谁”：秦/韩/苏/都告诉/都不告诉。 */
  applyTellChoice(id) {
    if (this.choices.day8Tell) return this.choices.day8Tell;
    const choice = id in TELL_EFFECTS ? id : 'none';
    this.choices.day8Tell = choice;
    this.#apply(TELL_EFFECTS[choice]);
    return choice;
  }

  /** 第 9 天：公开/否认/牺牲苏敏。泄露已经发生，这里选的是怎么接。 */
  applyDay9Choice(id) {
    if (this.choices.day9) return this.choices.day9;
    const choice = id in DAY9_EFFECTS ? id : 'deny';
    this.choices.day9 = choice;
    this.#apply(DAY9_EFFECTS[choice]);
    return choice;
  }

  /** 第 9 天后续：加速谈判 / 去找秦戍。 */
  applyDay9SubChoice(id) {
    if (this.choices.day9Sub) return this.choices.day9Sub;
    const choice = id in DAY9_SUB_EFFECTS ? id : 'talks';
    this.choices.day9Sub = choice;
    this.#apply(DAY9_SUB_EFFECTS[choice]);
    return choice;
  }

  /** 第 10 天：医院地板上的四选一。 */
  applyDay10Choice(id) {
    if (this.choices.day10) return this.choices.day10;
    const choice = id in DAY10_EFFECTS ? id : 'medicine';
    this.choices.day10 = choice;
    this.#apply(DAY10_EFFECTS[choice]);
    return choice;
  }

  /** 第 10 天疏散顺序；只有选择疏散医院时才会问。 */
  applyDay10EvacChoice(id) {
    if (this.choices.day10Evac) return this.choices.day10Evac;
    const choice = id in DAY10_EVAC_EFFECTS ? id : 'wounded';
    this.choices.day10Evac = choice;
    this.#apply(DAY10_EVAC_EFFECTS[choice]);
    return choice;
  }

  /**
   * 第 11 天路线。不可用的路线不会被记录；全部不可用时退回守城。
   * 守城永远可用，因此不会出现无路可走。
   */
  applyDay11Choice(id) {
    if (this.choices.day11) return this.choices.day11;
    const availability = this.routeAvailability();
    const choice = availability[id]?.ok ? id : 'hold';
    this.choices.day11 = choice;
    this.path = choice;
    this.#apply(DAY11_EFFECTS[choice]);
    return choice;
  }

  /** 第 11 天路线配套动作；每条路两项，选一项。 */
  applyDay11Prep(id) {
    if (this.choices.day11Prep) return this.choices.day11Prep;
    const options = DAY11_PREP_EFFECTS[this.path] ?? DAY11_PREP_EFFECTS.hold;
    const choice = id in options ? id : Object.keys(options)[0];
    this.choices.day11Prep = choice;
    this.#apply(options[choice]);
    return choice;
  }

  /** 第 12 天：每条路线自己的最后动作。 */
  applyDay12Choice(id) {
    if (this.choices.day12) return this.choices.day12;
    const options = DAY12_EFFECTS[this.path] ?? DAY12_EFFECTS.hold;
    const choice = id in options ? id : Object.keys(options)[0];
    this.choices.day12 = choice;
    this.#apply(options[choice]);
    // 自治线只有在已经积累足够谈判筹码时，才能让陆廷芳压住主战派。
    if (this.path === 'autonomy' && choice === 'terms') {
      this.flags.luInPower = this.factions.talks >= 35 && this.factions.enemyGeneral >= 40;
    }
    return choice;
  }

  /** 第 13 天：最后一夜做什么。 */
  applyDay13Choice(id) {
    if (this.choices.day13) return this.choices.day13;
    const choice = id in DAY13_EFFECTS ? id : 'nothing';
    this.choices.day13 = choice;
    this.#apply(DAY13_EFFECTS[choice]);
    return choice;
  }

  /** 第 13 天：如果打电话，打给谁。 */
  applyDay13Call(id) {
    if (this.choices.day13Call) return this.choices.day13Call;
    const choice = id in DAY13_CALL_EFFECTS ? id : 'qin';
    this.choices.day13Call = choice;
    this.#apply(DAY13_CALL_EFFECTS[choice]);
    return choice;
  }

  /** 第 14 天：最后一份头版。只影响结局文本和最后一点数值。 */
  applyDay14Choice(id) {
    if (this.choices.day14) return this.choices.day14;
    const choice = id in DAY14_EFFECTS ? id : 'blank';
    this.choices.day14 = choice;
    this.#apply(DAY14_EFFECTS[choice]);
    return choice;
  }

  /**
   * 第 11 天路线解锁条件。只由第 9–11 天前的状态决定。
   * 返回每一条路的 ok / reason，界面直接显示，不隐藏判定。
   */
  routeAvailability() {
    const f = this.flags;
    const hold = {
      ok: true,
      reason: '守军还在城里。守城永远是一条路。',
    };
    const autonomy = {
      ok: !!(f.offerFormal && this.factions.enemyGeneral >= 40 && this.factions.talks >= 15),
      reason: f.offerFormal
        ? `谈判 ${this.factions.talks} / 敌方主和 ${this.factions.enemyGeneral}（需 15 / 40）`
        : '还没有正式条件，接不上敌方的线。',
    };
    const evac = {
      ok: this.factions.workers >= 35 && !!(f.tunnelRepairing || f.ceasefire || f.tunnelOpen),
      reason: this.factions.workers >= 35
        ? (f.tunnelRepairing || f.ceasefire || f.tunnelOpen ? '隧道或停火至少有一条能用。' : '没有隧道，也没有停火。')
        : `工人 ${this.factions.workers}（需 35）`,
    };
    const truth = {
      ok: this.factions.press >= 30 && this.stats.truth >= 30,
      reason: `报馆 ${this.factions.press} / 真相 ${this.stats.truth}（需 30 / 30）`,
    };
    return { hold, autonomy, evac, truth };
  }

  /** 哗变风险 0–5；结局判定的第一道闸。 */
  coupRisk() {
    const f = this.flags;
    let risk = 0;
    if (this.factions.garrison < 30) risk += 1;
    if (this.factions.capital < 30) risk += 1;
    if (f.qinKnows && this.path && this.path !== 'hold' && this.factions.garrison < 50) risk += 1;
    if (f.hanKnows && this.factions.capital < 50) risk += 1;
    if (this.stats.order < 30) risk += 1;
    // 物资分配不是背景数字：连续把前线/街道放到最后，哗变风险会自己长出来。
    if (this.allocationTotals?.frontStarvedDays >= 4) risk += 1;
    if (this.allocationTotals?.streetsStarvedDays >= 5) risk += 1;
    return Math.min(5, risk);
  }

  /** 守城线成功：援军真的到，且城没有先从里面散掉。 */
  reliefSucceeded() {
    return this.path === 'hold'
      && this.factions.relief >= 60
      && this.factions.garrison >= 50
      && this.stats.order >= 40
      && this.stats.supply >= 30
      && this.coupRisk() < 2;
  }

  /**
   * 结局结算。顺序固定：
   * 哗变 → 头版/真相 → 自治 → 撤离/空城 → 守住 → 东缘 → 沉默。
   * 只读状态，不改数值。
   * @returns {'mutiny'|'truth'|'autonomy'|'evac'|'hold'|'east'|'silence'}
   */
  endingResult() {
    if (this.coupRisk() >= 2) return 'mutiny';
    if (this.path === 'truth'
      && this.stats.truth >= 60
      && this.factions.press >= 40
      && (this.flags.publicKnows || this.flags.broadcastDay13
        || this.flags.finalPrint || this.flags.finalEdition === 'truth')
      && this.stats.order >= 25) return 'truth';
    if (this.path === 'autonomy'
      && this.factions.talks >= 50
      && this.factions.enemyGeneral >= 45
      && this.flags.luInPower
      && this.stats.order >= 30
      && this.stats.trust >= 30) return 'autonomy';
    if (this.path === 'evac'
      && this.flags.evacPrepared
      && this.factions.workers >= 50
      && (this.flags.tunnelOpen || this.flags.ceasefire)
      && this.stats.order >= 25
      && this.stats.trust >= 25) return 'evac';
    if (this.path === 'hold' && this.reliefSucceeded()) return 'hold';
    if ((this.path === 'hold' || this.path === 'evac')
      && !this.reliefSucceeded()
      && this.eastSeed >= 3
      && this.stats.trust >= 30
      && this.stats.order >= 25) return 'east';
    return 'silence';
  }

  /** 结算并写入 ending；重复调用返回第一次结果。 */
  settleEnding() {
    if (this.ending) return this.ending;
    this.ending = this.endingResult();
    return this.ending;
  }

  /**
   * 关键事件的单拍选择。事件/拍/选项都必须存在，否则不记录、不生效。
   * 同一拍重复调用返回第一次的选择，不重复结算。
   * @param {string} eventId
   * @param {string} beatId
   * @param {string} optionId
   * @returns {string | null}
   */
  applyKeyChoice(eventId, beatId, optionId) {
    const key = `${eventId}:${beatId}`;
    if (this.choices.keyEvents[key]) return this.choices.keyEvents[key];
    const effect = KEY_EFFECTS[eventId]?.[beatId]?.[optionId];
    if (!effect) return null;
    this.choices.keyEvents[key] = optionId;
    this.#apply(effect);
    return optionId;
  }

  /**
   * 只读查询某一拍已经落下的选择。
   * @param {string} eventId
   * @param {string} beatId
   * @returns {string | null}
   */
  keyChoice(eventId, beatId) {
    return this.choices.keyEvents[`${eventId}:${beatId}`] ?? null;
  }

  /**
   * 谁知道核心秘密，以及公众知道多少。只读派生，供简报/线索板/夜间文本显示。
   * 不参与路线或结局判定；不新增任何状态。
   */
  knowledge() {
    const publicLevel = this.flags.publicKnows || this.flags.publicHeadline === 'truth'
      ? 2
      : this.flags.publicHeadline === 'fold' || this.flags.publicRefusal
        ? 1
        : 0;
    return Object.freeze({
      qin: !!this.flags.qinKnows,
      han: !!this.flags.hanKnows,
      su: !!this.flags.pressKnows,
      lu: !!(this.flags.whiteFlagSeen || this.flags.talksOpen || this.flags.talksSecret || this.flags.offerFormal),
      wei: !!(this.flags.talksSecret || this.flags.talksOpen),
      publicLevel,
    });
  }

  /** 简报/线索板用的一行知情者文本；只读，不参与任何判定。 */
  knowledgeLine() {
    const k = this.knowledge();
    const names = [];
    if (k.qin) names.push('秦戍');
    if (k.han) names.push('韩廷');
    if (k.su) names.push('苏敏');
    const publicText = ['不知情', '只听到传闻', '已经公开'][k.publicLevel] ?? '不知情';
    return `知情：${names.length ? names.join('、') : '无'}；公众：${publicText}`;
  }

  /**
   * 东缘彩蛋：只前进不倒退，也不因重复点击叠加。
   * @param {number} step 第 3/6/10/12 天各传 1/2/3/4
   */
  seedEast(step = 1) {
    const next = Math.max(1, Math.min(4, Math.round(step)));
    this.eastSeed = Math.max(this.eastSeed, next);
    return this.eastSeed;
  }

  /** @param {{ stats?: Record<string, number>, factions?: Record<string, number>, food?: number, coal?: number }} effect */
  #apply(effect) {
    for (const [key, delta] of Object.entries(effect.stats ?? {})) {
      if (key in this.stats) this.stats[key] = clamp(this.stats[key] + delta);
    }
    for (const [key, delta] of Object.entries(effect.factions ?? {})) {
      if (key in this.factions) this.factions[key] = clamp(this.factions[key] + delta);
    }
    if (typeof effect.food === 'number') this.foodDays = clamp(this.foodDays + effect.food, 0, 99);
    if (typeof effect.coal === 'number') this.coalDays = clamp(this.coalDays + effect.coal, 0, 99);
    for (const [key, value] of Object.entries(effect.flags ?? {})) {
      this.flags[key] = value;
    }
  }

  snapshot() {
    return {
      day: this.day,
      siegeDay: this.siegeDay,
      daysToThaw: this.daysToThaw,
      stats: { ...this.stats },
      factions: { ...this.factions },
      foodDays: this.foodDays,
      coalDays: this.coalDays,
      ammoDays: this.ammoDays,
      threat: { ...this.threat },
      eastSeed: this.eastSeed,
      path: this.path,
      ending: this.ending,
      choices: { ...this.choices },
      flags: { ...this.flags },
      allocations: this.allocations,
      deskSeen: JSON.parse(JSON.stringify(this.deskSeen)),
      allocationTotals: { ...this.allocationTotals },
      allocationIssue: this.allocationIssue(),
      knowledge: this.knowledge(),
    };
  }
}
