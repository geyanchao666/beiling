// 第三幕每个分支选项的状态覆盖：选项存在、效果/flag 落地、重复选择幂等。
import { GameState } from '../src/game/GameState.js';
import {
  DAY9_OPTIONS, DAY9_SUB_OPTIONS, DAY10_OPTIONS, DAY10_EVAC_OPTIONS,
  DAY11_ROUTES, DAY11_PREP_OPTIONS, DAY12_OPTIONS,
  DAY13_OPTIONS, DAY13_CALL_OPTIONS, DAY14_EDITIONS,
} from '../src/data/act3.js';

let fails = 0;
function check(name, ok, extra = '') {
  if (ok) console.log('PASS', name);
  else {
    console.log('FAIL', name, extra);
    fails += 1;
  }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function base() {
  const s = new GameState();
  s.day = 11;
  s.stats = { trust: 55, order: 55, supply: 40, truth: 55 };
  s.factions = {
    garrison: 55, capital: 45, press: 55, workers: 55, council: 50,
    enemyGeneral: 55, enemyHardliner: 40, relief: 55, talks: 40,
  };
  s.flags.offerFormal = true;
  s.flags.tunnelRepairing = true;
  s.flags.publicHeadline = 'truth';
  return s;
}

for (const option of DAY9_OPTIONS) {
  const s = base();
  const id = s.applyDay9Choice(option.id);
  check(`day9 ${option.id} records`, id === option.id && s.choices.day9 === option.id);
  check(`day9 ${option.id} flag`, s.flags.truthLeak === true);
  const snap = s.snapshot();
  s.applyDay9Choice(option.id === 'public' ? 'deny' : 'public');
  check(`day9 ${option.id} idempotent`, same(s.snapshot(), snap));
}

for (const option of DAY9_SUB_OPTIONS) {
  const s = base();
  s.applyDay9Choice('public');
  const id = s.applyDay9SubChoice(option.id);
  check(`day9 sub ${option.id} records`, id === option.id && s.choices.day9Sub === option.id);
  const snap = s.snapshot();
  s.applyDay9SubChoice(option.id === 'talks' ? 'qin' : 'talks');
  check(`day9 sub ${option.id} idempotent`, same(s.snapshot(), snap));
}

for (const option of DAY10_OPTIONS) {
  const s = base();
  const id = s.applyDay10Choice(option.id);
  check(`day10 ${option.id} records`, id === option.id && s.choices.day10 === option.id);
  if (option.id === 'evacuate') check('day10 evacuate prepared', s.flags.evacPrepared === true);
  if (option.id === 'ceasefire') check('day10 ceasefire flag', s.flags.ceasefire === true);
  const snap = s.snapshot();
  s.applyDay10Choice(option.id === 'medicine' ? 'garrison' : 'medicine');
  check(`day10 ${option.id} idempotent`, same(s.snapshot(), snap));
}

for (const option of DAY10_EVAC_OPTIONS) {
  const s = base();
  s.applyDay10Choice('evacuate');
  const id = s.applyDay10EvacChoice(option.id);
  check(`day10 evac ${option.id} records`, id === option.id && s.choices.day10Evac === option.id);
}

for (const route of DAY11_ROUTES) {
  const s = base();
  check(`route ${route.id} available`, s.routeAvailability()[route.id].ok, s.routeAvailability()[route.id].reason);
  const id = s.applyDay11Choice(route.id);
  check(`route ${route.id} records`, id === route.id && s.path === route.id);
  const prepOptions = DAY11_PREP_OPTIONS[route.id];
  check(`route ${route.id} prep options`, prepOptions?.length === 2);
  const prep = s.applyDay11Prep(prepOptions[0].id);
  check(`route ${route.id} prep records`, prep === prepOptions[0].id && s.choices.day11Prep === prepOptions[0].id);
  const snap = s.snapshot();
  s.applyDay11Choice(route.id === 'hold' ? 'truth' : 'hold');
  s.applyDay11Prep(prepOptions[1].id);
  check(`route ${route.id} idempotent`, same(s.snapshot(), snap));
}

for (const [path, options] of Object.entries(DAY12_OPTIONS)) {
  for (const option of options) {
    const s = base();
    s.path = path;
    s.choices.day11 = path;
    const id = s.applyDay12Choice(option.id);
    check(`day12 ${path}/${option.id} records`, id === option.id && s.choices.day12 === option.id);
    const snap = s.snapshot();
    const other = options.find((item) => item.id !== option.id)?.id;
    if (other) s.applyDay12Choice(other);
    check(`day12 ${path}/${option.id} idempotent`, same(s.snapshot(), snap));
  }
}

for (const option of DAY13_OPTIONS) {
  const s = base();
  const id = s.applyDay13Choice(option.id);
  check(`day13 ${option.id} records`, id === option.id && s.choices.day13 === option.id);
  const snap = s.snapshot();
  const other = DAY13_OPTIONS.find((item) => item.id !== option.id)?.id;
  s.applyDay13Choice(other);
  check(`day13 ${option.id} idempotent`, same(s.snapshot(), snap));
}

for (const option of DAY13_CALL_OPTIONS) {
  const s = base();
  s.applyDay13Choice('call');
  const id = s.applyDay13Call(option.id);
  check(`day13 call ${option.id} records`, id === option.id && s.choices.day13Call === option.id);
}

for (const option of DAY14_EDITIONS) {
  const s = base();
  const id = s.applyDay14Choice(option.id);
  check(`day14 ${option.id} records`, id === option.id && s.choices.day14 === option.id);
  check(`day14 ${option.id} final edition`, s.flags.finalEdition === option.id);
}

if (fails) {
  console.log(`test-act3-choices FAILED: ${fails}`);
  process.exit(1);
}
console.log('test-act3-choices PASS');
