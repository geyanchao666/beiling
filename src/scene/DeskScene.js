// @ts-check

import { Scene } from './Scene.js';
import { drawDeskBase, drawDeskProp } from '../art/DeskArt.js';
import {
  deskPropsFor, requiredDeskPropsFor, deskPropById,
} from '../game/DeskProps.js';
import { NewsCard } from '../ui/NewsCard.js';
import { IntelFolder } from '../ui/IntelFolder.js';
import { SupplyMap } from '../ui/SupplyMap.js';
import { SiegeTimeline } from '../ui/SiegeTimeline.js';
import { NEWS_BY_DAY } from '../data/news.js';
import { INTEL_BY_DAY } from '../data/intel.js';
import { allocationSummary } from '../game/Supplies.js';
import { wrapText } from '../ui/text.js';

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';

const INK = '#211b12';
const INK_SOFT = 'rgba(60,49,33,0.72)';
const PAPER = '#d8c9a7';
const PAPER_LIGHT = '#e5d8ba';
const RED = '#8f2f27';
const GREEN = '#4b6b48';

const NEED_TEXT = {
  phone: '先看完晨报、情报夹和城图。',
  sand: '先看完晨报、情报夹和城图，再推沙盘。',
};

/**
 * 每天早上的全屏案头。
 *
 * 六件道具按天解锁；点开后在桌上展开现有纸面界面。
 * 必需项（晨报、情报夹、城图）看完后，电话响；第 3 天改由沙盘推进。
 */
export class DeskScene extends Scene {
  /**
   * @param {{
   *   keyboard: import('../platform/Keyboard.js').Keyboard,
   *   pointer: import('../platform/Pointer.js').Pointer,
   *   audio: import('../audio/TextBlip.js').TextBlip,
   *   sfx: import('../audio/Sfx.js').Sfx,
   *   state: import('../game/GameState.js').GameState,
   *   consequenceImages?: Record<string, HTMLImageElement>,
   *   cinematicImages?: Record<string, HTMLImageElement>,
   *   onStartDay?: () => void,
   *   onDefense?: () => void,
   * }} opts
   */
  constructor({
    keyboard, pointer, audio, sfx, state,
    consequenceImages = {}, cinematicImages = {},
    onStartDay = () => {}, onDefense = () => {},
  }) {
    super('DeskScene');
    this.keyboard = keyboard;
    this.pointer = pointer;
    this.audio = audio;
    this.sfx = sfx;
    this.state = state;
    this.consequenceImages = consequenceImages;
    this.cinematicImages = cinematicImages;
    this.onStartDay = onStartDay;
    this.onDefense = onDefense;

    this.day = state.day;
    this.props = deskPropsFor(this.day);
    this.required = requiredDeskPropsFor(this.day);
    this.seen = state.deskSeenFor(this.day);
    this.active = /** @type {string | null} */ (null);
    this.hover = '';
    this.t = 0;
    this.hint = '';
    this.hintT = 0;
    this.ringT = 0;
    this.started = false;

    this.news = new NewsCard();
    this.intel = new IntelFolder();
    this.supply = new SupplyMap();
    this.timeline = new SiegeTimeline();

    /** @type {Array<() => void>} */
    this.unsubs = [];
  }

  onEnter() {
    this.seen = this.state.deskSeenFor(this.day);
    this.active = null;
    this.hover = '';
    this.started = false;
    this.sfx.paper();
    this.sfx.startAmbient();
    this.unsubs.push(
      this.keyboard.onPress('Space', () => this.primary()),
      this.keyboard.onPress('Enter', () => this.primary()),
      this.keyboard.onPress('KeyE', () => this.primary()),
      this.keyboard.onPress('Digit1', () => this.pick(0)),
      this.keyboard.onPress('Digit2', () => this.pick(1)),
      this.keyboard.onPress('Digit3', () => this.pick(2)),
      this.keyboard.onPress('Digit4', () => this.pick(3)),
      this.keyboard.onPress('Digit5', () => this.pick(4)),
      this.keyboard.onPress('Digit6', () => this.pick(5)),
      this.keyboard.onPress('Escape', () => this.escape()),
      this.pointer.onClick((p) => this.click(p.x, p.y)),
      this.pointer.onMove((p) => this.move(p.x, p.y)),
    );
  }

  onExit() {
    for (const off of this.unsubs) off();
    this.unsubs = [];
    this.news.close();
    this.intel.close();
    this.supply.visible = false;
    this.timeline.close();
    this.sfx.stopAmbient();
  }

  /** @param {number} dt */
  update(dt) {
    this.t += dt;
    this.news.update(dt);
    this.intel.update(dt);
    this.supply.update(dt);
    this.timeline.update(dt);
    if (this.hintT > 0) this.hintT = Math.max(0, this.hintT - dt);

    if (this.isPhoneReady() && !this.active) {
      this.ringT += dt;
      if (this.ringT > 2.8) {
        this.ringT = 0;
        this.sfx.ring();
      }
    } else {
      this.ringT = 0;
    }
  }

  /** 必需项是否都看过。 */
  requiredDone() {
    return this.required.every((prop) => Boolean(this.seen[prop.id]));
  }

  isPhoneReady() {
    return this.day !== 3 && this.requiredDone();
  }

  isSandReady() {
    return this.day === 3 && this.requiredDone();
  }

  /** @param {string} id */
  markSeen(id) {
    if (this.seen[id]) return;
    this.seen[id] = true;
    this.state.markDeskSeen(id, this.day);
  }

  /** @param {string} id */
  openProp(id) {
    const prop = deskPropById(id);
    if (!prop || prop.unlockDay > this.day || this.active) return false;
    if (id === 'phone') {
      if (this.isPhoneReady()) {
        this.startDay();
        return true;
      }
      this.showHint(this.day === 3 && this.requiredDone()
        ? '今天先推沙盘。'
        : NEED_TEXT.phone);
      return true;
    }
    if (id === 'news') return this.openNews();
    if (id === 'intel') return this.openIntel();
    if (id === 'map') return this.openSupply();
    if (id === 'ledger') {
      this.active = 'ledger';
      this.sfx.paper();
      return true;
    }
    if (id === 'sand') {
      if (this.day === 3) {
        if (this.isSandReady()) {
          this.startDefense();
          return true;
        }
        this.showHint(NEED_TEXT.sand);
        return true;
      }
      this.active = 'sandMemo';
      this.sfx.paper();
      return true;
    }
    return false;
  }

  openNews() {
    const data = NEWS_BY_DAY[this.day];
    if (!data) {
      this.markSeen('news');
      return false;
    }
    this.active = 'news';
    this.sfx.paper();
    this.news.open({
      day: this.day,
      edition: 1,
      opening: this.state.choices.opening,
      world: data.world,
      letter: data.letter,
    });
    return true;
  }

  closeNews() {
    if (!this.news.ready()) return false;
    this.news.close();
    this.markSeen('news');
    this.active = null;
    return true;
  }

  openIntel() {
    const data = INTEL_BY_DAY[this.day];
    if (!data) {
      this.markSeen('intel');
      return false;
    }
    this.active = 'intel';
    this.sfx.paper();
    this.intel.open({
      day: this.day,
      data,
      images: this.consequenceImages,
      echoLines: this.#echoLines(),
      echoLabel: '昨天的账',
      onDone: () => {
        this.markSeen('intel');
        this.active = null;
      },
    });
    return true;
  }

  /** 和 DayScene 一样，把前一天的账带进情报夹。 */
  #echoLines() {
    const data = INTEL_BY_DAY[this.day];
    const out = [];
    for (const echo of data?.echoes ?? []) {
      let key = null;
      if (echo.from === 'ration') key = this.state.choices.ration;
      else if (echo.from === 'coal') key = this.state.choices.coal;
      else if (echo.from === 'opening') key = this.state.choices.opening;
      else if (echo.from === 'defense') key = this.state.choices.defense;
      else if (echo.from === 'day4') key = this.state.choices.day4;
      const branch = echo.lines?.[key] ?? Object.values(echo.lines ?? {})[0] ?? [];
      if (branch[0]) out.push(branch[0]);
      if (out.length >= 2) break;
    }
    return out;
  }

  openSupply() {
    this.active = 'map';
    this.sfx.paper();
    this.supply.open({
      day: this.day,
      state: this.state,
      images: { ...this.cinematicImages, ...this.consequenceImages },
      onDone: () => {
        this.markSeen('map');
        this.active = null;
      },
    });
    return true;
  }

  openTimeline() {
    this.timeline.open({ currentSiege: this.state.siegeDay });
    this.sfx.paper();
  }

  startDay() {
    if (this.started) return;
    this.started = true;
    this.audio.unlock();
    this.sfx.click(620);
    this.onStartDay();
  }

  startDefense() {
    if (this.started) return;
    this.started = true;
    this.audio.unlock();
    this.sfx.click(520);
    this.onDefense();
  }

  /** @param {string} text */
  showHint(text) {
    this.hint = text;
    this.hintT = 2.2;
  }

  /** @param {number} i */
  pick(i) {
    const prop = this.props[i];
    if (prop) this.openProp(prop.id);
  }

  /** 空格/回车：先推进弹层；桌面上电话响了就接。 */
  primary() {
    if (this.timeline.visible) {
      if (this.timeline.ready()) this.timeline.close();
      return true;
    }
    if (this.news.visible) {
      this.closeNews();
      return true;
    }
    if (this.intel.visible) {
      this.intel.advance();
      return true;
    }
    if (this.supply.visible) {
      this.supply.advance();
      return true;
    }
    if (this.active === 'ledger' || this.active === 'sandMemo') {
      this.closePaper();
      return true;
    }
    if (this.isPhoneReady()) {
      this.startDay();
      return true;
    }
    if (this.isSandReady()) {
      this.startDefense();
      return true;
    }
    return false;
  }

  escape() {
    if (this.timeline.visible) {
      this.timeline.close();
      return true;
    }
    if (this.news.visible) {
      this.closeNews();
      return true;
    }
    if (this.intel.visible) {
      this.intel.close();
      return true;
    }
    if (this.supply.visible) {
      this.supply.escape();
      return true;
    }
    if (this.active === 'ledger' || this.active === 'sandMemo') {
      this.closePaper();
      return true;
    }
    return true;
  }

  closePaper() {
    if (this.active === 'ledger') this.markSeen('ledger');
    if (this.active === 'sandMemo') this.markSeen('sand');
    this.active = null;
    this.sfx.paper();
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  click(x, y) {
    if (this.timeline.visible) {
      if (this.timeline.ready()) this.timeline.close();
      return true;
    }
    if (this.news.visible) {
      if (!this.news.ready()) return true;
      if (this.news.hitTest(x, y) === 'timeline') this.openTimeline();
      else this.closeNews();
      return true;
    }
    if (this.intel.visible) {
      this.intel.click(x, y);
      return true;
    }
    if (this.supply.visible) {
      this.supply.click(x, y);
      return true;
    }
    if (this.active === 'ledger' || this.active === 'sandMemo') {
      this.closePaper();
      return true;
    }
    for (const prop of this.props) {
      const b = prop.box;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.openProp(prop.id);
        return true;
      }
    }
    return false;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    if (this.news.visible || this.intel.visible || this.supply.visible
      || this.timeline.visible || this.active) {
      this.hover = '';
      if (this.supply.visible) this.supply.move(x, y);
      return;
    }
    this.hover = '';
    for (const prop of this.props) {
      const b = prop.box;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.hover = prop.id;
        break;
      }
    }
  }

  /** @param {import('../render/Renderer2D.js').Renderer2D} renderer */
  render(renderer) {
    const ctx = renderer.ctx;
    drawDeskBase(ctx, this.t, {
      day: this.day,
      siegeDay: this.state.siegeDay,
      thaw: this.state.daysToThaw,
      lampOn: true,
    });
    for (const prop of this.props) {
      drawDeskProp(ctx, prop, this.t, {
        hover: this.hover === prop.id,
        seen: Boolean(this.seen[prop.id]),
        isNew: !this.seen[prop.id],
        phoneReady: prop.id === 'phone' && this.isPhoneReady(),
        sandReady: prop.id === 'sand' && this.isSandReady(),
      });
    }
    this.#drawFooter(ctx);

    if (this.active === 'news') {
      this.news.render(ctx);
      if (this.timeline.visible) this.timeline.render(ctx);
    } else if (this.active === 'intel') {
      this.intel.render(ctx);
    } else if (this.active === 'map') {
      this.supply.render(ctx);
    } else if (this.active === 'ledger') {
      this.#drawLedger(ctx);
    } else if (this.active === 'sandMemo') {
      this.#drawSandMemo(ctx);
    }

    if (this.hintT > 0 && !this.active) this.#drawHint(ctx);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawFooter(ctx) {
    if (this.active) return;
    let line = '点开桌上的东西 · 晨报 / 情报夹 / 城图';
    let color = 'rgba(232, 218, 188, 0.62)';
    if (this.day === 3 && this.requiredDone()) {
      line = '沙盘已就位 · 点沙盘推演';
      color = 'rgba(240, 190, 110, 0.92)';
    } else if (this.isPhoneReady()) {
      line = '电话响了 · 点电话开始今天';
      color = 'rgba(240, 190, 110, 0.92)';
    } else if (this.required.length > 0) {
      const left = this.required.filter((p) => !this.seen[p.id]).length;
      line = `还差 ${left} 件必需项 · 晨报 / 情报夹 / 城图`;
    }
    ctx.font = FONT_12;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(line, 240, 250);
    ctx.textAlign = 'left';
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawHint(ctx) {
    const w = 360;
    const x = (480 - w) / 2;
    ctx.fillStyle = 'rgba(12, 8, 5, 0.88)';
    ctx.fillRect(x, 222, w, 20);
    ctx.strokeStyle = 'rgba(214, 180, 112, 0.55)';
    ctx.strokeRect(x + 0.5, 222.5, w - 1, 19);
    ctx.font = FONT_12;
    ctx.fillStyle = '#efe2c6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(this.hint, 240, 226);
    ctx.textAlign = 'left';
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawLedger(ctx) {
    const p = { x: 50, y: 28, w: 380, h: 214 };
    this.#paper(ctx, p);
    ctx.fillStyle = INK;
    ctx.font = FONT_24;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('配给账', p.x + 20, p.y + 14);
    ctx.font = FONT_12;
    ctx.fillStyle = RED;
    ctx.fillText(`第 ${this.day} 天 · 围城第 ${this.state.siegeDay} 天`, p.x + 20, p.y + 44);

    const result = this.state.allocations?.[this.day]?.result ?? null;
    const totals = this.state.allocationTotals ?? {};
    const rows = [
      `库存  粮 ${this.state.foodDays} 天 · 煤 ${this.state.coalDays} 天 · 弹 ${this.state.ammoDays} 天`,
      `今天  ${result ? allocationSummary(result) : '还没签发。城图在桌子中间。'}`,
      `累计  已分 ${totals.days ?? 0} 天 · 前线断粮 ${totals.frontStarvedDays ?? 0} 天 · 街道断粮 ${totals.streetsStarvedDays ?? 0} 天`,
      `民心  信任 ${this.state.stats.trust} / 秩序 ${this.state.stats.order} / 物资 ${this.state.stats.supply} / 真相 ${this.state.stats.truth}`,
    ];
    let y = p.y + 72;
    for (const row of rows) {
      const line = wrapText(ctx, row, p.w - 40)[0] ?? '';
      ctx.fillStyle = INK;
      ctx.fillText(line, p.x + 20, y);
      y += 22;
    }
    ctx.fillStyle = INK_SOFT;
    ctx.fillText('点击收起 · 账只给自己看', p.x + 20, p.y + p.h - 24);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawSandMemo(ctx) {
    const p = { x: 70, y: 44, w: 340, h: 182 };
    this.#paper(ctx, p);
    ctx.fillStyle = INK;
    ctx.font = FONT_24;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('沙盘', p.x + 20, p.y + 14);
    ctx.font = FONT_12;
    ctx.fillStyle = RED;
    ctx.fillText(`第 3 天 · 南门`, p.x + 20, p.y + 44);
    const choice = this.state.choices.defense;
    const won = this.state.flags.counterWon;
    const label = choice === 'south' ? '预备队压上南门。'
      : choice === 'hold' ? '预备队留在城里。'
        : won === true ? '反击得手，南境后退。'
          : won === false ? '反击失利，南门更近。' : '反击结果未记录。';
    ctx.fillStyle = INK;
    ctx.fillText(label, p.x + 20, p.y + 74);
    ctx.fillStyle = INK_SOFT;
    ctx.fillText(`南门威胁：${this.state.threat.south} 公里`, p.x + 20, p.y + 98);
    ctx.fillText(`守军 ${this.state.factions.garrison} · 弹药 ${this.state.ammoDays} 天`, p.x + 20, p.y + 118);
    ctx.fillText('沙盘已经收好。后面的路，不在这里推。', p.x + 20, p.y + 146);
    ctx.fillStyle = INK_SOFT;
    ctx.fillText('点击收起', p.x + 20, p.y + p.h - 24);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number,w:number,h:number}} p
   */
  #paper(ctx, p) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x + 6, p.y + 7, p.w, p.h);
    ctx.fillStyle = PAPER;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = PAPER_LIGHT;
    ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, 2);
    ctx.strokeStyle = 'rgba(90, 70, 42, 0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
    ctx.fillStyle = 'rgba(143, 47, 39, 0.18)';
    ctx.fillRect(p.x + 8, p.y + 8, 3, p.h - 16);
  }

  snapshot() {
    return {
      visible: true,
      day: this.day,
      active: this.active,
      hover: this.hover,
      hint: this.hintT > 0 ? this.hint : '',
      required: this.required.map((p) => p.id),
      seen: { ...this.seen },
      requiredDone: this.requiredDone(),
      phoneReady: this.isPhoneReady(),
      sandReady: this.isSandReady(),
      props: this.props.map((p) => ({
        id: p.id,
        label: p.label,
        box: { ...p.box },
        required: p.required,
      })),
      news: { ...this.news.snapshot(), ready: this.news.ready(), t: this.news.t },
      intel: this.intel.snapshot(),
      supply: this.supply.visible ? this.supply.snapshot() : null,
      timeline: this.timeline.snapshot(),
    };
  }

  debug() {
    return {
      snapshot: () => this.snapshot(),
      open: (id) => this.openProp(String(id)),
      pick: (i) => this.pick(Number(i)),
      advance: () => this.primary(),
      mark: (id) => this.markSeen(String(id)),
      start: () => this.startDay(),
      defense: () => this.startDefense(),
      close: () => {
        this.active = null;
        this.news.close();
        this.intel.close();
        this.supply.visible = false;
        this.timeline.close();
      },
    };
  }
}
