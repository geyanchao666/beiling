// 用真实鼠标/键盘走完第 1–5 天，重点验证第 5 天：煤分配 + 印刷间 + 医院 + 白旗。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crossIntelAndSpecial } from './drive-intel-flow.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&supply=0';
const PORT = 9458;
const SCALE = 4;
const KEEP_LEAFLET = process.env.LEAFLET === 'keep';
const OPENING = process.env.OPENING || 'hope';
const DAY4_SUB = process.env.SUB || 'original';
const OPENING_ROW = { hope: 190, partial: 212, silent: 234 };
const SUB_ROW = { debunk: 190, original: 212, investigate: 234 };
// 辟谣效果跟第 1 天头版走；只有希望在默认驱动里跑，其余用 OPENING 指定。
const DEBUNK_BY_OPENING = {
  hope: {
    stats: { truth: -6, trust: 6, order: 2 },
    factions: { press: -2, capital: 2 },
    variant: '队伍散了',
  },
  partial: {
    stats: { truth: -6, trust: 4, order: 2 },
    factions: { press: -4, capital: 2 },
    variant: '',
  },
  silent: {
    stats: { truth: -6, trust: -8, order: -1 },
    factions: { press: -6, capital: 2 },
    variant: '门缝',
  },
};
const SUB_EXPECT = {
  original: {
    key: 'day4-publish-original',
    stats: { truth: 10, trust: -5, order: -3 },
    factions: { press: 6, capital: -5 },
    rumor: true,
    variant: '',
  },
  debunk: {
    key: 'day4-publish-debunk',
    ...DEBUNK_BY_OPENING[OPENING],
    rumor: false,
  },
  investigate: {
    key: 'day4-publish-investigate',
    stats: { truth: 5, trust: -2, order: 1 },
    factions: { press: 2, capital: 2 },
    rumor: false,
    variant: '',
  },
};
if (!SUB_EXPECT[DAY4_SUB]) throw new Error(`unknown SUB=${DAY4_SUB}`);
if (!OPENING_ROW[OPENING]) throw new Error(`unknown OPENING=${OPENING}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day05-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', BASE,
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith(BASE));
      if (target) break;
    } catch {}
    await sleep(200);
  }
  if (!target) throw new Error('no target');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  let id = 1;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
  });
  const cdp = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = id++;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const run = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const openingSnapshot = () => run('window.__opening.snapshot()');
  const mapSnapshot = () => run('window.__map ? window.__map.snapshot() : null');
  const daySnapshot = () => run('window.__day ? window.__day.snapshot() : null');
  const gameSnapshot = () => run('window.__game.snapshot()');
  const mouse = async (type, lx, ly, extra = {}) => {
    await cdp('Input.dispatchMouseEvent', { type, x: lx * SCALE, y: ly * SCALE, ...extra });
  };
  const click = async (lx, ly) => {
    await mouse('mousePressed', lx, ly, { button: 'left', clickCount: 1 });
    await sleep(30);
    await mouse('mouseReleased', lx, ly, { button: 'left', clickCount: 1 });
  };
  const key = async (code, keyName, keyCode) => {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyCode });
    await sleep(30);
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: keyCode });
  };
  const shot = async (name) => {
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    console.log('shot', name);
  };
  const waitIdle = async (n = 30) => {
    for (let i = 0; i < n; i += 1) {
      if (!(await run('window.__transition.busy()'))) return;
      await sleep(100);
    }
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(1400);
  await run('document.fonts.ready');
  await sleep(400);

  // ---- 第 1 天 ----
  await click(240, 135);
  await sleep(2400);
  let s = await openingSnapshot();
  if (s.phase !== 'intel' || !s.intel?.visible) throw new Error(`opening intel missing: ${s.phase}`);
  // 第 1 天开场情报由 drive-opening 专项覆盖。
  await run('window.__opening.skipMorning()');
  await sleep(400);
  s = await openingSnapshot();
  if (s.phase !== 'ringing') throw new Error(`opening skipMorning failed: ${s.phase}`);
  await click(128, 210);
  await sleep(700);
  for (let i = 0; i < 40; i += 1) {
    s = await openingSnapshot();
    if (s.choice) break;
    await click(240, 150);
    await sleep(160);
  }
  if (!s.choice) throw new Error('choice did not open');
  await sleep(450);
  await click(240, OPENING_ROW[OPENING]);
  await sleep(900);
  for (let i = 0; i < 30; i += 1) {
    if ((await openingSnapshot()).phase === 'title') break;
    await click(240, 150);
    await sleep(160);
  }
  await click(240, 150);
  await sleep(500);
  s = await openingSnapshot();
  if (!s.timeline.visible) throw new Error('timeline did not open after title');
  await key('Escape', 'Escape', 27);
  await sleep(1000);
  if (!(await run('!!window.__map'))) throw new Error('day 2 map missing');
  await sleep(500);
  await click(240, 150);
  await sleep(700);

  // ---- 第 2 天 ----
  s = await daySnapshot();
  if (s?.day !== 2) throw new Error('day 2 did not start');
  if (s?.phase !== 'news' || !s.news.visible) throw new Error(`day 2 news missing: ${s?.phase}`);
  await waitIdle();
  await sleep(450);
  await click(240, 150);
  await sleep(400);
  s = await daySnapshot();
  if (s?.phase !== 'intel' || !s.intel?.visible) {
    throw new Error(`day 2 intel missing: ${s?.phase}`);
  }
  await run('window.__day.skipMorning()');
  await sleep(400);
  s = await daySnapshot();
  if (s?.phase !== 'ringing') throw new Error(`day 2 skipMorning failed: ${s?.phase}`);
  await click(128, 210);
  await sleep(600);
  for (let i = 0; i < 24; i += 1) {
    s = await daySnapshot();
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  if (!s.board?.visible) throw new Error('ration board did not open');
  await sleep(450);
  await key('Digit1', '1', 49);
  await sleep(200);
  await key('Space', ' ', 32);
  await sleep(600);
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  if (!s.board?.visible) throw new Error('coal board did not open');
  await sleep(450);
  await key('Digit3', '3', 51);
  await sleep(200);
  await key('Space', ' ', 32);
  await sleep(600);
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(170);
  }
  s = await daySnapshot();
  if (s?.phase !== 'dayEnd' || s?.day !== 3) throw new Error('day 2 did not end into day 3');

  // ---- 第 3 天：沙盘防守 ----
  await sleep(650);
  await click(240, 150);
  for (let i = 0; i < 30; i += 1) {
    const m = await mapSnapshot();
    if (m?.mode === 'defense' && m.day === 3) break;
    await sleep(200);
  }
  let map = null;
  for (let i = 0; i < 30; i += 1) {
    map = await mapSnapshot();
    if (map?.phase === 'news') break;
    await sleep(100);
  }
  if (map?.phase !== 'news' || !map.news.visible) throw new Error(`day 3 news missing: ${map?.phase}`);
  await waitIdle();
  await sleep(450);
  await click(240, 150);
  await sleep(500);
  map = await mapSnapshot();
  if (map?.phase !== 'intel' || !map.intel?.visible) {
    throw new Error(`day 3 intel missing: ${map?.phase}`);
  }
  // 第 3 天情报夹与战后处置由 drive-day03 专项覆盖。
  await run('window.__map.skipMorning()');
  await sleep(500);
  if ((await mapSnapshot())?.phase !== 'defense') throw new Error('day 3 defense did not start');

  await mouse('mouseMoved', 233, 141);
  await sleep(100);
  await mouse('mousePressed', 233, 141, { button: 'left', clickCount: 1 });
  await sleep(80);
  for (let i = 1; i <= 6; i += 1) {
    const x = 233 + (300 - 233) * (i / 6);
    const y = 141 + (195 - 141) * (i / 6);
    await mouse('mouseMoved', x, y, { button: 'left', buttons: 1 });
    await sleep(45);
  }
  await mouse('mouseReleased', 300, 195, { button: 'left', clickCount: 1 });
  await sleep(300);
  map = await mapSnapshot();
  if (map?.defense?.selected !== 'south' || map?.defense?.dragging) {
    throw new Error('reserve flag did not drop on south');
  }
  await click(428, 259);
  await sleep(500);
  map = await mapSnapshot();
  if (map?.phase !== 'aftermath') throw new Error(`expected aftermath, got ${map?.phase}`);
  await click(240, 150);
  await sleep(300);
  await click(240, 150);
  await sleep(500);
  map = await mapSnapshot();
  if (map?.phase !== 'specialIntro') throw new Error(`day 3 evening missing: ${map?.phase}`);
  await run('window.__map.skipEvening()');
  await sleep(500);
  map = await mapSnapshot();
  if (map?.phase !== 'dayEnd') throw new Error(`expected day 3 end, got ${map?.phase}`);

  // ---- 第 3 天 → 第 4 天：日结后应重新进军情图，而不是停住 ----
  await sleep(650);
  await click(240, 150);
  let day4Map = null;
  for (let i = 0; i < 40; i += 1) {
    day4Map = await mapSnapshot();
    if (day4Map?.day === 4 && day4Map?.mode === 'briefing' && day4Map?.phase !== 'reveal') break;
    await sleep(150);
  }
  console.log('day4 map', JSON.stringify({
    mode: day4Map?.mode,
    phase: day4Map?.phase,
    day: day4Map?.day,
    siegeDay: day4Map?.siegeDay,
    daysToThaw: day4Map?.daysToThaw,
    foodDays: day4Map?.foodDays,
    coalDays: day4Map?.coalDays,
    ammoDays: day4Map?.ammoDays,
  }));
  if (day4Map?.day !== 4 || day4Map?.mode !== 'briefing') {
    throw new Error('day 3 end did not continue into day 4 map');
  }
  await waitIdle();
  await click(240, 150);

  // ---- 第 4 天：晨报 ----
  for (let i = 0; i < 40; i += 1) {
    s = await daySnapshot();
    if (s?.day === 4 && s?.phase === 'news') break;
    await sleep(150);
  }
  if (s?.day !== 4 || s?.phase !== 'news' || !s.news.visible) {
    throw new Error(`day 4 news missing: ${JSON.stringify(s?.phase)}`);
  }
  if (s.news.world?.[0]?.text !== '抢粮' || s.news.world?.[1]?.text !== '传单写自治') {
    throw new Error(`day 4 world news wrong: ${JSON.stringify(s.news.world)}`);
  }
  if (s.news.letter?.text !== '自治是什么？') throw new Error('day 4 letter wrong');
  await waitIdle();
  await sleep(500);
  await shot('day04-0-news.png');
  await click(240, 150);
  await sleep(400);
  s = await daySnapshot();
  if (s?.phase !== 'intel' || !s.intel?.visible) {
    throw new Error(`day 4 intel missing: ${s?.phase}`);
  }
  // 第 4 天情报夹由 drive-day04 专项覆盖；这里只推进到响铃。
  await run('window.__day.skipMorning()');
  await sleep(400);
  s = await daySnapshot();
  if (s?.phase !== 'ringing') throw new Error(`day 4 skipMorning failed: ${s?.phase}`);

  // ---- 电话 → 传单 ----
  await click(128, 210);
  await sleep(600);
  for (let i = 0; i < 24; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'leaflet' || s.leaflet?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  if (s?.phase !== 'leaflet' || !s.leaflet?.visible) {
    throw new Error(`leaflet did not open: ${JSON.stringify(s?.phase)}`);
  }
  await sleep(500);
  await shot('day04-1-leaflet.png');

  // 拿起 → 撕掉
  await click(240, 100);
  await sleep(250);
  s = await daySnapshot();
  console.log('leaflet held', JSON.stringify({ held: s.leaflet?.held, torn: s.leaflet?.torn }));
  if (!s.leaflet?.held) throw new Error('leaflet was not picked up');
  await shot('day04-2-leaflet-held.png');
  // 两条物理路径都走：撕掉 / 放回桌上。
  await click(KEEP_LEAFLET ? 238 : 338, 238);
  await sleep(KEEP_LEAFLET ? 500 : 900);
  s = await daySnapshot();
  console.log(KEEP_LEAFLET ? 'after keep' : 'after tear', JSON.stringify({
    phase: s?.phase,
    torn: s?.leaflet?.torn,
    visible: s?.leaflet?.visible,
    sheet: s?.sheet,
  }));
  if (s.leaflet?.torn !== !KEEP_LEAFLET) {
    throw new Error(`leaflet torn flag should be ${!KEEP_LEAFLET}`);
  }
  if (s?.phase !== 'phonebook' || !s.phonebook?.visible) {
    throw new Error(`phonebook did not open: ${JSON.stringify(s?.phase)}`);
  }
  await sleep(500);
  await shot('day04-3-phonebook.png');

  // 商会第一次占线，第二次通；再问医院、报馆。
  await click(160, 110);
  await sleep(1100);
  s = await daySnapshot();
  console.log('phonebook busy', JSON.stringify({
    phase: s.phonebook?.phase,
    speaker: s.phonebook?.speaker,
    dialogue: s.phonebook?.dialogue,
    busyHeard: s.phonebook?.busyHeard,
  }));
  if (s.phonebook?.phase !== 'talking' || s.phonebook?.busyHeard !== true) {
    throw new Error('council busy line missing');
  }
  await shot('day04-3a-phonebook-busy.png');
  await click(300, 160);
  await sleep(250);

  await click(160, 110);
  await sleep(1100);
  s = await daySnapshot();
  if (!s.phonebook?.contacted?.includes('council')) throw new Error('council call did not connect');
  await click(300, 160);
  await sleep(250);

  await click(160, 136);
  await sleep(1100);
  s = await daySnapshot();
  if (!s.phonebook?.contacted?.includes('hospital')) throw new Error('hospital call did not connect');
  await click(300, 160);
  await sleep(250);

  await click(160, 162);
  await sleep(1100);
  s = await daySnapshot();
  console.log('phonebook calls', JSON.stringify(s.phonebook?.contacted));
  if (s.phonebook?.contacted?.join(',') !== 'council,hospital,press') {
    throw new Error(`phonebook contacts wrong: ${JSON.stringify(s.phonebook?.contacted)}`);
  }
  await shot('day04-3b-phonebook-press.png');
  await click(300, 160);
  await sleep(250);

  await click(240, 246);
  await sleep(400);
  s = await daySnapshot();
  if (s?.phase !== 'day4' || !s.sheet?.visible) throw new Error('day 4 sheet did not open after phonebook');
  if (s.sheet.options.join(',') !== 'suppress,requisition,publish') {
    throw new Error(`day 4 options wrong: ${s.sheet.options}`);
  }
  await shot('day04-3c-sheet.png');

  // 登报 → 子选择
  await click(200, 230);
  await sleep(400);
  s = await daySnapshot();
  console.log('day4 sub', JSON.stringify({ phase: s?.phase, options: s?.headline?.options }));
  if (s?.phase !== 'day4Sub' || !s.headline?.visible) throw new Error('publish headline folder missing');
  if (s.headline.options.join(',') !== 'debunk,original,investigate') {
    throw new Error(`day 4 sub options wrong: ${s.headline.options}`);
  }
  await shot('day04-4-sub.png');

  const before = await gameSnapshot();
  await click(200, SUB_ROW[DAY4_SUB]); // debunk / original / investigate
  await sleep(1200);
  s = await daySnapshot();
  const after = await gameSnapshot();
  console.log('day4 result', JSON.stringify({
    phase: s?.phase,
    consequence: s?.consequence,
    day4: after.choices.day4,
    day4Main: after.choices.day4Main,
    day4Sub: after.choices.day4Sub,
    offerRumor: after.flags.offerRumor,
    leafletTorn: after.flags.leafletTorn,
    stats: after.stats,
    factions: after.factions,
  }));
  const expect = SUB_EXPECT[DAY4_SUB];
  if (s?.phase !== 'day4After') throw new Error(`expected day4After, got ${s?.phase}`);
  if (!s.consequence?.visible || s.consequence.key !== expect.key) {
    throw new Error(`day 4 consequence wrong: ${JSON.stringify(s.consequence)}`);
  }
  if (s.consequence.hasImage !== true) throw new Error('day 4 consequence image missing');
  if (expect.variant && !s.consequence.caption.includes(expect.variant)) {
    throw new Error(`debunk ${OPENING} variant caption missing: ${s.consequence.caption}`);
  }
  if (after.choices.day4 !== `publish-${DAY4_SUB}`) throw new Error('day4 choice not recorded');
  if (after.choices.day4Main !== 'publish' || after.choices.day4Sub !== DAY4_SUB) {
    throw new Error('day4 main/sub not recorded');
  }
  if (Boolean(after.flags.offerRumor) !== expect.rumor) throw new Error('offerRumor flag wrong');
  if (after.flags.leafletTorn !== !KEEP_LEAFLET) {
    throw new Error(`leafletTorn flag should be ${!KEEP_LEAFLET}`);
  }
  const delta = (key) => after.stats[key] - before.stats[key];
  const fdelta = (key) => after.factions[key] - before.factions[key];
  for (const [key, value] of Object.entries(expect.stats)) {
    if (delta(key) !== value) {
      throw new Error(`${DAY4_SUB} stats.${key}: ${delta(key)}, expected ${value}`);
    }
  }
  for (const [key, value] of Object.entries(expect.factions)) {
    if (fdelta(key) !== value) {
      throw new Error(`${DAY4_SUB} factions.${key}: ${fdelta(key)}, expected ${value}`);
    }
  }
  await shot('day04-5-consequence.png');

  // ---- 后果字幕 → 日结 ----
  await click(240, 150);
  await sleep(300);
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(170);
  }
  s = await daySnapshot();
  console.log('day4 end', JSON.stringify({
    phase: s?.phase,
    endedDay: s?.endedDay,
    day: s?.day,
    endedFood: s?.endedFoodDays,
    endedCoal: s?.endedCoalDays,
    foodDays: s?.foodDays,
    coalDays: s?.coalDays,
    ammoDays: s?.ammoDays,
    continued: s?.continued,
  }));
  if (s?.phase !== 'dayEnd' || s?.endedDay !== 4) throw new Error('day 4 did not end');
  if (s?.day !== 5) throw new Error(`next day is ${s?.day}`);
  if (s?.endedFoodDays !== 8 || s?.endedCoalDays !== 7 || s?.endedAmmoDays !== 7) {
    throw new Error(`day 4 ended stock wrong: ${s?.endedFoodDays}/${s?.endedCoalDays}/${s?.endedAmmoDays}`);
  }
  if (s?.foodDays !== 7 || s?.coalDays !== 6 || s?.ammoDays !== 6) {
    throw new Error(`day 5 morning stock wrong: ${s?.foodDays}/${s?.coalDays}/${s?.ammoDays}`);
  }
  await shot('day04-6-end.png');

  // 第 4 天日结 → 第 5 天军情图（第 5 天已接入）。
  await sleep(700);
  await click(240, 150);
  let map5 = null;
  for (let i = 0; i < 40; i += 1) {
    map5 = await mapSnapshot();
    if (map5?.day === 5 && map5?.mode === 'briefing' && map5?.phase !== 'reveal') break;
    await sleep(150);
  }
  console.log('day5 map', JSON.stringify({ day: map5?.day, mode: map5?.mode, phase: map5?.phase }));
  if (map5?.day !== 5 || map5?.mode !== 'briefing') {
    throw new Error('day 4 did not continue into day 5 map');
  }
  await shot('day04-7-day5map.png');

  // ---- 第 5 天：晨报 ----
  await waitIdle();
  await click(240, 150);
  for (let i = 0; i < 40; i += 1) {
    s = await daySnapshot();
    if (s?.day === 5 && s?.phase === 'news') break;
    await sleep(150);
  }
  console.log('day5 news', JSON.stringify({
    phase: s?.phase,
    day: s?.day,
    headline: s?.news?.headline,
    world: s?.news?.world,
    letter: s?.news?.letter,
  }));
  if (s?.day !== 5 || s?.phase !== 'news' || !s.news?.visible) {
    throw new Error(`day 5 news missing: ${JSON.stringify(s?.phase)}`);
  }
  if (s.news.headline !== '南境的条件') throw new Error(`day 5 headline wrong: ${s.news.headline}`);
  if (s.news.world?.[0]?.text !== '煤只够三天') throw new Error('day 5 hospital news wrong');
  if (!s.news.letter?.text?.includes('伤兵名单')) throw new Error('day 5 letter wrong');
  await waitIdle();
  await sleep(500);
  await shot('day05-0-news.png');
  await click(240, 150);
  await sleep(400);
  await crossIntelAndSpecial({
    day: 5,
    tag: 'day05',
    snap: daySnapshot,
    click,
    key,
    sleep,
    shot,
    pickIndex: 1,
    log: console.log,
  });

  // ---- 电话 → 煤 ----
  await click(128, 210);
  await sleep(600);
  for (let i = 0; i < 24; i += 1) {
    s = await daySnapshot();
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  console.log('day5 coal board', JSON.stringify({ visible: s?.board?.visible, mode: s?.board?.mode, options: s?.board?.options }));
  if (!s?.board?.visible || s.board.mode !== 'coal') throw new Error('day 5 coal board missing');
  if (s.board.options.join(',') !== 'hospital,garrison,workers,split') {
    throw new Error(`day 5 coal options wrong: ${s.board.options}`);
  }
  await sleep(450);
  await shot('day05-1-coal.png');

  const beforeCoal = await gameSnapshot();
  await key('Digit1', '1', 49);
  await sleep(200);
  await key('Space', ' ', 32);
  await sleep(800);
  s = await daySnapshot();
  const afterCoal = await gameSnapshot();
  console.log('day5 coal result', JSON.stringify({
    phase: s?.phase,
    consequence: s?.consequence,
    coal5: afterCoal.choices.coal5,
    coalDays: afterCoal.coalDays,
  }));
  if (s?.phase !== 'coalAfter' || !s.consequence?.visible || s.consequence.key !== 'coal-hospital') {
    throw new Error(`day 5 coal consequence wrong: ${JSON.stringify(s?.consequence)}`);
  }
  if (afterCoal.choices.coal5 !== 'hospital') throw new Error('day 5 coal choice not recorded');
  if (afterCoal.coalDays !== beforeCoal.coalDays - 3) throw new Error('day 5 coal stock wrong');
  if (afterCoal.stats.trust !== beforeCoal.stats.trust + 4) throw new Error('day 5 hospital trust wrong');
  if (afterCoal.stats.order !== beforeCoal.stats.order + 3) throw new Error('day 5 hospital order wrong');
  if (afterCoal.stats.supply !== beforeCoal.stats.supply - 2) throw new Error('day 5 hospital supply wrong');
  await shot('day05-2-coal-consequence.png');

  // ---- 印刷间 ----
  await click(240, 150);
  await sleep(300);
  for (let i = 0; i < 20; i += 1) {
    s = await daySnapshot();
    if (s.press?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  console.log('day5 press', JSON.stringify({ visible: s?.press?.visible, pulled: s?.press?.pulled }));
  if (!s.press?.visible) throw new Error('press room did not open');
  await sleep(500);
  await shot('day05-3-press-room.png');

  await click(420, 190);
  await sleep(500);
  s = await daySnapshot();
  if (!s.press?.pulled) throw new Error('press lever did not pull');
  await shot('day05-4-press-options.png');

  const beforePress = await gameSnapshot();
  await click(200, 188); // 第 2 行：同仇敌忾社论
  await sleep(1000);
  s = await daySnapshot();
  const afterPress = await gameSnapshot();
  console.log('day5 press result', JSON.stringify({
    phase: s?.phase,
    press: afterPress.choices.press,
    stats: afterPress.stats,
    factions: afterPress.factions,
  }));
  if (s?.phase !== 'pressAfter') throw new Error(`expected pressAfter, got ${s?.phase}`);
  if (afterPress.choices.press !== 'editorial') throw new Error('press choice not recorded');
  if (afterPress.stats.trust !== beforePress.stats.trust + 5) throw new Error('press trust wrong');
  if (afterPress.stats.order !== beforePress.stats.order - 2) throw new Error('press order wrong');
  if (afterPress.factions.press !== beforePress.factions.press + 6) throw new Error('press faction wrong');
  if (afterPress.factions.capital !== beforePress.factions.capital - 2) throw new Error('press capital wrong');

  // 社论字幕 → 医院走廊
  for (let i = 0; i < 20; i += 1) {
    s = await daySnapshot();
    if (s.consequence?.visible && s.consequence.key === 'hospital') break;
    await click(240, 150);
    await sleep(180);
  }
  console.log('day5 hospital', JSON.stringify({ consequence: s?.consequence, phase: s?.phase }));
  if (!s.consequence?.visible || s.consequence.key !== 'hospital') throw new Error('hospital still missing');
  if (s.consequence.hasImage !== true) throw new Error('hospital still image missing');
  await shot('day05-5-hospital.png');

  // 医院字幕 → 白旗
  await click(240, 150);
  await sleep(300);
  for (let i = 0; i < 16; i += 1) {
    s = await daySnapshot();
    if (s.whiteFlag) break;
    await click(240, 150);
    await sleep(200);
  }
  const gameAtFlag = await gameSnapshot();
  console.log('day5 white flag', JSON.stringify({ whiteFlag: s?.whiteFlag, flag: gameAtFlag.flags.whiteFlagSeen, phase: s?.phase }));
  if (!s?.whiteFlag || gameAtFlag.flags.whiteFlagSeen !== true) throw new Error('white flag hook missing');
  await shot('day05-6-whiteflag.png');

  let nightSeen = false;
  for (let i = 0; i < 18; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'night' && !nightSeen) {
      console.log('day5 night', JSON.stringify(s.subtitle));
      if (s.choices.micro5 !== 'wait-coal') throw new Error(`day5 micro5: ${s.choices.micro5}`);
      nightSeen = true;
      await sleep(400);
      await shot('day05-6b-night.png');
    }
    if (s.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(200);
  }
  if (!nightSeen) throw new Error('day 5 night close did not appear');
  s = await daySnapshot();
  console.log('day5 end', JSON.stringify({
    phase: s?.phase,
    endedDay: s?.endedDay,
    day: s?.day,
    endedFood: s?.endedFoodDays,
    endedCoal: s?.endedCoalDays,
    endedAmmo: s?.endedAmmoDays,
    foodDays: s?.foodDays,
    coalDays: s?.coalDays,
    ammoDays: s?.ammoDays,
    continued: s?.continued,
  }));
  if (s?.phase !== 'dayEnd' || s?.endedDay !== 5) throw new Error('day 5 did not end');
  if (s?.choices.micro5 !== 'wait-coal') throw new Error(`day5 micro5: ${s?.choices.micro5}`);
  if (s?.day !== 6) throw new Error(`next day is ${s?.day}`);
  if (s?.endedFoodDays !== 7 || s?.endedCoalDays !== 3 || s?.endedAmmoDays !== 6) {
    throw new Error(`day 5 ended stock wrong: ${s?.endedFoodDays}/${s?.endedCoalDays}/${s?.endedAmmoDays}`);
  }
  if (s?.foodDays !== 6 || s?.coalDays !== 2 || s?.ammoDays !== 5) {
    throw new Error(`day 6 morning stock wrong: ${s?.foodDays}/${s?.coalDays}/${s?.ammoDays}`);
  }

  // 第一幕存档点：第 6 天 05:40 的完整状态，供第二幕接档。
  const checkpoint = await run(`(() => {
    const raw = localStorage.getItem('beiling.act1.checkpoint.v1');
    if (!raw) return null;
    const save = JSON.parse(raw);
    return {
      version: save.version,
      scene: save.scene,
      savedAt: save.savedAt,
      day: save.snapshot?.day,
      food: save.snapshot?.foodDays,
      coal: save.snapshot?.coalDays,
      ammo: save.snapshot?.ammoDays,
      opening: save.snapshot?.choices?.opening,
      coal5: save.snapshot?.choices?.coal5,
      press: save.snapshot?.choices?.press,
      whiteFlag: save.snapshot?.flags?.whiteFlagSeen,
      trust: save.snapshot?.stats?.trust,
    };
  })()`);
  console.log('act1 checkpoint', JSON.stringify(checkpoint));
  if (!checkpoint) throw new Error('act1 checkpoint missing at day 5 end');
  if (checkpoint.version !== 1 || checkpoint.scene !== 'dayStart' || checkpoint.day !== 6) {
    throw new Error(`act1 checkpoint header wrong: ${JSON.stringify(checkpoint)}`);
  }
  if (checkpoint.food !== 6 || checkpoint.coal !== 2 || checkpoint.ammo !== 5) {
    throw new Error(`act1 checkpoint stock wrong: ${checkpoint.food}/${checkpoint.coal}/${checkpoint.ammo}`);
  }
  if (checkpoint.opening !== OPENING || checkpoint.coal5 !== 'hospital' || checkpoint.press !== 'editorial') {
    throw new Error(`act1 checkpoint choices wrong: ${JSON.stringify(checkpoint)}`);
  }
  if (checkpoint.whiteFlag !== true || checkpoint.trust !== 53) {
    throw new Error(`act1 checkpoint state wrong: ${JSON.stringify(checkpoint)}`);
  }
  await shot('day05-7-end.png');

  // 第 5 天结束 → 第 6 天军情图：第一幕不再停在空日结。
  await sleep(650);
  await click(240, 150);
  let nextMap = null;
  for (let i = 0; i < 50; i += 1) {
    nextMap = await mapSnapshot();
    if (nextMap?.day === 6 && nextMap?.mode === 'briefing') break;
    await sleep(150);
  }
  console.log('day 6 map', JSON.stringify({
    day: nextMap?.day,
    mode: nextMap?.mode,
    phase: nextMap?.phase,
    stock: [nextMap?.foodDays, nextMap?.coalDays, nextMap?.ammoDays],
  }));
  if (nextMap?.day !== 6 || nextMap?.mode !== 'briefing') {
    throw new Error('day 5 did not continue into day 6 map');
  }
  if (nextMap?.foodDays !== 6 || nextMap?.coalDays !== 2 || nextMap?.ammoDays !== 5) {
    throw new Error(`day 6 map stock wrong: ${nextMap?.foodDays}/${nextMap?.coalDays}/${nextMap?.ammoDays}`);
  }

  const errors = await run('window.__errors');
  const missing = await run('window.__bitmapText.missing()');
  console.log('errors', JSON.stringify(errors));
  console.log('missing glyphs', JSON.stringify(missing));
  if (errors.length) throw new Error(`runtime errors: ${JSON.stringify(errors)}`);
  if (missing.length) throw new Error(`missing glyphs: ${missing.join(' ')}`);
  ws.close();
} catch (err) {
  console.error('FAILED', err?.stack || String(err));
  process.exitCode = 1;
} finally {
  if (chrome.exitCode === null) {
    spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  }
  await sleep(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {});
}
