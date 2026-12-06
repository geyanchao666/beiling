// @ts-check

import { wrapText } from './text.js';

const FONT_24 = '24px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

const CARDS = [
  { x: 24, y: 52, w: 210, h: 78 },
  { x: 246, y: 52, w: 210, h: 78 },
  { x: 24, y: 140, w: 210, h: 78 },
  { x: 246, y: 140, w: 210, h: 78 },
];

/**
 * 第 11 天的四条路：一张摊在桌上的城防图。
 * 不是抽象菜单：每条路都写出代价与解锁条件，锁住的路仍然可读。
 */
export class RouteBoard {
  constructor() {
    this.visible = false;
    this.t = 0;
    /** @type {{ id: string, label: string, sub: string, note: string, color?: string }[]} */
    this.routes = [];
    /** @type {Record<string, { ok: boolean, reason: string }>} */
    this.availability = {};
    this.hover = -1;
    this.index = 0;
    /** @type {((route: { id: string }) => void) | null} */
    this.onPick = null;
  }

  /**
   * @param {{
   *   routes: { id: string, label: string, sub: string, note: string, color?: string }[],
   *   availability: Record<string, { ok: boolean, reason: string }>,
   *   onPick: (route: { id: string }) => void,
   * }} opts
   */
  open({ routes, availability, onPick }) {
    this.routes = routes;
    this.availability = availability;
    this.onPick = onPick;
    this.visible = true;
    this.t = 0;
    this.hover = -1;
    this.index = 0;
  }

  close() {
    this.visible = false;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.visible) this.t += dt;
  }

  ready() {
    return this.visible && this.t >= 0.25;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  hitTest(x, y) {
    if (!this.visible) return -1;
    for (let i = 0; i < this.routes.length; i += 1) {
      const c = CARDS[i];
      if (!c) continue;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i;
    }
    return -1;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  move(x, y) {
    if (!this.visible) return;
    const i = this.hitTest(x, y);
    if (i >= 0) {
      this.hover = i;
      this.index = i;
    } else {
      this.hover = -1;
    }
  }

  /** @param {number} i */
  pick(i) {
    if (!this.ready()) return;
    const route = this.routes[i];
    if (!route) return;
    if (!this.availability[route.id]?.ok) return;
    this.visible = false;
    this.onPick?.(route);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  click(x, y) {
    const i = this.hitTest(x, y);
    if (i < 0) return false;
    this.pick(i);
    return true;
  }

  snapshot() {
    return {
      visible: this.visible,
      hover: this.hover,
      index: this.index,
      routes: this.routes.map((route) => ({
        ...route,
        ...(this.availability[route.id] ?? { ok: false, reason: '不可用' }),
      })),
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;
    const p = Math.min(1, this.t / 0.3);

    ctx.fillStyle = `rgba(2, 4, 7, ${0.78 * p})`;
    ctx.fillRect(0, 0, 480, 270);

    // 桌面上摊开的图纸
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(18, 12, 448, 242);
    ctx.fillStyle = 'rgba(18, 24, 25, 0.96)';
    ctx.fillRect(14, 8, 448, 242);
    ctx.strokeStyle = 'rgba(201, 160, 90, 0.35)';
    ctx.strokeRect(14.5, 8.5, 447, 241);

    // 图上淡淡的等高线和一条南北轴线
    ctx.strokeStyle = 'rgba(120, 145, 140, 0.13)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.ellipse(240, 132, 120 + i * 22, 58 + i * 12, -0.08, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(181, 83, 60, 0.22)';
    ctx.beginPath();
    ctx.moveTo(240, 28);
    ctx.lineTo(240, 236);
    ctx.stroke();

    ctx.font = FONT_24;
    ctx.fillStyle = '#e8dfc8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('四条路', 28, 18);
    ctx.font = FONT_8;
    ctx.fillStyle = 'rgba(201, 160, 90, 0.92)';
    ctx.fillText('第 11 天 · 解冻前四天 · 委员会最后一次表决', 126, 28);

    for (let i = 0; i < this.routes.length; i += 1) {
      const route = this.routes[i];
      const c = CARDS[i];
      if (!c) continue;
      const av = this.availability[route.id] ?? { ok: false, reason: '不可用' };
      const active = this.hover === i || this.index === i;
      const color = route.color ?? '#8a6d5a';

      ctx.fillStyle = active ? 'rgba(36, 42, 41, 0.98)' : 'rgba(12, 16, 17, 0.88)';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = av.ok
        ? (active ? color : 'rgba(201, 160, 90, 0.34)')
        : 'rgba(110, 110, 105, 0.28)';
      ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      ctx.fillStyle = av.ok ? color : 'rgba(100, 100, 95, 0.55)';
      ctx.fillRect(c.x, c.y, 3, c.h);

      ctx.font = FONT_12;
      ctx.fillStyle = av.ok ? '#e8dfc8' : 'rgba(180, 175, 160, 0.55)';
      ctx.fillText(route.label, c.x + 12, c.y + 8);
      ctx.font = FONT_8;
      ctx.fillStyle = av.ok ? 'rgba(224, 211, 180, 0.78)' : 'rgba(150, 145, 132, 0.5)';
      const subs = wrapText(ctx, route.sub, c.w - 24);
      for (let line = 0; line < Math.min(2, subs.length); line += 1) {
        ctx.fillText(subs[line], c.x + 12, c.y + 24 + line * 10);
      }

      ctx.fillStyle = av.ok ? 'rgba(201, 160, 90, 0.7)' : 'rgba(120, 115, 105, 0.55)';
      ctx.fillText(av.ok ? route.note : av.reason, c.x + 12, c.y + 48);
      ctx.fillStyle = av.ok ? 'rgba(224, 211, 180, 0.52)' : 'rgba(140, 135, 122, 0.42)';
      ctx.fillText(av.ok ? '可走' : '锁住', c.x + c.w - 12, c.y + 8);

      // 路线示意：从城中心伸向四个方向
      ctx.strokeStyle = av.ok ? `${color}99` : 'rgba(90, 90, 85, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(240, 132);
      const tx = c.x + c.w / 2;
      const ty = c.y + c.h / 2;
      ctx.lineTo(240 + (tx - 240) * 0.45, 132 + (ty - 132) * 0.45);
      ctx.stroke();
      ctx.fillStyle = av.ok ? color : 'rgba(90, 90, 85, 0.35)';
      ctx.beginPath();
      ctx.arc(tx, ty, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    const pulse = 0.42 + Math.sin(this.t * 3) * 0.18;
    ctx.font = FONT_8;
    ctx.fillStyle = `rgba(224, 211, 180, ${pulse})`;
    ctx.fillText('点击一条可走的路 · 1–4 选择 · 锁住的路需要前面的筹码', 28, 234);
    ctx.restore();
  }
}
