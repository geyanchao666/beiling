// 物资分配数值层：份额、需求、阵营变化、历史、哗变风险、结局分叉。
import { GameState } from '../src/game/GameState.js';
import {
  autoAllocate, dailyIssue, evaluateAllocation, feedbackLines, resourceTotals,
} from '../src/game/Supplies.js';

let failed = 0;
function check(name, ok, extra = '') {
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra);
  if (!ok) failed += 1;
}

function baseHold() {
  const s = new GameState();
  s.path = 'hold';
  s.flags.reliefCommitted = true;
  s.factions.relief = 65;
  s.factions.garrison = 58;
  s.stats.order = 45;
  s.stats.supply = 36;
  s.stats.trust = 45;
  return s;
}

// 份额随库存下降。
check('full stock gives 6/6/4', JSON.stringify(dailyIssue({ foodDays: 10, coalDays: 14, ammoDays: 12 })) === JSON.stringify({ food: 6, coal: 6, ammo: 4 }));
check('two days stock halves food', dailyIssue({ foodDays: 2, coalDays: 2, ammoDays: 2 }).food === 4);
check('one day stock gives 2 food', dailyIssue({ foodDays: 1, coalDays: 1, ammoDays: 1 }).food === 2);
check('zero stock gives nothing', dailyIssue({ foodDays: 0, coalDays: 0, ammoDays: 0 }).ammo === 0);

const fresh = new GameState();
const auto = autoAllocate(fresh);
check('auto fills every need', auto.leftover.food === 0 && auto.leftover.coal === 0 && auto.leftover.ammo === 0, JSON.stringify(auto));
check('auto totals equal issue', JSON.stringify(resourceTotals(auto.draft)) === JSON.stringify(auto.issue), JSON.stringify(auto));
check('needs total 6/6/4', auto.totals.food === 6 && auto.totals.coal === 6 && auto.totals.ammo === 4);

const full = evaluateAllocation(fresh, auto.draft, true);
check('full allocation helps trust', (full.stats.trust ?? 0) > 0, JSON.stringify(full.stats));
check('full allocation helps order', (full.stats.order ?? 0) > 0, JSON.stringify(full.stats));
check('public ledger raises truth', full.stats.truth === 2, JSON.stringify(full.stats));
check('public ledger raises press', (full.factions.press ?? 0) > 0, JSON.stringify(full.factions));
check('full allocation has no shortages', full.regions.every((r) => r.short === 0), JSON.stringify(full.regions));
check('feedback has five lines', feedbackLines(full).length === 5);

const starve = {
  hospital: { food: 0, coal: 0, ammo: 0 },
  streets: { food: 0, coal: 0, ammo: 0 },
  front: { food: 0, coal: 0, ammo: 0 },
  city: { food: 6, coal: 6, ammo: 4 },
};
const starved = evaluateAllocation(fresh, starve, false);
check('starving regions hurts trust', (starved.stats.trust ?? 0) < 0, JSON.stringify(starved.stats));
check('starving front hurts garrison', (starved.factions.garrison ?? 0) < 0, JSON.stringify(starved.factions));
check('secret ledger lowers truth', (starved.stats.truth ?? 0) < 0, JSON.stringify(starved.stats));
check('starving front flags shortage', starved.flags.lastFrontShort === true);
check('starving hospital flags shortage', starved.flags.lastHospitalShort === true);

// 写入 GameState：只结算一次，历史、旧字段、累计短缺都要有。
const applied = new GameState();
const result = applied.applyAllocation(auto.draft, true);
check('apply returns result', result && result.issue.ammo === 4);
check('apply records history', Boolean(applied.allocations[1]), JSON.stringify(applied.allocations));
check('apply derives ration stance', applied.choices.ration === 'truth', applied.choices.ration);
check('apply derives coal destination', ['hospital', 'garrison', 'workers', 'split'].includes(applied.choices.coal), applied.choices.coal);
check('apply increments days', applied.allocationTotals.days === 1);
const before = JSON.stringify(applied.snapshot());
applied.applyAllocation(starve, false);
check('apply is idempotent', JSON.stringify(applied.snapshot()) === before);

// 连续把前线放到最后：哗变风险/守军/秩序一起掉，最终结局从守住变沉默。
const good = baseHold();
const bad = baseHold();
for (let day = 1; day <= 5; day += 1) {
  good.day = day;
  bad.day = day;
  good.applyAllocation(autoAllocate(good).draft, true);
  const draft = autoAllocate(bad).draft;
  draft.front.food = 0;
  draft.front.coal = 0;
  draft.front.ammo = 0;
  bad.applyAllocation(draft, true);
}
check('good allocation keeps hold ending', good.endingResult() === 'hold', `${good.endingResult()} ${JSON.stringify(good.stats)} ${JSON.stringify(good.factions)}`);
check('front starvation changes ending', bad.endingResult() === 'silence', `${bad.endingResult()} ${JSON.stringify(bad.stats)} ${JSON.stringify(bad.factions)}`);
check('front starvation raises coup risk', bad.coupRisk() > good.coupRisk(), `${bad.coupRisk()} vs ${good.coupRisk()}`);
check('front starvation recorded', bad.allocationTotals.frontStarvedDays === 5, JSON.stringify(bad.allocationTotals));
check('front starvation lowers garrison', bad.factions.garrison < good.factions.garrison);
check('front starvation lowers order', bad.stats.order < good.stats.order);

// 低库存时不能靠“必给满额”蒙混：份额本身变少。
const low = new GameState();
low.foodDays = 1;
low.coalDays = 1;
low.ammoDays = 1;
const lowAuto = autoAllocate(low);
check('low stock issue is 2/2/2', lowAuto.issue.food === 2 && lowAuto.issue.coal === 2 && lowAuto.issue.ammo === 2, JSON.stringify(lowAuto.issue));
check('low stock cannot fill all needs', lowAuto.leftover.food === 0 && lowAuto.totals.food === 2, JSON.stringify(lowAuto));

if (failed) {
  console.log(`test-supplies FAILED: ${failed}`);
  process.exit(1);
}
console.log('test-supplies PASS');
