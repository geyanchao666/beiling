// 第 4 天状态逻辑的单测（无浏览器）：辟谣变体、征粮、offerRumor、幂等。
import { GameState } from '../src/game/GameState.js';

const errors = [];
const eq = (name, got, want) => {
  if (got !== want) errors.push(`${name}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
};
const delta = (before, after, group, key) => after[group][key] - before[group][key];

// 第 1 天头版决定辟谣效果
const debunk = {
  hope: { stats: { trust: 6, truth: -6, order: 2 }, factions: { press: -2, capital: 2 } },
  partial: { stats: { trust: 4, truth: -6, order: 2 }, factions: { press: -4, capital: 2 } },
  silent: { stats: { trust: -8, truth: -6, order: -1 }, factions: { press: -6, capital: 2 } },
};
for (const [opening, effect] of Object.entries(debunk)) {
  const state = new GameState();
  state.applyOpeningChoice(opening);
  // 隔离第 4 天增量：初始真相太低会被 clamp 到 0，掩盖真实 delta。
  state.stats.truth = 50;
  const before = state.snapshot();
  const id = state.applyDay4Choice('publish', 'debunk');
  const after = state.snapshot();
  eq(`${opening} id`, id, 'publish-debunk');
  for (const [key, value] of Object.entries(effect.stats)) {
    eq(`${opening} stats.${key}`, delta(before, after, 'stats', key), value);
  }
  for (const [key, value] of Object.entries(effect.factions)) {
    eq(`${opening} factions.${key}`, delta(before, after, 'factions', key), value);
  }
  eq(`${opening} offerRumor`, Boolean(after.flags.offerRumor), false);
}

// 征粮：粮 +2 天、物资 +10、商会 −10、工人 +4
{
  const state = new GameState();
  const before = state.snapshot();
  const id = state.applyDay4Choice('requisition');
  const after = state.snapshot();
  eq('requisition id', id, 'requisition');
  eq('requisition food', after.foodDays - before.foodDays, 2);
  eq('requisition supply', delta(before, after, 'stats', 'supply'), 10);
  eq('requisition council', delta(before, after, 'factions', 'council'), -10);
  eq('requisition workers', delta(before, after, 'factions', 'workers'), 4);
}

// 登原文：offerRumor + 只能结算一次
{
  const state = new GameState();
  const before = state.snapshot();
  const first = state.applyDay4Choice('publish', 'original');
  const mid = state.snapshot();
  const second = state.applyDay4Choice('suppress');
  const after = state.snapshot();
  eq('original id', first, 'publish-original');
  eq('original offerRumor', after.flags.offerRumor, true);
  eq('day4 idempotent id', second, 'publish-original');
  eq('day4 idempotent truth', after.stats.truth, mid.stats.truth);
  eq('original truth delta', delta(before, after, 'stats', 'truth'), 10);
  eq('original press delta', delta(before, after, 'factions', 'press'), 6);
  eq('original capital delta', delta(before, after, 'factions', 'capital'), -5);
}

if (errors.length) {
  console.error('test-day4-effects FAILED');
  for (const error of errors) console.error('-', error);
  process.exit(1);
}
console.log('test-day4-effects PASS: 3 debunk variants + requisition + offerRumor/idempotent');
