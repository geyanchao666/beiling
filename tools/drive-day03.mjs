// 用真实鼠标/键盘走完第 1–3 天，重点验证第 3 天沙盘防守。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&supply=0';
const PORT = 9456;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day03-'));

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
  await click(240, 195);
  await sleep(900);
  for (let i = 0; i < 30; i += 1) {
    if ((await openingSnapshot()).phase === 'title') break;
    await click(240, 150);
    await sleep(160);
  }
  await click(240, 150);
  await sleep(500);
  s = await openingSnapshot();
  console.log('0a timeline', JSON.stringify({
    visible: s.timeline.visible,
    current: s.timeline.current,
    count: s.timeline.count,
  }));
  if (!s.timeline.visible) throw new Error('timeline did not open after title');
  await shot('day03-0a-timeline.png');
  await key('Escape', 'Escape', 27);
  await sleep(1000);
  if (!(await run('!!window.__map'))) throw new Error('day 2 map missing');
  await sleep(500);
  await click(240, 150);
  await sleep(700);

  // ---- 第 2 天 ----
  s = await daySnapshot();
  console.log('1 day2', s?.phase, s?.day, s?.foodDays, s?.coalDays, s?.ammoDays);
  if (s?.day !== 2) throw new Error('day 2 did not start');
  if (s?.phase !== 'news' || !s.news.visible) throw new Error(`day 2 news missing: ${s?.phase}`);
  for (let i = 0; i < 30; i += 1) {
    if (!(await run('window.__transition.busy()'))) break;
    await sleep(100);
  }
  await sleep(450);
  await shot('day03-0b-news2.png');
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
  console.log('2 day2 end', s?.phase, s?.endedDay, s?.day, s?.foodDays, s?.coalDays, s?.ammoDays);
  if (s?.phase !== 'dayEnd' || s?.day !== 3) throw new Error('day 2 did not end into day 3');

  // 日结卡 → 第 3 天沙盘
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
  console.log('3a news', JSON.stringify({
    phase: map?.phase,
    visible: map?.news?.visible,
    day: map?.news?.day,
    headline: map?.news?.headline,
    world: map?.news?.world,
    letter: map?.news?.letter,
  }));
  if (map?.phase !== 'news' || !map.news.visible) throw new Error(`day 3 news missing: ${map?.phase}`);
  if (map.news.day !== 3) throw new Error(`day 3 news day is ${map.news.day}`);
  if (map.news.world?.[0]?.text !== '昨夜交火') throw new Error('day 3 world news is wrong');
  if (map.news.letter?.text !== '炮声一夜没停。城墙还在。') throw new Error('day 3 letter is wrong');
  for (let i = 0; i < 30; i += 1) {
    if (!(await run('window.__transition.busy()'))) break;
    await sleep(100);
  }
  await sleep(450);
  await shot('day03-0c-news3.png');

  // 晨报里的“战局”页签
  await click(365, 219);
  await sleep(400);
  map = await mapSnapshot();
  console.log('3a2 timeline', JSON.stringify({
    visible: map?.timeline?.visible,
    current: map?.timeline?.current,
    count: map?.timeline?.count,
  }));
  if (!map?.timeline?.visible || map.timeline.count !== 30) throw new Error('day 3 timeline did not open');
  if (map.timeline.current !== 19) throw new Error(`day 3 timeline current is ${map.timeline.current}`);
  await shot('day03-0d-timeline3.png');
  await key('Escape', 'Escape', 27);
  await sleep(300);
  map = await mapSnapshot();
  if (map?.timeline?.visible) throw new Error('day 3 timeline did not close');
  if (!map?.news?.visible) throw new Error('day 3 news should still be open after timeline');
  await click(240, 150);
  await sleep(500);
  map = await mapSnapshot();
  console.log('3 intel', JSON.stringify(map?.intel));
  if (map?.phase !== 'intel' || !map.intel?.visible) {
    throw new Error(`day 3 intel missing: ${map?.phase}`);
  }
  if (map.intel.echo !== 2 || map.intel.echoLabel !== '昨天的两笔账') {
    throw new Error(`day 3 echo wrong: ${JSON.stringify(map.intel)}`);
  }
  await sleep(350);
  await shot('day03-0c2-intel.png');
  for (let page = 1; page <= 3; page += 1) {
    await click(240, 150);
    await sleep(350);
    map = await mapSnapshot();
    if (map.intel?.page !== page) throw new Error(`day 3 intel page ${page}: ${JSON.stringify(map.intel)}`);
  }
  if (map.intel.photoLoaded !== true) throw new Error('day 3 intel photo did not decode');
  await shot('day03-0c3-intel-photo.png');
  await key('Escape', 'Escape', 27);
  await sleep(500);

  for (let i = 0; i < 20; i += 1) {
    map = await mapSnapshot();
    if (map?.phase === 'defense') break;
    await sleep(100);
  }
  console.log('3 defense', JSON.stringify({
    mode: map?.mode,
    phase: map?.phase,
    day: map?.day,
    siegeDay: map?.siegeDay,
    daysToThaw: map?.daysToThaw,
    threat: map?.threat,
    foodDays: map?.foodDays,
    coalDays: map?.coalDays,
    ammoDays: map?.ammoDays,
    selected: map?.defense?.selected,
    eastSeed: map?.defense?.eastSeed,
  }));
  if (map?.mode !== 'defense') throw new Error('day 3 is not defense mode');
  if (map.phase !== 'defense') throw new Error(`defense phase is ${map.phase}`);
  if (map.day !== 3 || map.siegeDay !== 19 || map.daysToThaw !== 12) throw new Error('day 3 date mismatch');
  if (map.foodDays !== 9 || map.coalDays !== 8 || map.ammoDays !== 10) throw new Error('day 3 stock mismatch');
  await shot('day03-0-defense.png');

  // 东缘彩蛋
  await click(438, 146);
  await sleep(300);
  map = await mapSnapshot();
  let game = await gameSnapshot();
  console.log('4 east egg', map?.defense?.eastSeed, game?.eastSeed);
  if (map?.defense?.eastSeed !== 1 || game?.eastSeed !== 1) throw new Error('east egg did not set eastSeed=1');

  // 拖预备队：城中心 → 南门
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
  console.log('5 dropped', map?.defense?.selected, 'dragging', map?.defense?.dragging);
  if (map?.defense?.selected !== 'south' || map?.defense?.dragging) throw new Error('reserve flag did not drop on south');
  await shot('day03-1-dropped.png');

  // 确认
  await click(428, 259);
  await sleep(500);
  map = await mapSnapshot();
  game = await gameSnapshot();
  console.log('6 confirmed', JSON.stringify({
    phase: map?.phase,
    result: map?.defense?.result,
    ammoDays: game?.ammoDays,
    threat: game?.threat,
    garrison: game?.factions?.garrison,
    hardliner: game?.factions?.enemyHardliner,
    relief: game?.factions?.relief,
    order: game?.stats?.order,
    supply: game?.stats?.supply,
    reserveUsed: game?.flags?.reserveUsed,
    choice: game?.choices?.defense,
  }));
  if (map?.phase !== 'aftermath') throw new Error(`expected aftermath, got ${map?.phase}`);
  if (map.defense.result?.choice !== 'south') throw new Error('defense result is not south');
  if (game.ammoDays !== 8) throw new Error(`ammo after south is ${game.ammoDays}`);
  if (game.threat.south !== 4) throw new Error(`threat after south is ${game.threat.south}`);
  if (game.factions.garrison !== 68) throw new Error(`garrison after south is ${game.factions.garrison}`);
  if (game.factions.enemyHardliner !== 43) throw new Error(`hardliner after south is ${game.factions.enemyHardliner}`);
  if (game.factions.relief !== 20) throw new Error(`relief after south is ${game.factions.relief}`);
  if (game.flags.reserveUsed !== true) throw new Error('reserveUsed not set');
  console.log('6a consequence', JSON.stringify(map?.consequence));
  if (!map?.consequence?.visible || map.consequence.key !== 'defense-south') {
    throw new Error(`defense consequence wrong: ${JSON.stringify(map?.consequence)}`);
  }
  await shot('day03-2-consequence.png');

  // 关掉后果静帧 → 沙盘上补完最后一句 → 日结
  await click(240, 150);
  await sleep(300);
  map = await mapSnapshot();
  console.log('6b aftermath', map?.phase, map?.defense?.aftermathIndex, JSON.stringify(map?.consequence));
  if (map?.consequence?.visible) throw new Error('defense consequence did not close');
  await shot('day03-2b-aftermath.png');
  await click(240, 150);
  await sleep(400);
  map = await mapSnapshot();
  console.log('6c evening', map?.phase, JSON.stringify(map?.subtitle));
  if (map?.phase !== 'specialIntro') throw new Error(`evening intro missing: ${map?.phase}`);
  await shot('day03-2c-evening-intro.png');

  for (let i = 0; i < 6; i += 1) {
    if (map?.phase === 'special') break;
    await click(240, 150);
    await sleep(220);
    map = await mapSnapshot();
  }
  console.log('6d special sheet', JSON.stringify(map?.sheet));
  if (map?.phase !== 'special' || !map.sheet?.visible) throw new Error('evening special sheet missing');
  if (map.sheet.options.join(',') !== 'shoot,return,labor') {
    throw new Error(`evening options: ${map.sheet.options.join(',')}`);
  }
  await shot('day03-2d-special-sheet.png');

  await click(240, 232);
  await sleep(400);
  map = await mapSnapshot();
  console.log('6e special result', map?.phase, map?.choices?.micro3, JSON.stringify(map?.subtitle));
  if (map?.phase !== 'specialAfter' || map.choices?.micro3 !== 'labor') {
    throw new Error(`evening special result wrong: ${map?.phase}/${map?.choices?.micro3}`);
  }
  await shot('day03-2e-special-result.png');

  let nightSeen = false;
  for (let i = 0; i < 14; i += 1) {
    map = await mapSnapshot();
    if (map?.phase === 'night' && !nightSeen) {
      console.log('6f night', JSON.stringify(map.subtitle));
      if (map.choices?.micro3 !== 'labor') throw new Error(`night micro3: ${map.choices?.micro3}`);
      nightSeen = true;
      await sleep(400);
      await shot('day03-2f-night.png');
    }
    if (map?.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(220);
  }
  if (!nightSeen) throw new Error('day 3 night close did not appear');

  game = await gameSnapshot();
  console.log('7 day end', JSON.stringify({
    phase: map?.phase,
    endedDay: map?.defense?.endedDay,
    endedFood: map?.defense?.endedFoodDays,
    endedCoal: map?.defense?.endedCoalDays,
    endedAmmo: map?.defense?.endedAmmoDays,
    day: map?.day,
    foodDays: game?.foodDays,
    coalDays: game?.coalDays,
    ammoDays: game?.ammoDays,
    threat: game?.threat,
  }));
  if (map?.phase !== 'dayEnd') throw new Error(`expected day end, got ${map?.phase}`);
  if (map.choices?.micro3 !== 'labor') throw new Error(`day3 micro3: ${map.choices?.micro3}`);
  if (map.defense.endedDay !== 3) throw new Error('ended day is not 3');
  if (map.defense.endedFoodDays !== 9 || map.defense.endedCoalDays !== 8 || map.defense.endedAmmoDays !== 8) {
    throw new Error(`ended stock mismatch: ${JSON.stringify(map.defense)}`);
  }
  if (game.day !== 4) throw new Error(`next day is ${game.day}`);
  if (game.foodDays !== 8 || game.coalDays !== 7 || game.ammoDays !== 7) {
    throw new Error(`next morning stock mismatch: ${JSON.stringify(game)}`);
  }
  if (game.threat.south !== 4) throw new Error(`threat on day end is ${game.threat.south}`);
  await shot('day03-3-end.png');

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
