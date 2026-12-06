// @ts-check

const FONT_12 = '12px "Fusion Pixel 12px Monospaced SC", monospace';
const FONT_8 = '8px "Fusion Pixel 8px Monospaced SC", monospace';

// 校样夹：压在桌面下沿，上缘略高过桌沿；内页三张长条校样。
const FOLDER = Object.freeze({ x: 72, y: 162, w: 336, h: 88 });
const PROOF_X = 94;
const PROOF_W = 292;
const PROOF_Y0 = 185;
const PROOF_H = 19;
const PROOF_STEP = 22;
// 三张校样不是一刀切：长短、左右错开，才像随手夹进去的纸。
const PROOF_LAYOUT = Object.freeze([
  { x: 99, w: 283 },
  { x: 108, w: 270 },
  { x: 102, w: 280 },
]);

const OPEN_DUR = 0.30;
const STAMP_AT = 0.18;
const FADE_AT = 0.48;
const PICK_DUR = 0.62;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number }[]} points
 * @param {string} color
 */
function poly(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
}

/**
 * 桌面上的校样夹。点开红绳、翻开皮夹，三张长条校样滑出来；
 * 选一张，红笔下划，盖红印。不是三份小头版并排。
 */
export class HeadlineChoice {
  constructor() {
    /** @type {{ id: string, headline: string, sub?: string }[]} */
    this.options = [];
    this.prompt = '';
    this.visible = false;
    this.hover = -1;
    this.index = 0;
    this.blink = 0;
    this.t = 0;
    this.openT = 0;
    this.confirming = false;
    this.confirmT = 0;
    this.chosen = -1;
    /** @type {((option: { id: string, headline: string, sub?: string }) => void) | null} */
    this.onPick = null;
  }

  /**
   * @param {string} prompt
   * @param {{ id: string, headline: string, sub?: string }[]} options
   * @param {(option: { id: string, headline: string, sub?: string }) => void} onPick
   */
  open(prompt, options, onPick) {
    this.prompt = prompt;
    this.options = options;
    this.onPick = onPick;
    this.visible = true;
    this.hover = -1;
    this.index = 0;
    this.blink = 0;
    this.t = 0;
    this.openT = 0;
    this.confirming = false;
    this.confirmT = 0;
    this.chosen = -1;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    this.blink += dt;
    if (this.openT < 1) this.openT = Math.min(1, this.openT + dt / OPEN_DUR);

    if (!this.confirming) return;
    this.confirmT += dt;
    if (this.confirmT < PICK_DUR) return;

    // 动画放完再交出结果，让“盖章”真的落在纸上。
    const option = this.options[this.chosen];
    this.visible = false;
    this.confirming = false;
    const pick = this.onPick;
    this.onPick = null;
    if (pick && option) pick(option);
  }

  snapshot() {
    return {
      visible: this.visible,
      index: this.index,
      prompt: this.prompt,
      options: this.options.map((option) => option.id),
      confirming: this.confirming,
      chosen: this.chosen,
    };
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  setHover(x, y) {
    if (!this.visible || this.confirming) return;
    this.hover = this.hitTest(x, y);
    if (this.hover >= 0) this.index = this.hover;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  hitTest(x, y) {
    if (!this.visible || this.confirming) return -1;
    // 开夹的前 0.16 秒不接点击，避免点到还没露出来的校样。
    if (this.openT < 0.55) return -1;
    if (x < 86 || x > 394) return -1;
    for (let i = 0; i < this.options.length && i < 3; i += 1) {
      const y0 = PROOF_Y0 + i * PROOF_STEP;
      if (y >= y0 - 4 && y <= y0 + PROOF_H + 3) return i;
    }
    return -1;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  clickAt(x, y) {
    const i = this.hitTest(x, y);
    if (i < 0) return false;
    this.index = i;
    this.confirm();
    return true;
  }

  confirm() {
    if (!this.visible || this.confirming) return;
    const option = this.options[this.index];
    if (!option) return;
    this.confirming = true;
    this.confirmT = 0;
    this.chosen = this.index;
    // 键盘 1/2/3 可能在开夹动画中途按下：直接展开，别让章盖在合着的皮夹上。
    this.openT = 1;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    if (!this.visible) return;

    const e = easeOutCubic(this.openT);
    const exitA = this.confirming
      ? 1 - clamp01((this.confirmT - FADE_AT) / (PICK_DUR - FADE_AT))
      : 1;

    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * exitA;

    // 压暗桌面，让皮夹成为焦点；窗和屋子仍留在画面里。
    const dim = ctx.createLinearGradient(0, 146, 0, 270);
    dim.addColorStop(0, 'rgba(2, 4, 7, 0)');
    dim.addColorStop(0.30, `rgba(2, 4, 7, ${0.24 * e})`);
    dim.addColorStop(1, `rgba(2, 4, 7, ${0.56 * e})`);
    ctx.fillStyle = dim;
    ctx.fillRect(0, 146, 480, 124);

    this.#drawShadow(ctx);
    this.#drawInside(ctx);
    this.#drawProofs(ctx);
    this.#drawFlap(ctx, e);
    // 下沿包角属于皮壳，不跟折页一起被裁掉。
    this.#drawCorner(ctx, FOLDER.x, FOLDER.y + FOLDER.h, 1, -1);
    this.#drawCorner(ctx, FOLDER.x + FOLDER.w, FOLDER.y + FOLDER.h, -1, -1);
    this.#drawLooseString(ctx, e);
    this.#drawPencil(ctx);
    this.#drawStamp(ctx);

    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawShadow(ctx) {
    poly(ctx, [
      { x: FOLDER.x + 12, y: FOLDER.y + 8 },
      { x: FOLDER.x + FOLDER.w - 12, y: FOLDER.y + 8 },
      { x: FOLDER.x + FOLDER.w + 8, y: FOLDER.y + FOLDER.h + 6 },
      { x: FOLDER.x - 8, y: FOLDER.y + FOLDER.h + 6 },
    ], 'rgba(0, 0, 0, 0.38)');
    fill(ctx, 'rgba(0, 0, 0, 0.34)', FOLDER.x - 4, FOLDER.y + FOLDER.h - 2, FOLDER.w + 8, 5);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawInside(ctx) {
    // 实体皮壳：翻开后仍有一圈厚皮边，不是一张浮在桌上的内页。
    this.#outerPath(ctx);
    const shell = ctx.createLinearGradient(0, FOLDER.y, 0, FOLDER.y + FOLDER.h);
    shell.addColorStop(0, '#3a2418');
    shell.addColorStop(0.45, '#2a1812');
    shell.addColorStop(1, '#1a0d09');
    ctx.fillStyle = shell;
    ctx.fill();

    // 皮壳侧边的细纹，避免一圈死棕
    for (let i = 0; i < 4; i += 1) {
      const yy = FOLDER.y + 14 + i * 18;
      ctx.strokeStyle = 'rgba(90, 60, 40, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(FOLDER.x + 4, yy);
      ctx.quadraticCurveTo(FOLDER.x + 8, yy + 2, FOLDER.x + 13, yy + 1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(FOLDER.x + FOLDER.w - 4, yy);
      ctx.quadraticCurveTo(FOLDER.x + FOLDER.w - 8, yy + 2, FOLDER.x + FOLDER.w - 13, yy + 1);
      ctx.stroke();
    }

    // 皮壳左侧的台灯暖边、右侧的窗冷边
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 205, 130, 0.28)';
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 14, FOLDER.y);
    ctx.lineTo(FOLDER.x, FOLDER.y + FOLDER.h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 190, 210, 0.18)';
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + FOLDER.w - 14, FOLDER.y);
    ctx.lineTo(FOLDER.x + FOLDER.w, FOLDER.y + FOLDER.h);
    ctx.stroke();

    // 外圈缝线
    ctx.save();
    this.#outerPath(ctx);
    ctx.clip();
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(214, 178, 120, 0.22)';
    ctx.strokeRect(FOLDER.x + 5, FOLDER.y + 5, FOLDER.w - 10, FOLDER.h - 10);
    ctx.setLineDash([]);
    ctx.restore();

    this.#insidePath(ctx);
    ctx.save();
    ctx.clip();

    // 皮壳到内衬之间的一圈暗边
    this.#outerPath(ctx);
    ctx.strokeStyle = 'rgba(10, 5, 3, 0.7)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const lining = ctx.createLinearGradient(0, FOLDER.y, 0, FOLDER.y + FOLDER.h);
    lining.addColorStop(0, '#1c100d');
    lining.addColorStop(0.35, '#2e1b15');
    lining.addColorStop(1, '#3a231b');
    ctx.fillStyle = lining;
    ctx.fillRect(FOLDER.x, FOLDER.y, FOLDER.w, FOLDER.h);

    // 内衬皮革的细纹
    for (let i = 0; i < 9; i += 1) {
      const y = FOLDER.y + 8 + i * 9;
      ctx.strokeStyle = `rgba(120, 80, 55, ${0.05 + (i % 3) * 0.015})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(FOLDER.x + 10, y);
      ctx.bezierCurveTo(160, y + 2, 320, y - 1, FOLDER.x + FOLDER.w - 8, y + 1);
      ctx.stroke();
    }

    // 折页压在里面的阴影
    const shade = ctx.createLinearGradient(0, FOLDER.y, 0, FOLDER.y + 26);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(FOLDER.x, FOLDER.y, FOLDER.w, 26);

    // 内衬缝线
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(206, 176, 126, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(FOLDER.x + 9, FOLDER.y + 7, FOLDER.w - 18, FOLDER.h - 13);
    ctx.setLineDash([]);
    ctx.restore();

    // 内页纸叠的侧边：让皮夹里像真夹着一叠纸。
    this.#insidePath(ctx);
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 3; i += 1) {
      fill(ctx, 'rgba(216, 207, 180, 0.16)', FOLDER.x + 10 + i * 2, FOLDER.y + 24, 1, 56);
      fill(ctx, 'rgba(216, 207, 180, 0.12)', FOLDER.x + FOLDER.w - 12 - i * 2, FOLDER.y + 24, 1, 56);
    }
    // 右上角的旧墨渍与烫金小字
    ctx.fillStyle = 'rgba(18, 24, 30, 0.30)';
    ctx.beginPath();
    ctx.ellipse(362, 177, 10, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 下沿的皮革厚度：一条暖高光、一条暗边
    fill(ctx, 'rgba(255, 205, 130, 0.18)', FOLDER.x + 6, FOLDER.y + FOLDER.h - 2, FOLDER.w - 12, 1);
    fill(ctx, 'rgba(0, 0, 0, 0.55)', FOLDER.x + 4, FOLDER.y + FOLDER.h - 1, FOLDER.w - 8, 1);

    this.#insidePath(ctx);
    ctx.strokeStyle = 'rgba(214, 168, 110, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(206, 176, 126, 0.18)';
    ctx.stroke();
    ctx.setLineDash([]);

    this.#drawPromptNote(ctx);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #outerPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 14, FOLDER.y);
    ctx.lineTo(FOLDER.x + FOLDER.w - 14, FOLDER.y);
    ctx.lineTo(FOLDER.x + FOLDER.w, FOLDER.y + FOLDER.h);
    ctx.lineTo(FOLDER.x, FOLDER.y + FOLDER.h);
    ctx.closePath();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #insidePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(FOLDER.x + 18, FOLDER.y + 2);
    ctx.lineTo(FOLDER.x + FOLDER.w - 18, FOLDER.y + 2);
    ctx.lineTo(FOLDER.x + FOLDER.w - 6, FOLDER.y + FOLDER.h - 2);
    ctx.lineTo(FOLDER.x + 6, FOLDER.y + FOLDER.h - 2);
    ctx.closePath();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawPromptNote(ctx) {
    const x = 150;
    const y = 173;
    const w = 180;
    const h = 12;

    fill(ctx, 'rgba(0, 0, 0, 0.35)', x + 1, y + 2, w, h);
    fill(ctx, '#a89d82', x, y, w, h);
    fill(ctx, '#d8cfb4', x + 1, y + 1, w - 2, h - 2);
    fill(ctx, '#eee5cc', x + 1, y + 1, w - 2, 1);
    fill(ctx, '#9d9178', x + 1, y + h - 1, w - 2, 1);

    // 右上角折角，像从本子上撕下来的一页
    poly(ctx, [
      { x: x + w - 5, y },
      { x: x + w, y },
      { x: x + w, y: y + 5 },
    ], '#b1a68a');
    fill(ctx, 'rgba(255, 245, 220, 0.45)', x + w - 4, y + 1, 3, 1);

    // 红头图钉
    ctx.fillStyle = '#8f2f27';
    ctx.beginPath();
    ctx.arc(x + 7, y + 6, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c25a48';
    ctx.fillRect(x + 6, y + 5, 1, 1);

    ctx.font = FONT_8;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#3a3024';
    ctx.fillText(this.prompt, x + w / 2 + 4, y + 2);
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawProofs(ctx) {
    this.#insidePath(ctx);
    ctx.save();
    ctx.clip();

    const count = Math.min(3, this.options.length);
    for (let i = 0; i < count; i += 1) {
      const active = !this.confirming && (i === this.hover || i === this.index);
      const chosen = this.confirming && i === this.chosen;
      let y = PROOF_Y0 + i * PROOF_STEP;
      if (chosen) {
        y += 2 + easeOutCubic(clamp01(this.confirmT / 0.3)) * 5;
      } else if (active) {
        y -= 2;
      }
      // 没选中的校样留在夹子里，只压暗；整叠纸突然消失会像空抽屉。
      const alpha = this.confirming && !chosen
        ? 1 - 0.75 * clamp01((this.confirmT - 0.04) / 0.22)
        : 1;
      const layout = PROOF_LAYOUT[i] ?? { x: PROOF_X, w: PROOF_W };
      this.#drawProof(ctx, this.options[i], i, layout.x, layout.w, y, active, chosen, alpha);
    }
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ id: string, headline: string, sub?: string }} opt
   * @param {number} i
   * @param {number} x
   * @param {number} w
   * @param {number} y
   * @param {boolean} active
   * @param {boolean} chosen
   * @param {number} alpha
   */
  #drawProof(ctx, opt, i, x, w, y, active, chosen, alpha) {
    const h = PROOF_H;
    const paper = ['#d8cfb4', '#dcd3b8', '#d5ccb1'][i] ?? '#d8cfb4';

    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * alpha;

    // 纸片投影与纸边；左暖右冷，纸才不会像贴上去的白条。
    fill(ctx, 'rgba(0, 0, 0, 0.45)', x + 2, y + 2, w, h);
    fill(ctx, '#a89b80', x, y, w, h);
    const pg = ctx.createLinearGradient(x, y, x + w, y);
    pg.addColorStop(0, active || chosen ? '#ece3ca' : '#ddd4b9');
    pg.addColorStop(0.55, active || chosen ? '#e8dfc7' : paper);
    pg.addColorStop(1, active || chosen ? '#e2d9c1' : '#d2c9ae');
    ctx.fillStyle = pg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    fill(ctx, '#f0e7d0', x + 1, y + 1, w - 2, 1);
    fill(ctx, '#9d9178', x + 1, y + h - 1, w - 2, 1);
    fill(ctx, 'rgba(255, 205, 130, 0.16)', x + 1, y + 2, 2, h - 4);
    fill(ctx, 'rgba(120, 160, 190, 0.08)', x + w - 3, y + 2, 2, h - 4);

    // 红色校样边线 + 圈号：像校对员在纸边做的记号，不是表格。
    fill(ctx, '#8f2f27', x + 4, y + 3, 2, h - 6);
    fill(ctx, 'rgba(255, 240, 210, 0.35)', x + 4, y + 3, 1, h - 6);
    ctx.strokeStyle = active || chosen ? 'rgba(143, 47, 39, 0.80)' : 'rgba(95, 85, 68, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + 13, y + 9, 4, 0, Math.PI * 2);
    ctx.stroke();

    // 编号
    ctx.font = FONT_8;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = active || chosen ? '#8f2f27' : '#5f5544';
    ctx.fillText(String(i + 1), x + 13, y + 5);

    // 标题
    ctx.font = FONT_12;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1c1812';
    ctx.fillText(opt.headline, x + 23, y + 2);
    const tw = Math.min(w - 46, ctx.measureText(opt.headline).width);

    // 副题靠右，和标题同一条基线；盖章时给印章让位。
    if (opt.sub) {
      const subA = chosen ? 1 - clamp01(this.confirmT / 0.14) : 1;
      if (subA > 0.01) {
        ctx.save();
        ctx.globalAlpha = ctx.globalAlpha * subA;
        ctx.font = FONT_8;
        ctx.textAlign = 'right';
        ctx.fillStyle = '#5a5141';
        ctx.fillText(opt.sub, x + w - 8, y + 6);
        ctx.restore();
      }
    }

    // 纸纤维：只留一条很淡的横线
    ctx.strokeStyle = 'rgba(90, 78, 58, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 21, y + h - 4);
    ctx.lineTo(x + w - 8, y + h - 4);
    ctx.stroke();

    // 右下角卷起的小角
    poly(ctx, [
      { x: x + w - 5, y: y + h },
      { x: x + w, y: y + h - 5 },
      { x: x + w, y: y + h },
    ], '#b1a68a');
    fill(ctx, 'rgba(255, 245, 220, 0.40)', x + w - 4, y + h - 1, 3, 1);

    // 选中：红笔下划 + 红色三角标
    if (active || chosen) {
      ctx.strokeStyle = 'rgba(143, 47, 39, 0.82)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 22, y + h - 3);
      ctx.quadraticCurveTo(x + 22 + tw / 2, y + h - 1.5, x + 22 + tw, y + h - 3);
      ctx.stroke();
      poly(ctx, [
        { x: x - 5, y: y + h / 2 - 3 },
        { x: x - 1, y: y + h / 2 },
        { x: x - 5, y: y + h / 2 + 3 },
      ], '#8f2f27');
    }

    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} e
   */
  #drawFlap(ctx, e) {
    const bottom = FOLDER.y + 9 + (FOLDER.h - 9) * (1 - e);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, FOLDER.y - 1, 480, bottom - FOLDER.y + 1);
    ctx.clip();

    // 外皮
    poly(ctx, [
      { x: FOLDER.x + 14, y: FOLDER.y },
      { x: FOLDER.x + FOLDER.w - 14, y: FOLDER.y },
      { x: FOLDER.x + FOLDER.w, y: FOLDER.y + FOLDER.h },
      { x: FOLDER.x, y: FOLDER.y + FOLDER.h },
    ], '#2a1812');
    // 内皮面
    poly(ctx, [
      { x: FOLDER.x + 17, y: FOLDER.y + 2 },
      { x: FOLDER.x + FOLDER.w - 17, y: FOLDER.y + 2 },
      { x: FOLDER.x + FOLDER.w - 4, y: FOLDER.y + FOLDER.h - 3 },
      { x: FOLDER.x + 4, y: FOLDER.y + FOLDER.h - 3 },
    ], '#5c3d2a');

    // 皮革竖向渐变
    const leather = ctx.createLinearGradient(0, FOLDER.y, 0, FOLDER.y + FOLDER.h);
    leather.addColorStop(0, 'rgba(20, 10, 7, 0.55)');
    leather.addColorStop(0.28, 'rgba(120, 78, 52, 0.18)');
    leather.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
    leather.addColorStop(1, 'rgba(10, 5, 3, 0.42)');
    ctx.fillStyle = leather;
    ctx.fillRect(FOLDER.x, FOLDER.y, FOLDER.w, FOLDER.h);

    // 台灯暖光从左侧扫过
    const warm = ctx.createRadialGradient(96, 206, 4, 96, 206, 150);
    warm.addColorStop(0, 'rgba(255, 196, 110, 0.16)');
    warm.addColorStop(0.55, 'rgba(255, 170, 80, 0.05)');
    warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(FOLDER.x, FOLDER.y, FOLDER.w, FOLDER.h);

    // 皮革纹理
    for (let i = 0; i < 7; i += 1) {
      const yy = FOLDER.y + 16 + i * 9;
      ctx.strokeStyle = `rgba(35, 18, 12, ${0.10 + (i % 2) * 0.04})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(FOLDER.x + 22, yy);
      ctx.bezierCurveTo(160, yy + 2, 320, yy - 2, FOLDER.x + FOLDER.w - 20, yy + 1);
      ctx.stroke();
    }

    // 缝线
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(214, 178, 120, 0.32)';
    ctx.lineWidth = 1;
    ctx.strokeRect(FOLDER.x + 9, FOLDER.y + 6, FOLDER.w - 18, FOLDER.h - 14);
    ctx.setLineDash([]);

    // 折页背面的压痕与上沿黄铜包角
    fill(ctx, 'rgba(10, 5, 3, 0.45)', FOLDER.x + 16, FOLDER.y + 4, FOLDER.w - 32, 1);
    fill(ctx, 'rgba(255, 205, 130, 0.18)', FOLDER.x + 16, FOLDER.y + 5, FOLDER.w - 32, 1);
    this.#drawCorner(ctx, FOLDER.x + 14, FOLDER.y, 1, 1);
    this.#drawCorner(ctx, FOLDER.x + FOLDER.w - 14, FOLDER.y, -1, 1);

    // 封面烫金、红章、红绳：翻开时淡出，不跟着折页一起压扁。
    const coverA = clamp01(1 - e * 2.6);
    if (coverA > 0.01) {
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * coverA;

      fill(ctx, 'rgba(20, 10, 7, 0.45)', FOLDER.x + 22, FOLDER.y + 10, 2, 60);

      ctx.font = FONT_12;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(20, 10, 7, 0.7)';
      ctx.fillText('北岭晨报', 240, 184);
      ctx.fillStyle = '#c9a05a';
      ctx.fillText('北岭晨报', 239, 183);

      // 封面小红印（字库只有单字“印”，不做缺字方框）
      ctx.save();
      ctx.translate(304, 218);
      ctx.rotate(-0.10);
      ctx.strokeStyle = 'rgba(143, 47, 39, 0.78)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-11, -8, 22, 16);
      ctx.font = FONT_8;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(143, 47, 39, 0.85)';
      ctx.fillText('印', 0, 1);
      ctx.restore();

      // 红绳与铜扣
      const btnX = 240;
      const btnY = 212;
      ctx.strokeStyle = 'rgba(143, 47, 39, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(FOLDER.x + 20, FOLDER.y + 60);
      ctx.quadraticCurveTo(180, 230, btnX, btnY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(btnX, btnY);
      ctx.quadraticCurveTo(310, 230, FOLDER.x + FOLDER.w - 20, FOLDER.y + 60);
      ctx.stroke();
      ctx.fillStyle = '#c9a05a';
      ctx.beginPath();
      ctx.arc(btnX, btnY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0d090';
      ctx.fillRect(btnX - 1, btnY - 2, 2, 1);
      ctx.strokeStyle = 'rgba(80, 54, 24, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(btnX, btnY, 4, 0, Math.PI * 2);
      ctx.stroke();

      // 小标签
      fill(ctx, 'rgba(20, 10, 7, 0.35)', 214, 228, 52, 13);
      fill(ctx, '#a89d82', 213, 227, 52, 13);
      fill(ctx, '#d8cfb4', 214, 228, 50, 11);
      fill(ctx, '#eee5cc', 215, 228, 48, 1);
      ctx.font = FONT_8;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#3a3024';
      ctx.fillText('头版', 239, 230);
      ctx.restore();
    }

    ctx.restore();

    // 折页下缘：皮革厚度 + 一线高光
    const t = clamp01((bottom - FOLDER.y) / FOLDER.h);
    const left = FOLDER.x + 14 - 14 * t;
    const right = FOLDER.x + FOLDER.w - 14 + 14 * t;
    fill(ctx, '#1a0d09', left, bottom - 2, right - left, 2);
    fill(ctx, 'rgba(240, 200, 140, 0.30)', left + 1, bottom, right - left - 2, 1);
    fill(ctx, 'rgba(0, 0, 0, 0.50)', left + 1, bottom + 1, right - left - 2, 2);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} sx
   * @param {number} sy
   */
  #drawCorner(ctx, x, y, sx, sy) {
    const len = 11;
    const th = 4;
    poly(ctx, [
      { x, y },
      { x: x + sx * len, y },
      { x: x + sx * len, y: y + sy * th },
      { x, y: y + sy * th },
    ], '#8a6a34');
    poly(ctx, [
      { x, y },
      { x: x + sx * th, y },
      { x: x + sx * th, y: y + sy * len },
      { x, y: y + sy * len },
    ], '#8a6a34');
    ctx.fillStyle = 'rgba(245, 214, 150, 0.55)';
    ctx.fillRect(Math.min(x, x + sx * len), Math.min(y, y + sy * th), Math.abs(sx * len), 1);
    ctx.fillStyle = 'rgba(70, 48, 20, 0.55)';
    ctx.fillRect(Math.min(x, x + sx * th), Math.min(y, y + sy * len), 1, Math.abs(sy * len));
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} e
   */
  #drawLooseString(ctx, e) {
    if (e < 0.35) return;
    const a = clamp01((e - 0.35) / 0.45);
    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * a;

    // 折页上还钉着铜扣，红绳从扣子松开，沿右沿垂到桌沿。
    ctx.fillStyle = '#c9a05a';
    ctx.beginPath();
    ctx.arc(240, 167, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0d090';
    ctx.fillRect(239, 165, 2, 1);
    ctx.strokeStyle = 'rgba(80, 54, 24, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(240, 167, 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(143, 47, 39, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(242, 167);
    ctx.bezierCurveTo(300, 169, 372, 174, 398, 202);
    ctx.bezierCurveTo(404, 216, 401, 225, 398, 231);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(194, 90, 72, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(242, 166);
    ctx.bezierCurveTo(300, 168, 371, 173, 397, 201);
    ctx.bezierCurveTo(403, 215, 400, 224, 397, 230);
    ctx.stroke();

    // 绳头的小结
    ctx.fillStyle = '#8f2f27';
    ctx.beginPath();
    ctx.arc(398, 231, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c25a48';
    ctx.fillRect(397, 230, 1, 1);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawPencil(ctx) {
    ctx.save();
    ctx.translate(360, 249);
    ctx.rotate(-0.28);

    fill(ctx, 'rgba(0, 0, 0, 0.45)', -38, 3, 72, 4);
    fill(ctx, '#8f2f27', -34, -2, 56, 5);
    fill(ctx, '#c25a48', -34, -2, 56, 1);
    fill(ctx, '#5e1f18', -34, 2, 56, 1);
    poly(ctx, [
      { x: 22, y: -2 },
      { x: 33, y: 0.5 },
      { x: 22, y: 3 },
    ], '#d8b98a');
    poly(ctx, [
      { x: 29, y: -0.5 },
      { x: 33, y: 0.5 },
      { x: 29, y: 1.5 },
    ], '#2a2420');
    fill(ctx, '#c9a05a', -41, -2, 7, 5);
    fill(ctx, '#f0d090', -41, -2, 7, 1);
    fill(ctx, '#b56a5a', -46, -2, 5, 5);
    fill(ctx, '#7d4038', -46, 2, 5, 1);
    ctx.restore();
  }

  /** @param {CanvasRenderingContext2D} ctx */
  #drawStamp(ctx) {
    if (!this.confirming) return;
    const t = clamp01((this.confirmT - STAMP_AT) / 0.16);
    if (t <= 0) return;

    const i = Math.max(0, Math.min(2, this.chosen));
    const layout = PROOF_LAYOUT[i] ?? { x: PROOF_X, w: PROOF_W };
    const stripY = PROOF_Y0 + i * PROOF_STEP + 2
      + easeOutCubic(clamp01(this.confirmT / 0.3)) * 5;
    const scale = easeOutBack(t);

    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * clamp01(t * 2);
    ctx.translate(layout.x + layout.w - 34, stripY + PROOF_H / 2);
    ctx.rotate(-0.06);
    ctx.scale(scale, scale);

    ctx.strokeStyle = 'rgba(143, 47, 39, 0.92)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -10, 28, 20);
    ctx.lineWidth = 1;
    ctx.strokeRect(-11, -7, 22, 14);

    ctx.font = FONT_12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(143, 47, 39, 0.94)';
    ctx.fillText('印', 0, 1);

    // 印泥缺口：几粒纸色，让章不是矢量图
    ctx.fillStyle = 'rgba(232, 223, 199, 0.72)';
    ctx.fillRect(-14, -9, 2, 1);
    ctx.fillRect(8, 8, 4, 1);
    ctx.fillRect(-6, -2, 1, 2);
    ctx.fillRect(4, -6, 2, 1);
    ctx.restore();
  }
}
