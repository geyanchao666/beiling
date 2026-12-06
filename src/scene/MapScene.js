// @ts-check

import { Scene } from './Scene.js';
import { drawSandTable } from '../art/SandTableArt.js';
import { NewsCard } from '../ui/NewsCard.js';
import { SiegeTimeline } from '../ui/SiegeTimeline.js';
import { ConsequenceShot } from '../ui/ConsequenceShot.js';
import { IntelFolder } from '../ui/IntelFolder.js';
import { DecisionSheet } from '../ui/DecisionSheet.js';
import { Subtitles } from '../ui/Subtitles.js';
import { SupplyMap } from '../ui/SupplyMap.js';
import { NEWS_BY_DAY } from '../data/news.js';
import { INTEL_BY_DAY } from '../data/intel.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

/** 预备队的三个落点（沙盘坐标）。 */
const DEFENSE_ZONES = [
  { id: 'south', x: 300, y: 195, label: '南门', tag: { x: 322, y: 184 }, tip: { x: 330, y: 228 } },
  { id: 'hold', x: 233, y: 141, label: '留城', tag: { x: 200, y: 106 }, tip: { x: 233, y: 104 } },
  { id: 'counter', x: 335, y: 218, label: '反击', tag: { x: 360, y: 198 }, tip: { x: 360, y: 232 } },
];
const RESERVE_START = { x: 233, y: 141 };
const EAST_EGG = { x: 438, y: 146, r: 10 };
const CONFIRM_BOX = { x: 384, y: 251, w: 88, h: 17 };
const TIMELINE_TAB = { x: 398, y: 252, w: 66, h: 15 };

const DEFENSE_LABELS = { south: '压南门', hold: '留在城里', counter: '出城反击' };

/** 确认后的两句话；反击按成败分叉。 */
const DEFENSE_LINES = {
  south: ['南门的火压下去了。', '预备队没了。后面的路，少一张牌。'],
  hold: ['南门又撑过一夜。', '预备队还在。'],
  counterWon: ['反击把南境推回去两公里。', '城里第一次听见欢呼。'],
  counterLost: ['反击撞上南境的预备队。', '南门更近了。'],
};

const DEFENSE_SUMMARY = {
  south: '预备队压上南门，南门稳住。',
  hold: '预备队留在城里，南门靠弹药撑住。',
  counterWon: '反击得手，南境后退。',
  counterLost: '反击失利，南门更近了。',
};

/**
 * 每回合开局自动进入的军情图。
 * 不提供“打开地图”按钮：它是当天第一个画面，看完点击/空格才进办公室。
 * 第 3 天切换为防守模式：把预备队旗拖到南门/留城/反击，确认后结算当天。
 */
export class MapScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   state: import('../game/GameState.js').GameState,
   *   consequenceImages?: Record<string, HTMLImageElement>,
   *   cinematicImages?: Record<string, HTMLImageElement>,
   *   supplyEnabled?: boolean,
   *   mode?: 'briefing' | 'defense',
   *   skipBriefing?: boolean,
   *   onContinue?: () => void,
   * }} opts
   */
  constructor({
    keyboard, pointer, audio, sfx, state,
    consequenceImages = {}, cinematicImages = {}, supplyEnabled = false,
    mode = 'briefing', skipBriefing = false, onContinue = () => {},
  }) {
    super('MapScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.state = state;
    this.mode = mode;
    this.skipBriefing = skipBriefing;
    this.onContinue = onContinue;
    this.consequenceImages = consequenceImages;
    this.cinematicImages = cinematicImages;
    this.supplyEnabled = supplyEnabled;
    this.supplyDone = Boolean(state.allocations?.[state.day]);
    this.supply = new SupplyMap();
    this.news = new NewsCard();
    this.timeline = new SiegeTimeline();
    this.consequence = new ConsequenceShot();
    this.intel = new IntelFolder();
    this.sheet = new DecisionSheet();
    this.subtitles = new Subtitles({
      onBlip: (who) => {
        const freq = who === '电话' ? 470 : who === '战报' ? 560 : 640;
        this.audio.blip(freq, 0.018);
      },
    });
    /** @type {string[]} */
    this.consequenceRest = [];

    /** @type {'reveal'|'news'|'intel'|'ready'|'supply'|'defense'|'aftermath'|'specialIntro'|'special'|'specialAfter'|'night'|'dayEnd'} */
    this.phase = 'reveal';
    this.t = 0;
    this.phaseT = 0;
    this.continued = false;

    /** @type {'south'|'hold'|'counter'|null} */
    this.selected = null;
    this.dragging = false;
    this.dragPos = { x: RESERVE_START.x, y: RESERVE_START.y };
    this.hover = '';
    this.eastFoundT = 0;
    this.defenseT = 0;

    /** @type {{ choice: string, counterWon: boolean | null } | null} */
    this.defenseResult = null;
    /** @type {string[]} */
    this.aftermath = [];
    this.aftermathIndex = 0;

    this.endedDay = state.day;
    this.endedFoodDays = state.foodDays;
    this.endedCoalDays = state.coalDays;
    this.endedAmmoDays = state.ammoDays;

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.phase = 'reveal';
    this.phaseT = 0;
    this.t = 0;
    this.continued = false;
    this.selected = null;
    this.dragging = false;
    this.dragPos = { x: RESERVE_START.x, y: RESERVE_START.y };
    this.hover = '';
    this.eastFoundT = 0;
    this.defenseT = 0;
    this.defenseResult = null;
    this.aftermath = [];
    this.aftermathIndex = 0;
    this.supplyDone = Boolean(this.state.allocations?.[this.state.day]);
    this.supply.visible = false;
    this.consequence.close();
    this.consequenceRest = [];
    this.sfx.paper();
    this.sfx.startAmbient();
    this.news.close();
    this.timeline.close();
    this.intel.visible = false;
    this.intel.onDone = null;
    this.sheet.visible = false;
    this.sheet.onPick = null;
    this.subtitles.visible = false;
    this.subtitles.onDone = null;
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.primary()),
      this.keyboard.onPress('Enter', () => this.primary()),
      this.keyboard.onPress('KeyE', () => this.primary()),
      this.keyboard.onPress('Digit1', () => this.selectZone(0)),
      this.keyboard.onPress('Digit2', () => this.selectZone(1)),
      this.keyboard.onPress('Digit3', () => this.selectZone(2)),
      this.keyboard.onPress('KeyR', () => this.restart()),
      this.keyboard.onPress('Escape', () => this.escape()),
      this.keyboard.onPress('ArrowLeft', () => this.stepTimeline(-1)),
      this.keyboard.onPress('ArrowRight', () => this.stepTimeline(1)),
      this.pointer.onClick((p) => this.click(p)),
      this.pointer.onMove((p) => this.move(p)),
      this.pointer.onUp((p) => this.up(p)),
    );
  }

  onExit() {
    for (const off of this.unsubs) off();
    this.unsubs = [];
    this.news.close();
    this.timeline.close();
    this.supply.visible = false;
    this.sfx.stopAmbient();
  }

  /** @param {number} dt */
  update(dt) {
    this.t += dt;
    this.phaseT += dt;
    this.news.update(dt);
    this.intel.update(dt);
    this.sheet.update(dt);
    this.subtitles.update(dt);
    this.timeline.update(dt);
    this.consequence.update(dt);
    this.supply.update(dt);
    if (this.phase === 'defense') this.defenseT += dt;
    if (this.eastFoundT > 0) this.eastFoundT = Math.max(0, this.eastFoundT - dt);

    if (this.phase === 'reveal' && this.phaseT >= 0.55) {
      if (this.mode === 'defense') {
        if (this.skipBriefing) this.enterDefense();
        else this.beginDefense();
      } else {
        this.phase = 'ready';
        this.phaseT = 0;
      }
    }
  }

  /** 防守日开头先看晨报（第 3 天 Beat 1），再进沙盘。 */
  beginDefense() {
    if (this.phase !== 'reveal') return;
    const data = NEWS_BY_DAY[this.state.day];
    if (!data) {
      this.enterDefense();
      return;
    }
    this.phase = 'news';
    this.phaseT = 0;
    this.sfx.paper();
    this.news.open({
      day: this.state.day,
      edition: 1,
      opening: this.state.choices.opening,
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
    this.enterDefense();
  }

  /** 沙盘之前读当天情报夹；第 3 天把配给与煤两笔回响并成一张便条。 */
  openIntel() {
    const data = INTEL_BY_DAY[this.state.day];
    if (!data) {
      this.enterDefense();
      return;
    }
    const echoLines = [];
    for (const echo of data.echoes ?? []) {
      let key = null;
      if (echo.from === 'ration') key = this.state.choices.ration;
      else if (echo.from === 'coal') key = this.state.choices.coal;
      else if (echo.from === 'opening') key = this.state.choices.opening;
      else if (echo.from === 'defense') key = this.state.choices.defense;
      const branch = echo.lines?.[key] ?? Object.values(echo.lines ?? {})[0] ?? [];
      if (branch[0]) echoLines.push(branch[0]);
      if (echoLines.length >= 2) break;
    }
    this.phase = 'intel';
    this.phaseT = 0;
    this.sfx.paper();
    this.intel.open({
      day: this.state.day,
      data,
      images: this.consequenceImages,
      echoLines,
      echoLabel: '昨天的两笔账',
      onDone: () => this.enterDefense(),
    });
  }

  openTimeline() {
    this.timeline.open({ currentSiege: this.state.siegeDay });
    this.sfx.paper();
  }

  closeTimeline() {
    if (!this.timeline.visible || !this.timeline.ready()) return;
    this.timeline.close();
    this.state.flags.timelineSeen = true;
    this.sfx.paper();
  }

  escape() {
    if (this.supply.visible) {
      this.supply.escape();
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

  /** @param {number} delta */
  stepTimeline(delta) {
    if (this.timeline.visible) this.timeline.step(delta);
  }

  /**
   * 进入防守前先摊开桌面城图，把当天物资分下去；分完再响秦戍的电话。
   * 已经分配过（例如重进场景）就直接进防守。
   */
  enterDefense() {
    if (this.phase === 'defense' || this.phase === 'supply') return;
    if (this.supplyEnabled && !this.supplyDone) {
      this.openSupply(() => this.#beginDefense());
      return;
    }
    this.#beginDefense();
  }

  /** 秦戍的电话先响一声，沙盘上的南门同时亮起。 */
  #beginDefense() {
    if (this.phase === 'defense') return;
    this.supply.visible = false;
    this.supplyDone = true;
    this.phase = 'defense';
    this.phaseT = 0;
    this.defenseT = 0;
    this.sfx.ring();
  }

  /**
   * 打开桌面城图。已经签发过就直接回调，不重复结算。
   * @param {() => void} onDone
   */
  openSupply(onDone) {
    if (!this.supplyEnabled) {
      onDone();
      return;
    }
    if (this.state.allocations?.[this.state.day]) {
      this.supplyDone = true;
      onDone();
      return;
    }
    this.phase = 'supply';
    this.phaseT = 0;
    this.sfx.paper();
    this.supply.open({
      day: this.state.day,
      state: this.state,
      images: { ...this.cinematicImages, ...this.consequenceImages },
      onDone: () => {
        this.supplyDone = true;
        onDone();
      },
    });
  }

  /** @returns {boolean} */
  primary() {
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
    if (
      this.subtitles.visible
      && (this.phase === 'specialIntro' || this.phase === 'specialAfter' || this.phase === 'night')
    ) {
      this.subtitles.advance();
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
    if (this.phase === 'news') {
      this.closeNews();
      return true;
    }
    if (this.phase === 'reveal') {
      if (this.mode === 'defense') this.beginDefense();
      else {
        this.phase = 'ready';
        this.phaseT = 0;
      }
      return true;
    }
    if (this.phase === 'ready') {
      if (this.supplyEnabled && !this.supplyDone) {
        this.openSupply(() => {
          this.phase = 'ready';
          this.phaseT = 0;
        });
        return true;
      }
      return this.continueToDay();
    }
    if (this.phase === 'defense') {
      if (this.selected) return this.confirmDefense();
      return false;
    }
    if (this.phase === 'aftermath') return this.advanceAftermath();
    if (this.phase === 'dayEnd') return this.continueDayEnd();
    return false;
  }

  /** @returns {boolean} */
  advance() {
    return this.primary();
  }

  /**
   * 用微任务推迟换场，避免同一次点击被新场景重复处理。
   * @returns {boolean}
   */
  continueToDay() {
    if (this.mode !== 'briefing' || this.continued) return false;
    this.continued = true;
    queueMicrotask(() => this.onContinue());
    return true;
  }

  /** 防守日结束：日结卡停留半秒后进入下一天（第 4 天）。 */
  continueDayEnd() {
    if (this.phase !== 'dayEnd' || this.continued || this.phaseT < 0.5) return false;
    this.continued = true;
    queueMicrotask(() => this.onContinue());
    return true;
  }

  /** @param {{ x: number, y: number }} p */
  click(p) {
    if (this.supply.visible) {
      this.supply.click(p.x, p.y);
      return;
    }
    if (this.intel.visible) {
      const what = this.intel.click(p.x, p.y);
      if (what !== 'none') this.sfx.paper();
      return;
    }
    if (this.sheet.visible) {
      if (this.sheet.clickAt(p.x, p.y)) this.sfx.click(640);
      return;
    }
    if (
      this.subtitles.visible
      && (this.phase === 'specialIntro' || this.phase === 'specialAfter' || this.phase === 'night')
    ) {
      this.subtitles.advance();
      return;
    }
    if (this.timeline.visible) {
      if (this.timeline.clickAt(p.x, p.y) === 'close') this.closeTimeline();
      return;
    }
    if (this.consequence.visible) {
      this.closeConsequence();
      return;
    }
    if (this.phase === 'news') {
      if (this.news.hitTest(p.x, p.y) === 'timeline') {
        this.openTimeline();
        return;
      }
      this.closeNews();
      return;
    }
    if (this.phase === 'ready' && this.mode === 'briefing' && this.inBox(p, TIMELINE_TAB)) {
      this.openTimeline();
      return;
    }
    if (this.phase === 'reveal' || this.phase === 'ready') {
      this.primary();
      return;
    }
    if (this.phase === 'defense') this.defenseClick(p);
    else if (this.phase === 'aftermath') this.advanceAftermath();
    else if (this.phase === 'dayEnd') this.continueDayEnd();
  }

  /** @param {{ x: number, y: number }} p */
  move(p) {
    if (this.supply.visible) {
      this.supply.move(p.x, p.y);
      return;
    }
    if (this.intel.visible) {
      this.intel.setHover(p.x, p.y);
      return;
    }
    if (this.sheet.visible) {
      this.sheet.setHover(p.x, p.y);
      return;
    }
    if (this.phase !== 'defense') return;
    this.hover = '';
    if (this.nearEast(p)) this.hover = 'east';
    else if (this.zoneAt(p)) this.hover = this.zoneAt(p).id;
    else if (this.nearToken(p)) this.hover = 'reserve';
    if (this.dragging) this.dragPos = { x: p.x, y: p.y };
  }

  /** @param {{ x: number, y: number }} p */
  up(p) {
    if (!this.dragging) return;
    this.dragging = false;
    const zone = this.zoneAt(p);
    if (zone) this.select(zone.id);
  }

  /** @param {{ x: number, y: number }} p */
  defenseClick(p) {
    if (this.selected && this.inBox(p, CONFIRM_BOX)) {
      this.confirmDefense();
      return;
    }
    if (this.nearEast(p)) {
      this.state.seedEast(1);
      this.eastFoundT = 2.6;
      this.sfx.click(760);
      return;
    }
    if (this.nearToken(p)) {
      this.dragging = true;
      this.dragPos = { x: p.x, y: p.y };
      this.sfx.paper();
      return;
    }
    const zone = this.zoneAt(p);
    if (zone) this.select(zone.id);
  }

  /** @param {number} i */
  selectZone(i) {
    if (this.supply.visible) {
      this.supply.pick(i);
      return;
    }
    if (this.sheet.visible) {
      if (!this.sheet.options[i]) return;
      this.sheet.index = i;
      this.sheet.confirm();
      return;
    }
    if (this.phase !== 'defense' || !DEFENSE_ZONES[i]) return;
    this.select(DEFENSE_ZONES[i].id);
  }

  /** @param {'south'|'hold'|'counter'} id */
  select(id) {
    this.selected = id;
    this.dragging = false;
    this.sfx.click(620);
  }

  /** @returns {boolean} */
  confirmDefense() {
    if (this.phase !== 'defense' || !this.selected) return false;
    const result = this.state.applyDefenseChoice(this.selected);
    this.defenseResult = result;
    const key = result.choice === 'counter'
      ? (result.counterWon ? 'counterWon' : 'counterLost')
      : result.choice;
    const lines = DEFENSE_LINES[key] ?? DEFENSE_LINES.hold;
    const imageKey = result.choice === 'counter'
      ? (result.counterWon ? 'defense-counter-win' : 'defense-counter-lose')
      : `defense-${result.choice}`;

    // 第一句作为静帧说明，第二句回到沙盘上说完。
    this.consequenceRest = lines.slice(1);
    this.consequence.open({
      key: imageKey,
      speaker: '战报',
      caption: lines[0] ?? '',
      images: this.consequenceImages,
    });

    this.aftermath = [];
    this.aftermathIndex = 0;
    this.phase = 'aftermath';
    this.phaseT = 0;
    this.dragging = false;
    this.sfx.stamp();
    return true;
  }

  closeConsequence() {
    if (!this.consequence.ready()) return false;
    this.consequence.close();
    this.aftermath = this.consequenceRest;
    this.aftermathIndex = 0;
    this.consequenceRest = [];
    this.phase = 'aftermath';
    this.phaseT = 0;
    if (!this.aftermath.length) {
      this.openEvening();
    } else {
      this.sfx.paper();
    }
    return true;
  }

  /** @returns {boolean} */
  advanceAftermath() {
    if (this.phase !== 'aftermath') return false;
    this.aftermathIndex += 1;
    if (this.aftermathIndex >= this.aftermath.length) {
      this.openEvening();
      return true;
    }
    this.sfx.paper();
    return true;
  }

  /** 战后处置：逃兵小选择 → 夜间收束 → 日结。 */
  openEvening() {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    if (!special?.intro?.length) {
      this.endDefenseDay();
      return;
    }
    this.phase = 'specialIntro';
    this.phaseT = 0;
    this.subtitles.start(
      special.intro.map((text) => ({ who: special.who ?? '战报', text })),
      () => this.openSpecialSheet(),
    );
  }

  openSpecialSheet() {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    if (!special) {
      this.endDefenseDay();
      return;
    }
    this.phase = 'special';
    this.phaseT = 0;
    this.sfx.paper();
    this.sheet.open({
      header: special.title ?? '战后处置',
      day: special.header,
      prompt: special.question,
      options: special.options,
      onPick: (opt) => this.chooseSpecial(opt),
    });
  }

  /** @param {{ id: string, label: string, sub?: string }} opt */
  chooseSpecial(opt) {
    const special = INTEL_BY_DAY[this.state.day]?.special;
    const id = this.state.applyMicroChoice(this.state.day, opt.id);
    if (!id || !special?.results?.[id]) return;
    this.sfx.stamp();
    this.phase = 'specialAfter';
    this.phaseT = 0;
    this.subtitles.start(
      (special.results[id].lines ?? []).map((text) => ({ who: special.who ?? '战报', text })),
      () => this.openNight(),
    );
  }

  openNight() {
    const night = INTEL_BY_DAY[this.state.day]?.night;
    const choice = this.state.choices[`micro${this.state.day}`];
    if (!night) {
      this.endDefenseDay();
      return;
    }
    const lines = [...(night.common ?? []), ...(night.variants?.[choice] ?? [])];
    if (!lines.length) {
      this.endDefenseDay();
      return;
    }
    this.phase = 'night';
    this.phaseT = 0;
    this.subtitles.start(lines.map((text) => ({ text })), () => this.endDefenseDay());
  }

  endDefenseDay() {
    if (this.phase === 'dayEnd') return;
    this.endedDay = this.state.day;
    this.endedFoodDays = this.state.foodDays;
    this.endedCoalDays = this.state.coalDays;
    this.endedAmmoDays = this.state.ammoDays;
    this.state.advanceDay();
    this.phase = 'dayEnd';
    this.phaseT = 0;
    this.sfx.bell();
  }

  /** @returns {{ x: number, y: number }} */
  tokenPos() {
    if (this.dragging) return this.dragPos;
    if (this.selected) {
      const zone = DEFENSE_ZONES.find((z) => z.id === this.selected);
      if (zone) return { x: zone.x, y: zone.y };
    }
    return RESERVE_START;
  }

  /** @param {{ x: number, y: number }} p */
  zoneAt(p) {
    let best = null;
    let bestD = 17 * 17;
    for (const zone of DEFENSE_ZONES) {
      const dx = p.x - zone.x;
      const dy = p.y - zone.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        best = zone;
        bestD = d;
      }
    }
    return best;
  }

  /** @param {{ x: number, y: number }} p */
  nearToken(p) {
    const t = this.tokenPos();
    const dx = p.x - t.x;
    const dy = p.y - (t.y - 6);
    return dx * dx + dy * dy <= 13 * 13;
  }

  /** @param {{ x: number, y: number }} p */
  nearEast(p) {
    const dx = p.x - EAST_EGG.x;
    const dy = p.y - EAST_EGG.y;
    return dx * dx + dy * dy <= EAST_EGG.r * EAST_EGG.r;
  }

  /** @param {{ x: number, y: number }} p @param {{ x:number,y:number,w:number,h:number }} box */
  inBox(p, box) {
    return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
  }

  restart() {
    window.location.reload();
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;
    // 日结时 state 已 tick 到下一天；地图仍按刚结束的那天画，避免两张日期打架。
    const shownDay = this.phase === 'dayEnd' ? this.endedDay : this.state.day;
    drawSandTable(ctx, this.t, {
      day: shownDay,
      siegeDay: 16 + shownDay,
      daysToThaw: 15 - shownDay,
      threat: this.state.threat,
      southTag: this.mode !== 'defense',
    });
    if (this.supply.visible) {
      this.supply.render(ctx);
      return;
    }
    if (this.timeline.visible) {
      this.timeline.render(ctx);
      return;
    }
    if (this.phase === 'news') {
      this.news.render(ctx);
      return;
    }
    if (this.consequence.visible) {
      this.consequence.render(ctx);
      return;
    }
    if (this.intel.visible) {
      this.intel.render(ctx);
      return;
    }
    if (this.mode === 'defense') this.drawDefenseMarkers(ctx, this.t);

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

    if (this.mode === 'defense') {
      this.renderDefenseBar(ctx);
      if (this.phase === 'aftermath') this.drawAftermath(ctx);
      if (this.phase === 'dayEnd') this.drawDayEnd(ctx);
      if (this.subtitles.visible) this.subtitles.render(ctx);
      this.sheet.render(ctx);
      return;
    }

    if (this.subtitles.visible) this.subtitles.render(ctx);
    this.sheet.render(ctx);
    const pulse = 0.72 + Math.sin(this.t * 3) * 0.12;
    text(ctx, '点击继续 · 空格', 240, 255, `rgba(232, 223, 200, ${pulse})`, FONT_12, 'center');

    const b = TIMELINE_TAB;
    ctx.strokeStyle = 'rgba(201, 160, 90, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    text(ctx, '战局', b.x + b.w / 2, b.y + 5, 'rgba(232, 223, 200, 0.82)', FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx @param {number} t */
  drawDefenseMarkers(ctx, t) {
    const pulse = 0.55 + Math.sin(t * 4) * 0.25;

    // 三个落点：拖拽/悬停/选中时才亮标签，平时只留很淡的环
    for (const zone of DEFENSE_ZONES) {
      const active = this.selected === zone.id;
      const hot = this.hover === zone.id;
      const show = this.dragging || active || hot;
      const tone = zone.id === 'south' ? '190, 58, 42' : '170, 204, 224';
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = active
        ? 'rgba(224, 176, 96, 0.95)'
        : show
          ? `rgba(${tone}, 0.9)`
          : `rgba(${tone}, 0.30)`;
      ctx.lineWidth = active ? 2 : 1;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 南门的红箭头缩在环内，表示敌军在压
      if (zone.id === 'south') {
        ctx.save();
        ctx.fillStyle = `rgba(190, 58, 42, ${pulse})`;
        ctx.beginPath();
        ctx.moveTo(zone.x, zone.y - 9);
        ctx.lineTo(zone.x - 4, zone.y - 2);
        ctx.lineTo(zone.x + 4, zone.y - 2);
        ctx.closePath();
        ctx.fill();
        fill(ctx, `rgba(190, 58, 42, ${pulse})`, zone.x - 1, zone.y - 3, 2, 8);
        ctx.restore();
      }
      if (this.dragging || active) {
        // 引线 + 纸签，错开沙盘原有标签
        const edgeX = zone.tag.x < zone.x ? zone.x - 13 : zone.x + 13;
        ctx.strokeStyle = active ? 'rgba(224, 176, 96, 0.7)' : 'rgba(170, 204, 224, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(edgeX, zone.y);
        ctx.lineTo(zone.tag.x, zone.tag.y + 6);
        ctx.stroke();
        this.drawTag(ctx, zone.label, zone.tag.x, zone.tag.y, active ? 1 : 0.95);
      }
    }

    // 预备队旗
    const pos = this.tokenPos();
    this.drawReserveFlag(ctx, pos.x, pos.y, t, this.dragging || this.hover === 'reserve');

    // 东缘小蓝旗：不提示任务，只在地图上
    this.drawEastFlag(ctx);

    if (this.hover && this.phase === 'defense' && !this.dragging && this.selected !== this.hover) {
      const labels = {
        south: '南门：两个连',
        hold: '预备队：一份',
        counter: '出城：迎战南境',
        reserve: '预备队：一份',
      };
      if (labels[this.hover]) {
        if (this.hover === 'reserve') {
          const p = this.tokenPos();
          this.drawTag(ctx, labels[this.hover], p.x - 30, p.y - 34, 1);
        } else {
          const zone = DEFENSE_ZONES.find((z) => z.id === this.hover);
          this.drawTag(ctx, labels[this.hover], zone.tip.x, zone.tip.y, 1);
        }
      }
    }

    if ((this.hover === 'east' || this.eastFoundT > 0) && this.phase === 'defense') {
      this.drawTag(ctx, '东边旧路（地图上没有）', EAST_EGG.x - 34, EAST_EGG.y - 22, 1);
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawReserveFlag(ctx, x, y, t, active) {
    ctx.save();
    const breathe = 0.20 + Math.sin(t * 3) * 0.06 + (active ? 0.14 : 0);
    const glow = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 26);
    glow.addColorStop(0, `rgba(120, 180, 220, ${breathe})`);
    glow.addColorStop(1, 'rgba(120, 180, 220, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 28, y - 36, 56, 52);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 6, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 铜座：这是可以拿起来的那一份，不是地图上的普通蓝旗
    ctx.fillStyle = '#6b4c23';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 191, 121, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    fill(ctx, '#d9c8a8', x - 0.5, y - 22, 1, 27);
    fill(ctx, 'rgba(244, 233, 208, 0.9)', x - 1.5, y - 23, 3, 2);
    ctx.fillStyle = 'rgba(70, 130, 180, 0.97)';
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x + 14, y - 17.5);
    ctx.lineTo(x, y - 12);
    ctx.closePath();
    ctx.fill();
    fill(ctx, 'rgba(214, 235, 246, 0.9)', x, y - 21.5, 7, 1);
    fill(ctx, 'rgba(52, 104, 148, 0.9)', x, y - 13, 7, 1);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawEastFlag(ctx) {
    const { x, y } = EAST_EGG;
    ctx.save();
    ctx.globalAlpha = this.hover === 'east' || this.eastFoundT > 0 ? 1 : 0.62;
    fill(ctx, '#8d7a5c', x - 0.5, y - 9, 1, 11);
    ctx.fillStyle = 'rgba(86, 142, 186, 0.95)';
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x + 6, y - 7);
    ctx.lineTo(x, y - 5);
    ctx.closePath();
    ctx.fill();
    fill(ctx, '#5e4a30', x - 2, y + 2, 4, 1);
    if (this.eastFoundT > 0) {
      ctx.strokeStyle = `rgba(120, 180, 220, ${Math.min(1, this.eastFoundT)})`;
      ctx.beginPath();
      ctx.arc(x + 1, y - 3, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawTag(ctx, value, x, y, alpha = 1) {
    ctx.font = FONT_8;
    const w = Math.ceil(ctx.measureText(value).width) + 8;
    const h = 12;
    const tx = Math.max(4, Math.min(476 - w, x - w / 2));
    const ty = Math.max(34, Math.min(242 - h, y));
    ctx.save();
    ctx.globalAlpha *= alpha;
    fill(ctx, 'rgba(16, 11, 7, 0.86)', tx, ty, w, h);
    ctx.strokeStyle = 'rgba(180, 140, 80, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, w - 1, h - 1);
    text(ctx, value, tx + 4, ty + 2, '#e8dfc8', FONT_8, 'left');
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  renderDefenseBar(ctx) {
    if (this.phase === 'defense') {
      if (this.selected) {
        text(ctx, `已选：${DEFENSE_LABELS[this.selected]}`, 12, 256, 'rgba(232, 223, 200, 0.92)', FONT_8, 'left');
      } else if (this.defenseT < 4) {
        text(ctx, '秦戍：南门顶不住。预备队给我。', 12, 256, 'rgba(232, 223, 200, 0.88)', FONT_8, 'left');
      } else {
        const pulse = 0.62 + Math.sin(this.t * 3) * 0.12;
        text(ctx, '拖动预备队蓝旗 · 1/2/3 选择', 12, 256, `rgba(232, 223, 200, ${pulse})`, FONT_8, 'left');
      }

      // 确认按钮
      const enabled = Boolean(this.selected);
      const box = CONFIRM_BOX;
      fill(ctx, enabled ? 'rgba(173, 135, 72, 0.30)' : 'rgba(120, 110, 95, 0.14)', box.x, box.y, box.w, box.h);
      ctx.strokeStyle = enabled ? 'rgba(224, 191, 121, 0.85)' : 'rgba(150, 140, 120, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
      text(ctx, '确认', box.x + box.w / 2, box.y + 3, enabled ? '#e8dfc8' : 'rgba(200, 195, 180, 0.35)', FONT_8, 'center');
      return;
    }

  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawAftermath(ctx) {
    const line = this.aftermath[this.aftermathIndex] ?? '';
    const x = 80;
    const y = 142;
    const w = 320;
    const h = 66;
    fill(ctx, 'rgba(2, 4, 7, 0.82)', x, y, w, h);
    ctx.strokeStyle = 'rgba(223, 162, 60, 0.45)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    fill(ctx, 'rgba(223, 162, 60, 0.45)', x + 24, y + 8, w - 48, 1);
    text(ctx, line, 240, y + 22, '#e8dfc8', FONT_12, 'center');
    const pulse = 0.6 + Math.sin(this.t * 3) * 0.15;
    text(ctx, '点击继续', 240, y + 46, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  drawDayEnd(ctx) {
    const d = this.endedDay;
    const result = this.defenseResult;
    const key = result?.choice === 'counter'
      ? (result.counterWon ? 'counterWon' : 'counterLost')
      : result?.choice ?? 'hold';

    fill(ctx, 'rgba(2, 4, 7, 0.95)', 56, 64, 368, 156);
    fill(ctx, 'rgba(223, 162, 60, 0.50)', 136, 72, 208, 1);

    text(ctx, `第 ${d} 天 · 围城第 ${16 + d} 天 · 距解冻 ${15 - d} 天`, 240, 82, '#c9a05a', FONT_8, 'center');
    text(ctx, `南门防务：${DEFENSE_LABELS[result?.choice ?? 'hold']}`, 240, 104, '#e8dfc8', FONT_12, 'center');
    text(ctx, DEFENSE_SUMMARY[key] ?? '', 240, 126, 'rgba(232, 223, 200, 0.88)', FONT_8, 'center');
    text(
      ctx,
      `粮 ${this.endedFoodDays} 天 / 明晨 ${this.state.foodDays} · 煤 ${this.endedCoalDays} 天 / 明晨 ${this.state.coalDays}`,
      240,
      144,
      'rgba(232, 223, 200, 0.72)',
      FONT_8,
      'center',
    );
    text(
      ctx,
      `弹 ${this.endedAmmoDays} 天 / 明晨 ${this.state.ammoDays} · 南门：${this.state.threat.south ?? '—'} 公里`,
      240,
      156,
      'rgba(232, 223, 200, 0.72)',
      FONT_8,
      'center',
    );

    fill(ctx, 'rgba(223, 162, 60, 0.38)', 136, 172, 208, 1);
    text(ctx, `第 ${d} 天结束`, 240, 182, '#e8dfc8', FONT_12, 'center');
    const pulse = 0.45 + Math.sin(this.t * 3) * 0.2;
    text(ctx, '点击继续 · 按 R 重看', 240, 204, `rgba(200, 210, 215, ${pulse})`, FONT_8, 'center');
  }

  snapshot() {
    return {
      phase: this.phase,
      mode: this.mode,
      day: this.state.day,
      siegeDay: this.state.siegeDay,
      daysToThaw: this.state.daysToThaw,
      threat: { ...this.state.threat },
      continued: this.continued,
      defense: {
        selected: this.selected,
        dragging: this.dragging,
        eastSeed: this.state.eastSeed,
        reserveUsed: Boolean(this.state.flags.reserveUsed),
        result: this.defenseResult ? { ...this.defenseResult } : null,
        aftermathIndex: this.aftermathIndex,
        endedDay: this.endedDay,
        endedFoodDays: this.endedFoodDays,
        endedCoalDays: this.endedCoalDays,
        endedAmmoDays: this.endedAmmoDays,
      },
      foodDays: this.state.foodDays,
      coalDays: this.state.coalDays,
      ammoDays: this.state.ammoDays,
      news: this.news.snapshot(),
      intel: this.intel.visible ? this.intel.snapshot() : null,
      sheet: this.sheet.snapshot(),
      subtitle: this.subtitles.visible
        ? { index: this.subtitles.index, text: this.subtitles.lines[this.subtitles.index]?.text ?? '' }
        : null,
      choices: { ...this.state.choices },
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
      advance: () => this.advance(),
      select: (id) => this.select(id),
      confirm: () => this.confirmDefense(),
      /** 测试用：跳过沙盘前情报夹，直接进防守。 */
      skipMorning: () => {
        if (this.phase !== 'intel') return false;
        this.intel.visible = false;
        this.intel.onDone = null;
        this.enterDefense();
        return true;
      },
      /** 桌面城图测试入口；正常游戏由晨间流程自动打开。 */
      supply: () => this.supply.debug(),
      supplySnapshot: () => this.supply.snapshot(),
      openSupply: () => {
        if (this.supply.visible) return false;
        this.openSupply(() => {
          if (this.mode === 'defense') this.#beginDefense();
          else {
            this.phase = 'ready';
            this.phaseT = 0;
          }
        });
        return this.supply.visible;
      },
      /** 测试用：跳过战后处置/夜间，直接日结。 */
      skipEvening: () => {
        if (!['specialIntro', 'special', 'specialAfter', 'night'].includes(this.phase)) return false;
        this.sheet.visible = false;
        this.sheet.onPick = null;
        this.subtitles.visible = false;
        this.subtitles.onDone = null;
        this.endDefenseDay();
        return true;
      },
      snapshot: () => this.snapshot(),
    };
  }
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
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
