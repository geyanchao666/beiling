// @ts-check

/**
 * 一局游戏的状态。场景只读/调用这里，不把数值写死在 DayScene 里。
 * 当前只覆盖 D-30 开局选择 + D-29 配给/煤两个决定；
 * 30 天剧情树落成后再把这里扩成完整状态机。
 */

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
});

export class GameState {
  constructor() {
    this.day = 29;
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
    this.foodDays = 20;
    this.coalDays = 25;
    this.ammoDays = 15;
    /** 每面敌军最近距离（km）。null 表示该方向暂时没有敌军情报。 */
    this.threat = { south: 6, north: null, east: null, west: null };
    this.choices = { opening: null, ration: null, coal: null };
    this.flags = {};
  }

  /** @param {string | null | undefined} id */
  applyOpeningChoice(id) {
    if (this.choices.opening) return this.choices.opening;
    const choice = id === 'hope' || id === 'partial' || id === 'silent' ? id : 'partial';
    this.choices.opening = choice;
    this.#apply(OPENING_EFFECTS[choice]);
    return choice;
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
  }

  snapshot() {
    return {
      day: this.day,
      stats: { ...this.stats },
      factions: { ...this.factions },
      foodDays: this.foodDays,
      coalDays: this.coalDays,
      ammoDays: this.ammoDays,
      threat: { ...this.threat },
      choices: { ...this.choices },
      flags: { ...this.flags },
    };
  }
}
