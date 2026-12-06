// 第 6–8 天状态/效果测试：所有分支、幂等、只读 knowledge()、边界。
import { GameState } from '../src/game/GameState.js';
import {
  DAY6_SPY_MEETING, DAY6_HAN_PRESSURE, DAY6_GATE_SUPPLY, DAY6_BOTH_SUPPLY,
  DAY7_SU_ECHO, DAY8_COURT,
} from '../src/data/keyEvents.js';

let pass = 0;
let fail = 0;
function ok(name, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}
function eq(name, actual, expected) {
  ok(name, JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} !== ${JSON.stringify(expected)}`);
}
function fresh() {
  return new GameState();
}
function snapshot(s) {
  return JSON.stringify(s.snapshot());
}

// ---- 第 6 天主选择 ----
const day6 = {
  relief: {
    stats: { order: 52, supply: 46 },
    factions: { relief: 35, garrison: 64 },
    flags: { reliefCommitted: true },
  },
  negotiate: {
    stats: { truth: 15, order: 54 },
    factions: { talks: 15, capital: 55 },
    flags: { talksOpen: true, talksSecret: true },
  },
  han: {
    stats: { truth: 8, order: 57 },
    factions: { talks: 0, capital: 68 },
    flags: { hanKnows: true },
  },
  both: {
    stats: { truth: 15, order: 53, supply: 48 },
    factions: { relief: 30, talks: 10, capital: 57 },
    flags: { reliefCommitted: true, talksOpen: true, talksSecret: true },
  },
};
for (const [id, expect] of Object.entries(day6)) {
  const s = fresh();
  eq(`day6 ${id} returns`, s.applyDay6Choice(id), id);
  for (const [key, value] of Object.entries(expect.stats)) eq(`day6 ${id} stats.${key}`, s.stats[key], value);
  for (const [key, value] of Object.entries(expect.factions)) eq(`day6 ${id} factions.${key}`, s.factions[key], value);
  for (const [key, value] of Object.entries(expect.flags)) eq(`day6 ${id} flags.${key}`, s.flags[key], value);
  ok(`day6 ${id} whiteFlagSeen`, s.flags.whiteFlagSeen === true);
  ok(`day6 ${id} tunnelRepairing`, s.flags.tunnelRepairing === true);
  const before = snapshot(s);
  eq(`day6 ${id} idempotent`, s.applyDay6Choice('both'), id);
  eq(`day6 ${id} idempotent snapshot`, snapshot(s), before);
  eq(`day6 ${id} knowledge qin`, s.knowledge().qin, false);
  eq(`day6 ${id} knowledge lu`, s.knowledge().lu, true);
}
const unknown6 = fresh();
eq('day6 unknown defaults relief', unknown6.applyDay6Choice('bogus'), 'relief');

// ---- 信使处置 ----
const messenger = {
  release: { stats: { truth: 12 }, factions: { talks: 5, enemyGeneral: 63 } },
  detain: { stats: { order: 58 }, factions: { talks: 0, capital: 62 } },
  kill: { stats: { order: 60, trust: 45, truth: 8 }, factions: { talks: 0, enemyGeneral: 55 } },
};
for (const [id, expect] of Object.entries(messenger)) {
  const s = fresh();
  eq(`messenger ${id} returns`, s.applyMessengerChoice(id), id);
  for (const [key, value] of Object.entries(expect.stats)) eq(`messenger ${id} stats.${key}`, s.stats[key], value);
  for (const [key, value] of Object.entries(expect.factions)) eq(`messenger ${id} factions.${key}`, s.factions[key], value);
  ok(`messenger ${id} whiteFlagSeen`, s.flags.whiteFlagSeen === true);
  const before = snapshot(s);
  eq(`messenger ${id} idempotent`, s.applyMessengerChoice('release'), id);
  eq(`messenger ${id} idempotent snapshot`, snapshot(s), before);
}
eq('messenger unknown defaults detain', fresh().applyMessengerChoice('bogus'), 'detain');

// ---- 第 7 天 ----
const day7 = {
  truth: { stats: { truth: 20, trust: 52, order: 53 }, factions: { press: 56, garrison: 64 } },
  iron: { stats: { truth: 4, trust: 56, order: 59 }, factions: { press: 45, capital: 63 } },
  fold: { stats: { truth: 14, trust: 54, order: 53 }, factions: { press: 51, capital: 58 } },
};
for (const [id, expect] of Object.entries(day7)) {
  const s = fresh();
  eq(`day7 ${id} returns`, s.applyDay7Choice(id), id);
  eq(`day7 ${id} publicHeadline`, s.flags.publicHeadline, id);
  for (const [key, value] of Object.entries(expect.stats)) eq(`day7 ${id} stats.${key}`, s.stats[key], value);
  for (const [key, value] of Object.entries(expect.factions)) eq(`day7 ${id} factions.${key}`, s.factions[key], value);
  const before = snapshot(s);
  eq(`day7 ${id} idempotent`, s.applyDay7Choice('iron'), id);
  eq(`day7 ${id} idempotent snapshot`, snapshot(s), before);
}
eq('day7 unknown defaults fold', fresh().applyDay7Choice('bogus'), 'fold');

// ---- 第 8 天 ----
const day8 = {
  negotiate: { stats: { truth: 20, order: 54 }, factions: { talks: 20, capital: 50 }, flags: { talksOpen: true } },
  refuse: { stats: { trust: 56, truth: 14, order: 57 }, factions: { garrison: 68, talks: 0 }, flags: { publicRefusal: true } },
  pressure: { stats: { truth: 20, trust: 48 }, factions: { relief: 25, talks: 5, capital: 54 }, flags: { capitalPressured: true } },
};
for (const [id, expect] of Object.entries(day8)) {
  const s = fresh();
  eq(`day8 ${id} returns`, s.applyDay8Choice(id), id);
  ok(`day8 ${id} offerFormal`, s.flags.offerFormal === true);
  for (const [key, value] of Object.entries(expect.stats)) eq(`day8 ${id} stats.${key}`, s.stats[key], value);
  for (const [key, value] of Object.entries(expect.factions)) eq(`day8 ${id} factions.${key}`, s.factions[key], value);
  for (const [key, value] of Object.entries(expect.flags)) eq(`day8 ${id} flags.${key}`, s.flags[key], value);
  const before = snapshot(s);
  eq(`day8 ${id} idempotent`, s.applyDay8Choice('pressure'), id);
  eq(`day8 ${id} idempotent snapshot`, snapshot(s), before);
}
eq('day8 unknown defaults negotiate', fresh().applyDay8Choice('bogus'), 'negotiate');

// ---- 告诉谁 ----
const tell = {
  qin: { stats: { truth: 15 }, factions: { garrison: 64, capital: 57 }, flags: { qinKnows: true } },
  han: { stats: { truth: 13 }, factions: { capital: 65 }, flags: { hanKnows: true } },
  su: { stats: { truth: 20 }, factions: { press: 58, capital: 57 }, flags: { pressKnows: true } },
  all: { stats: { truth: 25, trust: 53 }, factions: { capital: 54 }, flags: { qinKnows: true, hanKnows: true, pressKnows: true } },
  none: { stats: { truth: 6, order: 53 }, factions: {}, flags: {} },
};
for (const [id, expect] of Object.entries(tell)) {
  const s = fresh();
  eq(`tell ${id} returns`, s.applyTellChoice(id), id);
  for (const [key, value] of Object.entries(expect.stats)) eq(`tell ${id} stats.${key}`, s.stats[key], value);
  for (const [key, value] of Object.entries(expect.factions)) eq(`tell ${id} factions.${key}`, s.factions[key], value);
  for (const [key, value] of Object.entries(expect.flags)) eq(`tell ${id} flags.${key}`, s.flags[key], value);
  const before = snapshot(s);
  eq(`tell ${id} idempotent`, s.applyTellChoice('all'), id);
  eq(`tell ${id} idempotent snapshot`, snapshot(s), before);
}
eq('tell unknown defaults none', fresh().applyTellChoice('bogus'), 'none');

// ---- knowledge() ----
const k0 = fresh();
eq('knowledge fresh', k0.knowledge(), { qin: false, han: false, su: false, lu: false, wei: false, publicLevel: 0 });
const beforeK = snapshot(k0);
k0.knowledge();
k0.knowledge();
eq('knowledge read-only', snapshot(k0), beforeK);

const kHan = fresh();
kHan.applyDay6Choice('han');
eq('knowledge after han day6', kHan.knowledge(), { qin: false, han: true, su: false, lu: true, wei: false, publicLevel: 0 });

const kBoth = fresh();
kBoth.applyDay6Choice('both');
eq('knowledge after both day6', kBoth.knowledge(), { qin: false, han: false, su: false, lu: true, wei: true, publicLevel: 0 });

const kTruth = fresh();
kTruth.applyDay7Choice('truth');
eq('publicLevel after truth headline', kTruth.knowledge().publicLevel, 2);
const kFold = fresh();
kFold.applyDay7Choice('fold');
eq('publicLevel after fold headline', kFold.knowledge().publicLevel, 1);
const kIron = fresh();
kIron.applyDay7Choice('iron');
eq('publicLevel after iron headline', kIron.knowledge().publicLevel, 0);

const kAll = fresh();
kAll.applyDay6Choice('both');
kAll.applyDay8Choice('negotiate');
kAll.applyTellChoice('all');
eq('knowledge after tell all', kAll.knowledge(), {
  qin: true, han: true, su: true, lu: true, wei: true, publicLevel: 0,
});

// ---- 第 6 天自动修隧道 ----
const tunnel = fresh();
for (let i = 0; i < 5; i += 1) tunnel.advanceDay();
eq('day 6 tunnelRepairing auto', tunnel.day, 6);
ok('tunnelRepairing set', tunnel.flags.tunnelRepairing === true);

// ---- 边界：极端连续选择不越界 ----
const edge = fresh();
edge.applyDay6Choice('relief');
edge.applyMessengerChoice('kill');
edge.applyDay7Choice('iron');
edge.applyDay8Choice('pressure');
edge.applyTellChoice('all');
for (const key of ['trust', 'order', 'supply', 'truth']) {
  ok(`edge stats.${key} in range`, edge.stats[key] >= 0 && edge.stats[key] <= 100, String(edge.stats[key]));
}
for (const [key, value] of Object.entries(edge.factions)) {
  ok(`edge factions.${key} in range`, value >= 0 && value <= 100, String(value));
}

// ---- 关键事件：每个选项都必须有对应效果，且同一拍只结算一次 ----
const keyEvents = [
  DAY6_SPY_MEETING,
  DAY6_HAN_PRESSURE,
  DAY6_GATE_SUPPLY,
  DAY6_BOTH_SUPPLY,
  DAY7_SU_ECHO,
  DAY8_COURT,
];
for (const event of keyEvents) {
  for (const beat of event.beats) {
    for (const option of beat.options) {
      const s = fresh();
      eq(`key ${event.id}.${beat.id}.${option.id} returned`, s.applyKeyChoice(event.id, beat.id, option.id), option.id);
      const before = snapshot(s);
      eq(`key ${event.id}.${beat.id}.${option.id} idempotent`, s.applyKeyChoice(event.id, beat.id, 'bogus'), option.id);
      eq(`key ${event.id}.${beat.id}.${option.id} idempotent snapshot`, snapshot(s), before);
    }
  }
}
eq('key unknown event', fresh().applyKeyChoice('nope', 'beat', 'option'), null);

const spy = fresh();
for (const [beat, option] of [
  ['brief', 'probe-wei'],
  ['room1', 'ask-wei'],
  ['room2', 'wax-seal'],
  ['debrief', 'keep-secret'],
]) {
  eq(`spy chain ${beat}`, spy.applyKeyChoice('spy6', beat, option), option);
}
ok('spy chain terms known', spy.flags.spyTermsKnown === true);
ok('spy chain paper', spy.flags.spyPaper === true);
ok('spy chain wei suspicious', spy.flags.spyWeiSuspicious === true);
ok('spy chain kept', spy.flags.spyKept === true);
eq('spy chain qin knowledge', spy.knowledge().qin, false);
eq('spy chain han knowledge', spy.knowledge().han, false);

const tellSpy = fresh();
tellSpy.applyKeyChoice('spy6', 'room2', 'wax-seal');
tellSpy.applyKeyChoice('spy6', 'debrief', 'tell-qin');
eq('spy tell qin flag', tellSpy.flags.qinKnows, true);
eq('spy tell qin knowledge', tellSpy.knowledge().qin, true);

const court = fresh();
court.foodDays = 4;
court.coalDays = 2;
eq('court give returns', court.applyKeyChoice('court8', 'supply', 'give'), 'give');
eq('court give food', court.foodDays, 2);
eq('court give coal', court.coalDays, 1);
ok('court give flag', court.flags.courtSupplied === true);
const courtRefuse = fresh();
courtRefuse.applyKeyChoice('court8', 'supply', 'refuse');
ok('court refuse flag', courtRefuse.flags.courtRefused === true);
eq('court refuse food unchanged', courtRefuse.foodDays, 10);

console.log(`test-act2-effects ${fail === 0 ? 'PASS' : 'FAIL'}: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
