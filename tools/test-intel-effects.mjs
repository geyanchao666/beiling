// 情报夹小选择的状态 API 测试：记录、效果、幂等、未知选项、边界钳制。
import { GameState } from '../src/game/GameState.js';
import { INTEL_BY_DAY } from '../src/data/intel.js';

let fails = 0;
function check(name, ok, extra = '') {
  if (ok) console.log('PASS', name);
  else {
    console.log('FAIL', name, extra);
    fails += 1;
  }
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

for (const [dayKey, data] of Object.entries(INTEL_BY_DAY)) {
  const day = Number(dayKey);
  const special = data.special;
  check(`day ${day} has special`, Boolean(special?.options?.length), dayKey);
  if (!special?.options?.length) continue;

  for (const option of special.options) {
    const state = new GameState();
    const before = state.snapshot();
    const expected = special.results[option.id]?.effect ?? {};
    const result = state.applyMicroChoice(day, option.id);
    check(`day ${day} ${option.id} records`, result === option.id && state.choices[`micro${day}`] === option.id);

    for (const [key, delta] of Object.entries(expected.stats ?? {})) {
      const want = clamp(before.stats[key] + delta, 0, 100);
      check(`day ${day} ${option.id} stat ${key}`, state.stats[key] === want, `${state.stats[key]} != ${want}`);
    }
    for (const [key, delta] of Object.entries(expected.factions ?? {})) {
      const want = clamp(before.factions[key] + delta, 0, 100);
      check(`day ${day} ${option.id} faction ${key}`, state.factions[key] === want, `${state.factions[key]} != ${want}`);
    }
    if (typeof expected.food === 'number') {
      check(`day ${day} ${option.id} food`, state.foodDays === clamp(before.foodDays + expected.food, 0, 99));
    }
    if (typeof expected.coal === 'number') {
      check(`day ${day} ${option.id} coal`, state.coalDays === clamp(before.coalDays + expected.coal, 0, 99));
    }

    const afterFirst = state.snapshot();
    const other = special.options.find((item) => item.id !== option.id)?.id;
    if (other) {
      const again = state.applyMicroChoice(day, other);
      check(`day ${day} ${option.id} idempotent`, again === option.id && same(state.snapshot(), afterFirst));
    }

    for (const [key, value] of Object.entries(state.stats)) {
      check(`day ${day} ${option.id} stat ${key} in range`, value >= 0 && value <= 100, String(value));
    }
    for (const [key, value] of Object.entries(state.factions)) {
      check(`day ${day} ${option.id} faction ${key} in range`, value >= 0 && value <= 100, String(value));
    }
    check(`day ${day} ${option.id} food in range`, state.foodDays >= 0 && state.foodDays <= 99);
    check(`day ${day} ${option.id} coal in range`, state.coalDays >= 0 && state.coalDays <= 99);
  }

  // 未知选项：不记录、不改状态。
  const unknownState = new GameState();
  const beforeUnknown = unknownState.snapshot();
  const unknown = unknownState.applyMicroChoice(day, '__nope__');
  check(`day ${day} unknown returns null`, unknown === null);
  check(`day ${day} unknown leaves state`, same(unknownState.snapshot(), beforeUnknown));

  // 边界：所有属性拉满、资源清零，应用任意选项后仍在范围内。
  const edge = new GameState();
  for (const key of Object.keys(edge.stats)) edge.stats[key] = 100;
  for (const key of Object.keys(edge.factions)) edge.factions[key] = 100;
  edge.foodDays = 0;
  edge.coalDays = 0;
  edge.applyMicroChoice(day, special.options[0].id);
  check(`day ${day} clamp stats`, Object.values(edge.stats).every((v) => v >= 0 && v <= 100));
  check(`day ${day} clamp factions`, Object.values(edge.factions).every((v) => v >= 0 && v <= 100));
  check(`day ${day} clamp food`, edge.foodDays >= 0 && edge.foodDays <= 99);
  check(`day ${day} clamp coal`, edge.coalDays >= 0 && edge.coalDays <= 99);
}

const badDay = new GameState();
check('unknown day returns null', badDay.applyMicroChoice(99, 'take-in') === null);

if (fails) {
  console.error(`test-intel-effects FAILED: ${fails}`);
  process.exitCode = 1;
} else {
  console.log(`test-intel-effects PASS: ${Object.keys(INTEL_BY_DAY).length} day(s)`);
}
