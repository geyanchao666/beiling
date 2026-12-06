// “公布/隐瞒”账本：只读、计数正确、不参与结局判定。
import { GameState } from '../src/game/GameState.js';
import { publicLedger, ledgerNightLine, ledgerSummary } from '../src/game/PublicLedger.js';

let fail = 0;
function check(name, ok, extra = '') {
  if (ok) console.log('PASS', name);
  else {
    console.log('FAIL', name, extra);
    fail += 1;
  }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

{
  const s = new GameState();
  const l = publicLedger(s);
  check('fresh counts zero', l.counts.publish === 0 && l.counts.conceal === 0 && l.counts.mixed === 0);
  check('fresh night line', ledgerNightLine(s).includes('公布 0') && ledgerNightLine(s).includes('隐瞒 0'));
  check('fresh summary', ledgerSummary(s) === '公布 0 次 · 隐瞒 0 次 · 折中 0 次');
}

{
  const s = new GameState();
  s.applyOpeningChoice('hope');
  let l = publicLedger(s);
  check('opening hope is conceal', l.counts.conceal === 1 && l.last?.day === 1);
  check('opening cost names the cost', l.last?.cost.includes('南门'));

  s.day = 2;
  s.applyRationChoice('truth');
  l = publicLedger(s);
  check('ration truth is publish', l.counts.publish === 1 && l.counts.conceal === 1);
  check('last entry updates', l.last?.day === 2 && l.last?.mode === 'publish');
  check('night line reports today', ledgerNightLine(s).includes('今天的账：公布'));

  s.day = 4;
  s.applyDay4Choice('publish-original');
  l = publicLedger(s);
  check('day4 original is publish', l.counts.publish === 2);
  check('day4 cost names capital', l.last?.cost.includes('首都'));

  s.day = 5;
  s.applyPressChoice('official');
  l = publicLedger(s);
  check('press official is conceal', l.counts.conceal === 2);
  check('ledger summary counts', ledgerSummary(s) === '公布 2 次 · 隐瞒 2 次 · 折中 0 次');
}

{
  const s = new GameState();
  s.path = 'truth';
  s.stats.truth = 70;
  s.factions.press = 60;
  s.flags.publicKnows = true;
  s.stats.order = 40;
  const before = JSON.stringify(s.snapshot());
  const endingBefore = s.endingResult();
  publicLedger(s);
  ledgerNightLine(s);
  ledgerSummary(s);
  const after = JSON.stringify(s.snapshot());
  check('ledger does not mutate state', same(before, after));
  check('ledger does not change ending', endingBefore === s.endingResult() && endingBefore === 'truth');
}

if (fail) {
  console.log(`test-public-ledger FAILED: ${fail}`);
  process.exit(1);
}
console.log('test-public-ledger PASS');
