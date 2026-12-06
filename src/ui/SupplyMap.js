// @ts-check

/**
 * 铺在桌上的北岭城图 + 每日物资分配。
 *
 * 三种视图：
 *   map      纸上城图，四个地区可点
 *   region   地区推镜：静帧 + 当地处境
 *   allocate 四地区 × 粮/煤/弹，实时预览，签发
 *   feedback 签发回执
 *
 * 数值全部来自 game/Supplies.js 和 GameState；这个文件不写死结算。
 */

import {
  REGION_BY_ID, SUPPLY_REGIONS, SUPPLY_RESOURCES, RESOURCE_INFO,
  autoAllocate, dailyIssue, emptyDraft, evaluateAllocation, feedbackLines,
  normalizeDraft, previewLine, regionBrief, resourceTotals,
} from '../game/Supplies.js';
import { drawCover, drawFilmGrain, drawSnow, drawVignette } from '../art/CinematicArt.js';
import { wrapText } from './text.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';

const INK = '#211b12';
const INK_SOFT = 'rgba(60, 49, 33, 0.72)';
const PAPER = '#d9cfb2';
const PAPER_LIGHT = '#e7dcc0';
const PAPER_DARK = '#bfae88';
const RED = '#8f2f27';
const RED_LIGHT = '#b64b3d';
const BRASS = '#a8833f';
const GREEN = '#4b6b48';
const AMBER = '#9a6a2f';

const MAP = { x: 20, y: 16, w: 440, h: 238 };
const ALLOC_BTN = { x: 338, y: 226, w: 112, h: 20 };
const CONTINUE_BTN = { x: 338, y: 226, w: 112, h: 20 };
const BACK_MAP_BTN = { x: 382, y: 18, w: 74, h: 16 };
const AUTO_BTN = { x: 28, y: 250, w: 92, h: 16 };
const BACK_BTN = { x: 250, y: 250, w: 74, h: 16 };
const SIGN_BTN = { x: 350, y: 250, w: 94, h: 16 };
const FEED_NEXT = { x: 344, y: 234, w: 82, h: 18 };
const PUBLIC_BTN = { x: 250, y: 62, w: 100, h: 18 };
const SECRET_BTN = { x: 354, y: 62, w: 100, h: 18 };

const CELL_X = [190, 272, 354];
const ROW_Y = [114, 140, 166, 192];
const STEP_W = 70;

const TINT = {
  hospital: 'rgba(150, 62, 42, 0.13)',
  streets: 'rgba(54, 82, 110, 0.13)',
  front: 'rgba(180, 84, 34, 0.12)',
  city: 'rgba(45, 94, 88, 0.12)',
};

/**
 * @typedef {{
 *   day: number,
 *   state: any,
 *   images?: Record<string, HTMLImageElement>,
 *   onDone?: () => void,
 * }} SupplyOpenOptions
 */

export class SupplyMap {
  constructor() {
    this.visible = false;
    this.view = /** @type {'map'|'region'|'allocate'|'feedback'} */ ('map');
    this.day = 1;
    /** @type {any} */
    this.state = null;
    /** @type {Record<string, HTMLImageElement>} */
    this.images = {};
    /** @type {(() => void) | null} */
    this.onDone = null;

    this.t = 0;
    this.viewT = 0;
    this.lineT = 0;
    this.feedbackT = 0;

    /** @type {import('../game/Supplies.js').SupplyTriple} */
    this.issue = { food: 0, coal: 0, ammo: 0 };
    /** @type {Record<string, import('../game/Supplies.js').SupplyTriple>} */
    this.draft = emptyDraft();
    this.ledgerPublic = true;
    this.signed = false;
    /** @type {ReturnType<typeof evaluateAllocation> | null} */
    this.result = null;
    /** @type {ReturnType<typeof evaluateAllocation> | null} */
    this.preview = null;

    this.regionId = '';
    this.region = /** @type {ReturnType<typeof regionBrief> | null} */ (null);
    this.lineIndex = 0;
    this.hover = '';
    this.hoverCell = '';
    this.pressT = 0;
    this.stampT = 0;
  }

  /** @param {SupplyOpenOptions} opts */
  open({ day, state, images = {}, onDone = () => {} }) {
    this.day = day;
    this.state = state;
    this.images = images;
    this.onDone = onDone;
    this.visible = true;
    this.t = 0;
    this.viewT = 0;
    this.lineT = 0;
    this.feedbackT = 0;
    this.stampT = 0;
    this.hover = '';
    this.hoverCell = '';
    this.regionId = '';
    this.region = null;
    this.lineIndex = 0;

    const existing = state?.allocations?.[day] ?? null;
    this.signed = Boolean(existing);
    this.result = existing?.result ?? null;
    this.ledgerPublic = existing?.ledgerPublic
      ?? (state?.choices?.ration
        ? state.choices.ration === 'truth'
        : state?.choices?.opening !== 'silent');
    this.issue = dailyIssue(state ?? {});
    this.draft = existing?.effective
      ? Object.fromEntries(Object.entries(existing.effective).map(([id, value]) => [id, { ...value }]))
      : autoAllocate(state ?? {}).draft;
    this.view = 'map';
    this.#refreshPreview();
    if (typeof window !== 'undefined') window.__supply = this;
  }

  /** 推镜/盖章动画用。 @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    this.viewT += dt;
    this.lineT += dt;
    if (this.view === 'region' && this.region
      && this.lineIndex + 1 < this.region.lines.length && this.lineT > 1.8) {
      this.lineIndex += 1;
      this.lineT = 0;
    }
    if (this.view === 'feedback') {
      this.feedbackT += dt;
      this.stampT = Math.min(1, this.stampT + dt * 5.5);
    }
  }

  #refreshPreview() {
    if (!this.state) return;
    const normalized = normalizeDraft(this.state, this.draft);
    this.draft = normalized.draft;
    this.issue = normalized.issue;
    this.preview = evaluateAllocation(this.state, this.draft, this.ledgerPublic);
  }

  /** 当前草稿的剩余份额。 */
  remaining() {
    const totals = resourceTotals(this.draft);
    return {
      food: this.issue.food - totals.food,
      coal: this.issue.coal - totals.coal,
      ammo: this.issue.ammo - totals.ammo,
    };
  }

  /** @param {string} regionId */
  openRegion(regionId) {
    if (!this.visible || !REGION_BY_ID[regionId]) return;
    this.regionId = regionId;
    this.region = regionBrief(this.state, regionId);
    this.lineIndex = 0;
    this.lineT = 0;
    this.view = 'region';
    this.viewT = 0;
    this.hover = '';
  }

  backToMap() {
    this.view = 'map';
    this.viewT = 0;
    this.lineT = 0;
    this.region = null;
    this.regionId = '';
  }

  openAllocate() {
    if (!this.visible) return;
    if (this.signed && this.result) {
      this.view = 'feedback';
      this.viewT = 0;
      this.feedbackT = 0;
      this.stampT = 1;
      return;
    }
    this.view = 'allocate';
    this.viewT = 0;
    this.#refreshPreview();
  }

  autoFill() {
    if (this.signed) return;
    this.draft = autoAllocate(this.state).draft;
    this.#refreshPreview();
  }

  /** @param {string} regionId @param {string} resource */
  regionResourceAt(regionId, resource) {
    return this.draft?.[regionId]?.[resource] ?? 0;
  }

  /**
   * @param {string} regionId
   * @param {string} resource
   * @param {number} delta
   */
  bump(regionId, resource, delta) {
    if (this.signed || !REGION_BY_ID[regionId]) return false;
    if (!SUPPLY_RESOURCES.includes(/** @type {any} */ (resource))) return false;
    const current = this.regionResourceAt(regionId, resource);
    const next = Math.max(0, Math.min(this.issue[/** @type {keyof typeof this.issue} */ (resource)], current + delta));
    if (next === current) return false;
    this.draft[regionId][/** @type {keyof typeof this.draft[string]} */ (resource)] = next;
    this.#refreshPreview();
    return true;
  }

  /**
   * @param {string} regionId
   * @param {string} resource
   * @param {number} value
   */
  set(regionId, resource, value) {
    if (this.signed || !REGION_BY_ID[regionId]) return false;
    if (!SUPPLY_RESOURCES.includes(/** @type {any} */ (resource))) return false;
    this.draft[regionId][/** @type {keyof typeof this.draft[string]} */ (resource)] =
      Math.max(0, Math.min(this.issue[/** @type {keyof typeof this.issue} */ (resource)], Math.round(Number(value) || 0)));
    this.#refreshPreview();
    return true;
  }

  toggleLedger() {
    if (this.signed) return;
    this.ledgerPublic = !this.ledgerPublic;
    this.#refreshPreview();
  }

  /** 签发。重复调用返回已有结果。 */
  confirm() {
    if (this.signed && this.result) return this.result;
    if (!this.state) return null;
    const result = this.state.applyAllocation(this.draft, this.ledgerPublic);
    this.result = result;
    this.signed = true;
    this.draft = Object.fromEntries(
      Object.entries(result.effective).map(([id, value]) => [id, { ...value }]),
    );
    this.view = 'feedback';
    this.viewT = 0;
    this.feedbackT = 0;
    this.stampT = 0;
    return result;
  }

  finish() {
    if (!this.signed) return false;
    this.visible = false;
    const done = this.onDone;
    this.onDone = null;
    if (done) done();
    return true;
  }

  /** 空格/回车：地区里下一句，地图上打开分配，回执里继续。 */
  advance() {
    if (!this.visible) return false;
    if (this.view === 'region') {
      if (this.lineIndex + 1 < (this.region?.lines.length ?? 0)) {
        this.lineIndex += 1;
        this.lineT = 0;
      } else {
        this.backToMap();
      }
      return true;
    }
    if (this.view === 'allocate') {
      if (this.signed) this.finish();
      return true;
    }
    if (this.view === 'feedback') {
      return this.finish();
    }
    if (this.signed) return this.finish();
    this.openAllocate();
    return true;
  }

  /** Esc 只退一层，不跳过签发。 */
  escape() {
    if (!this.visible) return false;
    if (this.view === 'region') {
      this.backToMap();
      return true;
    }
    if (this.view === 'allocate') {
      this.backToMap();
      return true;
    }
    return this.view !== 'feedback';
  }

  /** @param {number} i */
  pick(i) {
    if (!this.visible) return false;
    if (this.view === 'map' && SUPPLY_REGIONS[i]) {
      this.openRegion(SUPPLY_REGIONS[i].id);
      return true;
    }
    return this.advance();
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  click(x, y) {
    if (!this.visible) return false;
    this.pressT = 0;
    if (this.view === 'map') {
      for (const region of SUPPLY_REGIONS) {
        if (this.#in(x, y, region)) {
          this.openRegion(region.id);
          return true;
        }
      }
      if (this.signed && this.#in(x, y, CONTINUE_BTN)) return this.finish();
      if (!this.signed && this.#in(x, y, ALLOC_BTN)) {
        this.openAllocate();
        return true;
      }
      return false;
    }
    if (this.view === 'region') {
      if (this.#in(x, y, BACK_MAP_BTN)) {
        this.backToMap();
        return true;
      }
      this.advance();
      return true;
    }
    if (this.view === 'allocate') {
      if (this.#in(x, y, BACK_BTN)) {
        this.backToMap();
        return true;
      }
      if (this.#in(x, y, AUTO_BTN)) {
        this.autoFill();
        return true;
      }
      if (this.#in(x, y, SIGN_BTN)) {
        this.confirm();
        return true;
      }
      if (this.#in(x, y, PUBLIC_BTN)) {
        if (!this.ledgerPublic) {
          this.ledgerPublic = true;
          this.#refreshPreview();
        }
        return true;
      }
      if (this.#in(x, y, SECRET_BTN)) {
        if (this.ledgerPublic) {
          this.ledgerPublic = false;
          this.#refreshPreview();
        }
        return true;
      }
      const step = this.#stepAt(x, y);
      if (step) {
        this.bump(step.regionId, step.resource, step.delta);
        return true;
      }
      return false;
    }
    if (this.view === 'feedback') {
      if (this.#in(x, y, FEED_NEXT) || this.feedbackT > 0.45) return this.finish();
      return true;
    }
    return false;
  }

  /** @param {number} x @param {number} y */
  move(x, y) {
    if (!this.visible) return;
    this.hover = '';
    this.hoverCell = '';
    if (this.view === 'map') {
      for (const region of SUPPLY_REGIONS) {
        if (this.#in(x, y, region)) {
          this.hover = region.id;
          return;
        }
      }
      if (this.signed && this.#in(x, y, CONTINUE_BTN)) this.hover = 'continue';
      else if (!this.signed && this.#in(x, y, ALLOC_BTN)) this.hover = 'allocate';
    } else if (this.view === 'region') {
      if (this.#in(x, y, BACK_MAP_BTN)) this.hover = 'back-map';
    } else if (this.view === 'allocate') {
      if (this.#in(x, y, SIGN_BTN)) this.hover = 'sign';
      else if (this.#in(x, y, AUTO_BTN)) this.hover = 'auto';
      else if (this.#in(x, y, BACK_BTN)) this.hover = 'back';
      else if (this.#in(x, y, PUBLIC_BTN)) this.hover = 'public';
      else if (this.#in(x, y, SECRET_BTN)) this.hover = 'secret';
      const step = this.#stepAt(x, y);
      if (step) this.hoverCell = `${step.regionId}:${step.resource}:${step.delta}`;
    } else if (this.view === 'feedback') {
      if (this.#in(x, y, FEED_NEXT)) this.hover = 'next';
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.visible) return;
    if (this.view === 'region') {
      this.#drawRegion(ctx);
      return;
    }
    this.#drawDesk(ctx);
    this.#drawPaper(ctx);
    if (this.view === 'map') this.#drawMap(ctx);
    else if (this.view === 'allocate') this.#drawAllocate(ctx);
    else this.#drawFeedback(ctx);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawDesk(ctx) {
    ctx.fillStyle = '#100c08';
    ctx.fillRect(0, 0, 480, 270);
    // 木纹
    for (let i = 0; i < 28; i += 1) {
      const y = (i * 37 + 11) % 270;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(120, 88, 52, 0.055)' : 'rgba(0, 0, 0, 0.10)';
      ctx.fillRect(0, y, 480, 1);
    }
    const g = ctx.createRadialGradient(240, 130, 40, 240, 130, 320);
    g.addColorStop(0, 'rgba(210, 160, 92, 0.10)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 480, 270);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawPaper(ctx) {
    fill(ctx, 'rgba(0, 0, 0, 0.40)', MAP.x + 5, MAP.y + 5, MAP.w, MAP.h);
    fill(ctx, PAPER, MAP.x, MAP.y, MAP.w, MAP.h);
    fill(ctx, 'rgba(255, 250, 228, 0.24)', MAP.x, MAP.y, MAP.w, 2);
    fill(ctx, 'rgba(70, 55, 34, 0.10)', MAP.x + 6, MAP.y + MAP.h - 4, MAP.w - 12, 1);
    // 折痕与污渍
    line(ctx, MAP.x + MAP.w / 2, MAP.y + 2, MAP.x + MAP.w / 2, MAP.y + MAP.h - 2, 'rgba(92, 72, 44, 0.12)');
    line(ctx, MAP.x + 2, MAP.y + 168, MAP.x + MAP.w - 2, MAP.y + 168, 'rgba(92, 72, 44, 0.08)');
    ctx.fillStyle = 'rgba(120, 90, 50, 0.07)';
    ctx.beginPath();
    ctx.arc(MAP.x + 402, MAP.y + 62, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawMap(ctx) {
    const day = this.day;
    text(ctx, '北岭城图', 34, 18, INK, FONT_24);
    text(ctx, `第 ${day} 天 · 围城第 ${16 + day} 天`, 34, 44, RED, FONT_12);
    text(
      ctx,
      `今日份额 粮 ${this.issue.food} · 煤 ${this.issue.coal} · 弹 ${this.issue.ammo}`,
      MAP.x + MAP.w - 14,
      20,
      INK_SOFT,
      FONT_12,
      'right',
    );
    text(
      ctx,
      `库存 粮 ${this.state?.foodDays ?? 0} · 煤 ${this.state?.coalDays ?? 0} · 弹 ${this.state?.ammoDays ?? 0} 天`,
      MAP.x + MAP.w - 14,
      38,
      'rgba(60,49,33,0.62)',
      FONT_12,
      'right',
    );

    // 城墙、河、铁路
    ctx.save();
    ctx.strokeStyle = 'rgba(76, 58, 34, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(44, 76);
    ctx.lineTo(92, 54);
    ctx.lineTo(170, 58);
    ctx.lineTo(222, 42);
    ctx.lineTo(316, 38);
    ctx.lineTo(424, 70);
    ctx.lineTo(430, 150);
    ctx.lineTo(398, 210);
    ctx.lineTo(290, 226);
    ctx.lineTo(158, 220);
    ctx.lineTo(58, 190);
    ctx.lineTo(40, 132);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(84, 106, 110, 0.18)';
    ctx.beginPath();
    ctx.moveTo(28, 170);
    ctx.bezierCurveTo(110, 158, 156, 190, 238, 196);
    ctx.bezierCurveTo(320, 202, 374, 188, 452, 202);
    ctx.lineTo(452, 210);
    ctx.bezierCurveTo(374, 198, 320, 212, 238, 206);
    ctx.bezierCurveTo(156, 200, 110, 168, 28, 180);
    ctx.closePath();
    ctx.fill();
    text(ctx, '北河', 286, 190, 'rgba(54, 80, 84, 0.55)', FONT_12);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(64, 52, 36, 0.50)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(34, 106);
    ctx.lineTo(128, 120);
    ctx.lineTo(196, 96);
    ctx.lineTo(264, 126);
    ctx.lineTo(330, 108);
    ctx.lineTo(444, 124);
    ctx.stroke();
    for (let x = 64; x < 440; x += 22) {
      ctx.fillStyle = 'rgba(64, 52, 36, 0.45)';
      ctx.fillRect(x, 116 + Math.sin(x * 0.07) * 7, 7, 1);
    }
    text(ctx, '铁路', 34, 90, 'rgba(64, 52, 36, 0.55)', FONT_12);
    ctx.restore();

    // 街区小格子
    ctx.fillStyle = 'rgba(70, 55, 36, 0.08)';
    for (let y = 72; y < 160; y += 12) {
      for (let x = 70; x < 410; x += 18) {
        if ((x > 190 && x < 310 && y > 46 && y < 112) || (x > 50 && x < 150 && y > 90)) continue;
        ctx.fillRect(x, y, 9, 5);
      }
    }

    for (const region of SUPPLY_REGIONS) this.#drawRegionMarker(ctx, region);

    // 底部
    if (this.signed) {
      text(ctx, '今天已签发。点地区仍可查看。', 34, 226, INK_SOFT, FONT_12);
      this.#button(ctx, CONTINUE_BTN, '继续 →', this.hover === 'continue', true);
    } else {
      text(ctx, '点地区看处境 · 然后分配物资', 34, 226, INK_SOFT, FONT_12);
      this.#button(ctx, ALLOC_BTN, '分配物资 →', this.hover === 'allocate', true);
    }
    text(ctx, '4 份 = 1 天', 34, 240, 'rgba(60,49,33,0.55)', FONT_12);
  }

  /** @param {CanvasRenderingContext2D} ctx @param {import('../game/Supplies.js').SupplyRegion} region */
  #drawRegionMarker(ctx, region) {
    const record = this.state?.allocations?.[this.day]?.result ?? null;
    const info = record?.byId?.[region.id] ?? null;
    const status = info
      ? (info.short > 0 ? 'short' : 'full')
      : (this.issue[region.id === 'front' ? 'ammo' : 'food'] <= 0 ? 'short' : 'lean');
    const tone = status === 'short' ? RED : status === 'full' ? GREEN : AMBER;
    const hot = this.hover === region.id;
    const pulse = 0.55 + Math.sin(this.t * 3.2 + region.x * 0.03) * 0.18;

    ctx.save();
    // 地区底纸
    fill(ctx, hot ? 'rgba(143, 47, 39, 0.12)' : 'rgba(255, 250, 232, 0.18)', region.x, region.y, region.w, region.h);
    ctx.strokeStyle = hot ? RED : 'rgba(84, 64, 40, 0.36)';
    ctx.lineWidth = hot ? 2 : 1;
    ctx.strokeRect(region.x + 0.5, region.y + 0.5, region.w - 1, region.h - 1);
    // 手绘阴影线
    ctx.strokeStyle = 'rgba(84, 64, 40, 0.12)';
    ctx.lineWidth = 1;
    for (let y = region.y + 6; y < region.y + region.h - 4; y += 7) {
      ctx.beginPath();
      ctx.moveTo(region.x + 4, y);
      ctx.lineTo(region.x + region.w - 6, y - 3);
      ctx.stroke();
    }

    // 图标
    this.#drawIcon(ctx, region.id, region.x + 14, region.y + 16, tone);

    text(ctx, region.label, region.x + 38, region.y + 7, INK, FONT_12);
    text(ctx, region.blurb, region.x + 38, region.y + 25, INK_SOFT, FONT_12);

    const need = region.needs;
    const needText = SUPPLY_RESOURCES
      .filter((resource) => need[resource] > 0)
      .map((resource) => `${RESOURCE_INFO[resource].label}${need[resource]}`)
      .join(' ');
    if (info) {
      const got = SUPPLY_RESOURCES
        .filter((resource) => need[resource] > 0)
        .map((resource) => `${RESOURCE_INFO[resource].label}${info.alloc[resource]}`)
        .join(' ');
      text(ctx, `得 ${got}`, region.x + 8, region.y + region.h - 20, tone, FONT_12);
    } else {
      text(ctx, `需 ${needText}`, region.x + 8, region.y + region.h - 20, 'rgba(60,49,33,0.74)', FONT_12);
    }
    ctx.fillStyle = info
      ? (status === 'short' ? RED : status === 'full' ? GREEN : AMBER)
      : `rgba(${status === 'short' ? '143,47,39' : '75,107,72'}, ${pulse})`;
    ctx.beginPath();
    ctx.arc(region.x + region.w - 12, region.y + 12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} id
   * @param {number} x
   * @param {number} y
   * @param {string} tone
   */
  #drawIcon(ctx, id, x, y, tone) {
    ctx.save();
    ctx.strokeStyle = tone;
    ctx.fillStyle = tone;
    ctx.lineWidth = 2;
    if (id === 'hospital') {
      ctx.fillRect(x - 2, y - 7, 4, 14);
      ctx.fillRect(x - 7, y - 2, 14, 4);
    } else if (id === 'streets') {
      for (let i = 0; i < 3; i += 1) {
        ctx.strokeRect(x - 8 + i * 6, y - 2 - (i % 2) * 3, 4, 8 + (i % 2) * 3);
      }
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 5);
      ctx.lineTo(x - 6, y - 9);
      ctx.lineTo(x - 2, y - 5);
      ctx.stroke();
    } else if (id === 'front') {
      // 沙袋与指向城内的箭头
      ctx.fillRect(x - 8, y, 16, 3);
      ctx.fillRect(x - 5, y - 4, 10, 3);
      ctx.beginPath();
      ctx.moveTo(x + 9, y - 6);
      ctx.lineTo(x + 1, y - 10);
      ctx.lineTo(x + 3, y - 3);
      ctx.closePath();
      ctx.fill();
    } else {
      // 水塔/烟囱
      ctx.strokeRect(x - 7, y - 7, 14, 6);
      ctx.fillRect(x - 4, y - 1, 2, 9);
      ctx.fillRect(x + 2, y - 1, 2, 9);
      ctx.fillRect(x - 8, y + 8, 16, 2);
    }
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawRegion(ctx) {
    const region = this.region ?? regionBrief(this.state, 'hospital');
    const img = this.images?.[region.image] ?? this.images?.['title-bg'] ?? null;
    const has = img ? drawCover(ctx, img, {
      zoom: 1.10 + Math.sin(this.t * 0.16) * 0.02,
      panX: region.id === 'streets' ? 12 : region.id === 'front' ? -10 : 0,
      panY: region.id === 'hospital' ? -8 : region.id === 'city' ? 4 : 0,
    }) : false;
    if (!has) {
      ctx.fillStyle = '#121417';
      ctx.fillRect(0, 0, 480, 270);
      ctx.fillStyle = 'rgba(180, 150, 100, 0.10)';
      for (let i = 0; i < 20; i += 1) ctx.fillRect(20 + i * 22, 40 + (i * 31) % 170, 3, 80);
    }
    ctx.fillStyle = TINT[region.id] ?? 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 0, 480, 270);
    drawVignette(ctx, 0.60);
    drawFilmGrain(ctx, this.t);
    if (region.id === 'streets' || region.id === 'front') drawSnow(ctx, this.t, 0.8);
    if (region.id === 'front') {
      const flash = Math.max(0, Math.sin(this.t * 0.9) - 0.72) / 0.28;
      if (flash > 0) {
        ctx.fillStyle = `rgba(255, 160, 80, ${0.06 * flash})`;
        ctx.fillRect(0, 0, 480, 270);
      }
    }

    ctx.fillStyle = 'rgba(4, 6, 8, 0.68)';
    ctx.fillRect(0, 0, 480, 34);
    ctx.fillRect(0, 168, 480, 102);
    ctx.fillStyle = 'rgba(201, 160, 90, 0.50)';
    ctx.fillRect(0, 34, 480, 1);
    ctx.fillRect(0, 168, 480, 1);

    text(ctx, region.title, 18, 4, '#eee3c9', FONT_24);
    ctx.font = FONT_24;
    const titleW = ctx.measureText(region.title).width;
    text(ctx, region.kicker, 30 + titleW, 10, 'rgba(210, 190, 150, 0.78)', FONT_12);
    this.#button(ctx, BACK_MAP_BTN, '返回城图', this.hover === 'back-map', false, false, true);

    const lines = region.lines;
    const shown = Math.min(this.lineIndex + 1, lines.length);
    let y = 180;
    for (let i = 0; i < shown; i += 1) {
      const current = i === shown - 1;
      text(
        ctx,
        fitLine(ctx, lines[i], 428, FONT_12),
        24,
        y,
        current ? '#f0e7d2' : 'rgba(220, 210, 190, 0.62)',
        FONT_12,
      );
      y += 18;
    }
    const pulse = 0.55 + Math.sin(this.t * 3) * 0.18;
    text(
      ctx,
      this.lineIndex + 1 < lines.length ? '点击下一句 · Esc 返回城图' : '点击返回城图',
      24,
      248,
      `rgba(220, 210, 190, ${pulse})`,
      FONT_12,
    );
    text(ctx, `${this.lineIndex + 1}/${lines.length}`, 456, 248, 'rgba(220, 210, 190, 0.65)', FONT_12, 'right');
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawAllocate(ctx) {
    const panel = { x: 18, y: 4, w: 444, h: 262 };
    fill(ctx, 'rgba(0, 0, 0, 0.52)', panel.x + 4, panel.y + 4, panel.w, panel.h);
    fill(ctx, PAPER_LIGHT, panel.x, panel.y, panel.w, panel.h);
    line(ctx, panel.x + 14, panel.y + 1, panel.x + 220, panel.y + 1, 'rgba(255, 250, 230, 0.55)');

    text(ctx, '物资分配', 30, 8, INK, FONT_24);
    text(ctx, `第 ${this.day} 天 · 围城第 ${16 + this.day} 天`, 30, 38, RED, FONT_12);
    text(
      ctx,
      `库存 粮 ${this.state?.foodDays ?? 0} 天 · 煤 ${this.state?.coalDays ?? 0} 天 · 弹 ${this.state?.ammoDays ?? 0} 天`,
      450,
      8,
      INK_SOFT,
      FONT_12,
      'right',
    );
    text(
      ctx,
      `今日份额 粮 ${this.issue.food} · 煤 ${this.issue.coal} · 弹 ${this.issue.ammo}`,
      450,
      24,
      INK_SOFT,
      FONT_12,
      'right',
    );
    text(ctx, '4 份 = 1 天', 450, 40, 'rgba(60,49,33,0.58)', FONT_12, 'right');

    // 口径开关
    text(ctx, '账面口径', 30, 62, INK_SOFT, FONT_12);
    this.#toggle(ctx, PUBLIC_BTN, '公布实数', this.ledgerPublic, this.hover === 'public');
    this.#toggle(ctx, SECRET_BTN, '内部掌握', !this.ledgerPublic, this.hover === 'secret');
    text(ctx, '公布会稳供应、涨真相；隐瞒会保秩序、压真相。', 30, 82, 'rgba(60,49,33,0.62)', FONT_12);

    // 表头
    const headY = 98;
    text(ctx, '地区 / 最低需求', 30, headY, 'rgba(60,49,33,0.72)', FONT_12);
    for (let r = 0; r < SUPPLY_RESOURCES.length; r += 1) {
      const resource = SUPPLY_RESOURCES[r];
      text(ctx, `${RESOURCE_INFO[resource].label} ${this.issue[resource]} 份`, CELL_X[r], headY, INK, FONT_12, 'center');
    }
    line(ctx, 28, headY + 12, 450, headY + 12, 'rgba(90, 70, 42, 0.30)');

    for (let i = 0; i < SUPPLY_REGIONS.length; i += 1) {
      this.#drawAllocRow(ctx, SUPPLY_REGIONS[i], i);
    }

    const rem = this.remaining();
    const remText = `未分配 粮 ${rem.food} · 煤 ${rem.coal} · 弹 ${rem.ammo} · 自动归城邦`;
    text(ctx, remText, 30, 224, rem.food + rem.coal + rem.ammo > 0 ? RED : GREEN, FONT_12);

    const preview = this.preview;
    if (preview) {
      const first = fitLine(ctx, compactDelta(preview), 418, FONT_12);
      text(ctx, first, 30, 238, INK, FONT_12);
    }

    this.#button(ctx, AUTO_BTN, '按最低需求', this.hover === 'auto', false, true);
    this.#button(ctx, BACK_BTN, '返回地图', this.hover === 'back', false, true);
    this.#button(ctx, SIGN_BTN, '签发', this.hover === 'sign', true, true);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {import('../game/Supplies.js').SupplyRegion} region
   * @param {number} index
   */
  #drawAllocRow(ctx, region, index) {
    const y = ROW_Y[index];
    const rowH = 26;
    fill(ctx, index % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(120, 96, 58, 0.05)', 28, y - 2, 424, rowH);
    text(ctx, region.label, 30, y + 1, INK, FONT_12);
    const needs = SUPPLY_RESOURCES
      .filter((resource) => region.needs[resource] > 0)
      .map((resource) => `${RESOURCE_INFO[resource].label}${region.needs[resource]}`)
      .join(' ');
    text(ctx, `需 ${needs}`, 30, y + 14, 'rgba(60,49,33,0.64)', FONT_12);

    for (let r = 0; r < SUPPLY_RESOURCES.length; r += 1) {
      const resource = SUPPLY_RESOURCES[r];
      const value = this.regionResourceAt(region.id, resource);
      const need = region.needs[resource];
      const x = CELL_X[r] - STEP_W / 2;
      const cy = y + 3;
      const minus = { x, y: cy, w: 14, h: 16 };
      const plus = { x: x + STEP_W - 14, y: cy, w: 14, h: 16 };
      const over = need > 0 && value > need;
      const short = need > 0 && value < need;
      this.#step(ctx, minus, '-', this.hoverCell === `${region.id}:${resource}:-1`, value > 0);
      this.#step(ctx, plus, '+', this.hoverCell === `${region.id}:${resource}:1`, value < this.issue[resource]);
      const shown = need > 0 ? `${value}/${need}` : String(value);
      text(ctx, shown, x + STEP_W / 2, cy + 2, short ? RED : over ? GREEN : INK, FONT_12, 'center');
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawFeedback(ctx) {
    const panel = { x: 24, y: 16, w: 432, h: 240 };
    fill(ctx, 'rgba(0, 0, 0, 0.58)', panel.x + 5, panel.y + 5, panel.w, panel.h);
    fill(ctx, PAPER_LIGHT, panel.x, panel.y, panel.w, panel.h);
    text(ctx, '签发回执', 40, 24, INK, FONT_24);
    text(ctx, `第 ${this.day} 天 · 围城第 ${16 + this.day} 天`, 40, 50, RED, FONT_12);
    text(
      ctx,
      this.ledgerPublic ? '口径：公布实数' : '口径：内部掌握',
      440,
      28,
      INK_SOFT,
      FONT_12,
      'right',
    );

    const result = this.result;
    const lines = result ? feedbackLines(result) : [];
    let y = 76;
    for (let i = 0; i < lines.length; i += 1) {
      const rows = wrapText(ctx, lines[i], 278).slice(0, 2);
      for (const row of rows) {
        text(ctx, row, 40, y, i === lines.length - 1 ? RED : INK, FONT_12);
        y += 15;
      }
      y += 2;
    }

    if (result) {
      line(ctx, 40, 194, 440, 194, 'rgba(90, 70, 42, 0.28)');
      text(ctx, fitLine(ctx, compactDelta(result), 396, FONT_12), 40, 200, INK_SOFT, FONT_12);
      if (result.coupRiskAdded > 0) {
        text(ctx, '哗变风险上升', 40, 218, RED, FONT_12);
      } else {
        text(ctx, '哗变风险未上升', 40, 218, GREEN, FONT_12);
      }
    }

    // 红章
    const stamp = Math.min(1, this.stampT);
    ctx.save();
    ctx.translate(panel.x + panel.w - 70, panel.y + 104);
    ctx.rotate(-0.16);
    ctx.scale(0.7 + stamp * 0.3, 0.7 + stamp * 0.3);
    ctx.globalAlpha = 0.35 + stamp * 0.55;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 3;
    ctx.strokeRect(-46, -26, 92, 52);
    text(ctx, '已签发', 0, -16, RED, FONT_24, 'center');
    text(ctx, `第 ${this.day} 天`, 0, 10, RED, FONT_12, 'center');
    ctx.restore();

    this.#button(ctx, FEED_NEXT, '继续 →', this.hover === 'next', true);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number,w:number,h:number}} box
   * @param {string} label
   * @param {boolean} hot
   * @param {boolean} primary
   * @param {boolean} [small]
   * @param {boolean} [light] 深色区域上的次要按钮
   */
  #button(ctx, box, label, hot, primary, small = false, light = false) {
    const bg = primary
      ? (hot ? 'rgba(143, 47, 39, 0.88)' : 'rgba(143, 47, 39, 0.72)')
      : (hot ? 'rgba(255, 250, 230, 0.34)' : 'rgba(255, 250, 230, 0.16)');
    fill(ctx, bg, box.x, box.y, box.w, box.h);
    ctx.strokeStyle = primary || light ? 'rgba(244, 226, 198, 0.82)' : 'rgba(90, 70, 42, 0.44)';
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    text(
      ctx,
      label,
      box.x + box.w / 2,
      box.y + box.h / 2 - 5,
      primary || light ? '#f4e6ce' : INK,
      FONT_12,
      'center',
    );
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number,w:number,h:number}} box
   * @param {string} label
   * @param {boolean} active
   * @param {boolean} hot
   */
  #toggle(ctx, box, label, active, hot) {
    fill(ctx, active ? 'rgba(143, 47, 39, 0.78)' : hot ? 'rgba(255, 250, 230, 0.32)' : 'rgba(255, 250, 230, 0.14)', box.x, box.y, box.w, box.h);
    ctx.strokeStyle = active ? 'rgba(244, 226, 198, 0.80)' : 'rgba(90, 70, 42, 0.38)';
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    text(ctx, label, box.x + box.w / 2, box.y + 3, active ? '#f4e6ce' : INK, FONT_12, 'center');
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number,w:number,h:number}} box
   * @param {string} label
   * @param {boolean} hot
   * @param {boolean} enabled
   */
  #step(ctx, box, label, hot, enabled) {
    fill(ctx, hot && enabled ? 'rgba(143, 47, 39, 0.70)' : 'rgba(255, 250, 230, 0.22)', box.x, box.y, box.w, box.h);
    ctx.strokeStyle = enabled ? 'rgba(90, 70, 42, 0.48)' : 'rgba(90, 70, 42, 0.16)';
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    text(ctx, label, box.x + box.w / 2, box.y + 3, enabled ? INK : 'rgba(60,49,33,0.22)', FONT_12, 'center');
  }

  /**
   * @param {number} x @param {number} y
   * @returns {{ regionId: string, resource: string, delta: number } | null}
   */
  #stepAt(x, y) {
    for (let i = 0; i < SUPPLY_REGIONS.length; i += 1) {
      const rowY = ROW_Y[i] + 3;
      for (let r = 0; r < SUPPLY_RESOURCES.length; r += 1) {
        const bx = CELL_X[r] - STEP_W / 2;
        if (x >= bx && x <= bx + 14 && y >= rowY && y <= rowY + 16) {
          return { regionId: SUPPLY_REGIONS[i].id, resource: SUPPLY_RESOURCES[r], delta: -1 };
        }
        if (x >= bx + STEP_W - 14 && x <= bx + STEP_W && y >= rowY && y <= rowY + 16) {
          return { regionId: SUPPLY_REGIONS[i].id, resource: SUPPLY_RESOURCES[r], delta: 1 };
        }
      }
    }
    return null;
  }

  /**
   * @param {number} x @param {number} y
   * @param {{x:number,y:number,w:number,h:number}} box
   */
  #in(x, y, box) {
    return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  }

  snapshot() {
    return {
      visible: this.visible,
      view: this.view,
      day: this.day,
      issue: { ...this.issue },
      draft: Object.fromEntries(Object.entries(this.draft).map(([id, value]) => [id, { ...value }])),
      remaining: this.remaining(),
      ledgerPublic: this.ledgerPublic,
      signed: this.signed,
      region: this.region
        ? { id: this.region.id, title: this.region.title, lines: [...this.region.lines], lineIndex: this.lineIndex }
        : null,
      preview: this.preview
        ? {
            stats: { ...this.preview.stats },
            factions: { ...this.preview.factions },
            regions: this.preview.regions.map((region) => ({
              id: region.id, short: region.short, extra: region.extra, score: region.score, status: region.status,
            })),
          }
        : null,
      result: this.result
        ? {
            stats: { ...this.result.stats },
            factions: { ...this.result.factions },
            regions: this.result.regions.map((region) => ({
              id: region.id, short: region.short, extra: region.extra, score: region.score, status: region.status,
              alloc: { ...region.alloc },
            })),
            ledgerPublic: this.result.ledgerPublic,
            coupRiskAdded: this.result.coupRiskAdded,
            feedback: feedbackLines(this.result),
          }
        : null,
    };
  }

  debug() {
    return {
      snapshot: () => this.snapshot(),
      openRegion: (id) => this.openRegion(String(id)),
      openAllocate: () => this.openAllocate(),
      backToMap: () => this.backToMap(),
      auto: () => this.autoFill(),
      set: (regionId, resource, value) => this.set(String(regionId), String(resource), Number(value)),
      bump: (regionId, resource, delta) => this.bump(String(regionId), String(resource), Number(delta)),
      toggleLedger: () => this.toggleLedger(),
      confirm: () => this.confirm(),
      advance: () => this.advance(),
      finish: () => this.finish(),
      close: () => {
        this.visible = false;
      },
    };
  }
}

/** @param {CanvasRenderingContext2D} ctx */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** @param {CanvasRenderingContext2D} ctx */
function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** 预览只保留最关键的几项，避免一行塞不下。 */
function compactDelta(result) {
  return previewLine(result).split(' · ').slice(0, 4).join(' · ');
}

/**
 * 一行放不下时截断并加省略号，保证排版不溢出。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {number} maxWidth
 * @param {string} font
 */
function fitLine(ctx, value, maxWidth, font = FONT_12) {
  ctx.font = font;
  const rows = wrapText(ctx, String(value), maxWidth);
  if (rows.length <= 1) return rows[0] ?? '';
  let row = rows[0];
  while (row && ctx.measureText(`${row}…`).width > maxWidth) row = row.slice(0, -1);
  return `${row}…`;
}

/** @param {CanvasRenderingContext2D} ctx */
function text(ctx, value, x, y, color, font = FONT_12, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(String(value), Math.round(x), Math.round(y));
}
