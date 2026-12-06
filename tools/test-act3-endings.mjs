// 第三幕状态/路线/结局的纯 Node 测试：不依赖浏览器，覆盖七种结局与路线门槛。
import { GameState } from '../src/game/GameState.js';

let fails = 0;
function check(name, ok, extra = '') {
  if (ok) console.log('PASS', name);
  else {
    console.log('FAIL', name, extra);
    fails += 1;
  }
}

function base() {
  const s = new GameState();
  s.day = 11;
  s.stats = { trust: 50, order: 50, supply: 50, truth: 50 };
  s.factions = {
    garrison: 60,
    capital: 60,
    press: 50,
    workers: 50,
    council: 50,
    enemyGeneral: 60,
    enemyHardliner: 40,
    relief: 40,
    talks: 20,
  };
  s.flags.offerFormal = true;
  s.flags.tunnelRepairing = true;
  s.flags.pressKnows = true;
  return s;
}

// 路线门槛：四条都能在合理状态下打开；守城永远可用。
{
  const s = base();
  const av = s.routeAvailability();
  check('hold always available', av.hold.ok);
  check('autonomy available', av.autonomy.ok, av.autonomy.reason);
  check('evac available', av.evac.ok, av.evac.reason);
  check('truth available', av.truth.ok, av.truth.reason);
}

// 全部锁住时，第 11 天退守城，不会卡死。
{
  const s = base();
  s.factions.talks = 0;
  s.factions.enemyGeneral = 0;
  s.factions.workers = 0;
  s.flags.offerFormal = false;
  s.flags.tunnelRepairing = false;
  s.flags.ceasefire = false;
  s.flags.tunnelOpen = false;
  s.factions.press = 0;
  s.stats.truth = 0;
  const av = s.routeAvailability();
  check('locked autonomy', !av.autonomy.ok);
  check('locked evac', !av.evac.ok);
  check('locked truth', !av.truth.ok);
  const picked = s.applyDay11Choice('truth');
  check('fallback to hold', picked === 'hold' && s.path === 'hold');
}

// 结局 1：哗变优先于其他所有路线。
{
  const s = base();
  s.path = 'hold';
  s.factions.garrison = 20;
  s.factions.capital = 20;
  s.stats.order = 20;
  s.factions.relief = 100;
  check('mutiny coup risk', s.coupRisk() >= 2, String(s.coupRisk()));
  check('mutiny ending', s.endingResult() === 'mutiny', s.endingResult());
}

// 结局 2：头版/真相。
{
  const s = base();
  s.path = 'truth';
  s.stats.truth = 70;
  s.factions.press = 60;
  s.flags.publicKnows = true;
  s.stats.order = 40;
  check('truth ending', s.endingResult() === 'truth', s.endingResult());
}

// 结局 2b：真相路线走到最后一天才印头版，最后一期本身也算公开。
{
  const s = base();
  s.path = 'truth';
  s.stats.truth = 70;
  s.factions.press = 60;
  s.flags.finalEdition = 'truth';
  s.stats.order = 40;
  check('truth ending via final edition', s.endingResult() === 'truth', s.endingResult());
}

// 结局 3：自治。
{
  const s = base();
  s.path = 'autonomy';
  s.factions.talks = 60;
  s.factions.enemyGeneral = 60;
  s.flags.luInPower = true;
  s.stats.order = 40;
  s.stats.trust = 40;
  check('autonomy ending', s.endingResult() === 'autonomy', s.endingResult());
}

// 结局 4：撤城/空城。
{
  const s = base();
  s.path = 'evac';
  s.flags.evacPrepared = true;
  s.factions.workers = 60;
  s.flags.tunnelOpen = true;
  s.stats.order = 40;
  s.stats.trust = 40;
  check('evac ending', s.endingResult() === 'evac', s.endingResult());
}

// 结局 5：守住。
{
  const s = base();
  s.path = 'hold';
  s.factions.relief = 70;
  s.factions.garrison = 60;
  s.stats.order = 50;
  s.stats.supply = 50;
  check('relief succeeded', s.reliefSucceeded());
  check('hold ending', s.endingResult() === 'hold', s.endingResult());
}

// 结局 6：东缘。守城失败但东缘信号足够，才触发。
{
  const s = base();
  s.path = 'hold';
  s.factions.relief = 20;
  s.factions.garrison = 40;
  s.stats.order = 40;
  s.stats.trust = 40;
  s.eastSeed = 3;
  check('east ending', s.endingResult() === 'east', s.endingResult());
}

// 结局 7：沉默。没有满足任何路线条件。
{
  const s = base();
  s.path = 'truth';
  s.stats.truth = 40;
  s.factions.press = 20;
  check('silence ending', s.endingResult() === 'silence', s.endingResult());
}

// settleEnding 只写一次，不因重复调用改结局。
{
  const s = base();
  s.path = 'hold';
  s.factions.relief = 70;
  s.factions.garrison = 60;
  s.stats.order = 50;
  s.stats.supply = 50;
  const first = s.settleEnding();
  s.factions.relief = 0;
  const second = s.settleEnding();
  check('settle idempotent', first === second && s.ending === first, `${first}/${second}`);
}

// 第 9–14 天选择幂等：重复调用返回第一次，不重复扣资源。
{
  const s = base();
  const food = s.foodDays;
  s.applyDay9Choice('public');
  const truth = s.stats.truth;
  s.applyDay9Choice('deny');
  check('day9 idempotent', s.choices.day9 === 'public' && s.stats.truth === truth);
  s.applyDay10Choice('medicine');
  const supply = s.stats.supply;
  s.applyDay10Choice('garrison');
  check('day10 idempotent', s.choices.day10 === 'medicine' && s.stats.supply === supply);
  s.applyDay11Choice('hold');
  s.applyDay11Prep('fortify');
  const order = s.stats.order;
  s.applyDay11Prep('stockpile');
  check('day11 prep idempotent', s.choices.day11Prep === 'fortify' && s.stats.order === order);
  check('day9 did not consume food', s.foodDays === food, `${s.foodDays}/${food}`);
}

if (fails) {
  console.log(`test-act3-endings FAILED: ${fails}`);
  process.exit(1);
}
console.log('test-act3-endings PASS');
