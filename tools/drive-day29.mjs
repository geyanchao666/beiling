// 用真实鼠标/键盘走完第 1 天开局 + 第 2 天一天，验证玩家实际能玩。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&supply=0';
const PORT = 9455;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day29-'));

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
  const click = async (lx, ly) => {
    const x = lx * SCALE;
    const y = ly * SCALE;
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(30);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const drag = async (from, to, { hold = 0, probe = null } = {}) => {
    const x1 = from.x * SCALE;
    const y1 = from.y * SCALE;
    const x2 = to.x * SCALE;
    const y2 = to.y * SCALE;
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 });
    await sleep(60);
    for (let i = 1; i <= 6; i += 1) {
      await cdp('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: x1 + ((x2 - x1) * i) / 6,
        y: y1 + ((y2 - y1) * i) / 6,
        button: 'left',
        buttons: 1,
      });
      await sleep(30);
    }
    if (probe) await probe();
    if (hold) await sleep(hold);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 });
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

  let consequenceKeys = [];
  for (let i = 0; i < 50; i += 1) {
    consequenceKeys = await run('window.__consequenceImages ?? []');
    if (consequenceKeys.length === 35) break;
    await sleep(100);
  }
  console.log('0a consequence images', consequenceKeys.length, JSON.stringify(consequenceKeys));
  if (consequenceKeys.length !== 35) {
    throw new Error(`consequence images loaded: ${consequenceKeys.length}, expected 35`);
  }

  console.log('0 start', (await openingSnapshot()).phase);
  await click(240, 135);
  await sleep(2400);
  let s = await openingSnapshot();
  console.log('1 after start', s.phase, 'audio', s.audio, JSON.stringify(s.intel));
  if (s.phase !== 'intel' || !s.intel?.visible) throw new Error('opening intel missing');
  // 第 1 天开场情报由 drive-opening 专项覆盖；这里只推进到电话。
  await run('window.__opening.skipMorning()');
  await sleep(400);
  s = await openingSnapshot();
  if (s.phase !== 'ringing') throw new Error('opening skipMorning failed');
  await click(128, 210);
  await sleep(700);
  s = await openingSnapshot();
  console.log('2 after phone', s.phase);
  if (s.phase !== 'call') throw new Error('phone click did not answer');

  for (let i = 0; i < 40; i += 1) {
    s = await openingSnapshot();
    if (s.choice) break;
    await click(240, 150);
    await sleep(160);
  }
  s = await openingSnapshot();
  console.log('3 choice', JSON.stringify(s.choice));
  if (!s.choice) throw new Error('choice did not open');
  await sleep(450);
  await click(240, 195);
  await sleep(900);
  s = await openingSnapshot();
  console.log('4 headline', s.phase, s.chosen);
  if (s.phase !== 'aftermath') throw new Error('headline click did not choose');

  for (let i = 0; i < 30; i += 1) {
    if ((await openingSnapshot()).phase === 'title') break;
    await click(240, 150);
    await sleep(160);
  }
  await sleep(500);
  s = await openingSnapshot();
  console.log('5 title', s.phase);
  if (s.phase !== 'title') throw new Error('did not reach title');

  await click(240, 150);
  await sleep(500);
  s = await openingSnapshot();
  console.log('5a timeline', JSON.stringify(s.timeline));
  if (!s.timeline.visible) throw new Error('timeline did not open after title');
  if (s.timeline.count !== 30) throw new Error(`timeline count is ${s.timeline.count}`);
  if (s.timeline.current !== 17 || s.timeline.selected !== 17) {
    throw new Error(`timeline current/selected is ${s.timeline.current}/${s.timeline.selected}`);
  }
  await shot('day29-0a-timeline.png');
  await key('ArrowRight', 'ArrowRight', 39);
  await sleep(150);
  s = await openingSnapshot();
  if (s.timeline.selected !== 18) throw new Error(`timeline arrow selected ${s.timeline.selected}`);
  await key('Escape', 'Escape', 27);
  await sleep(1000);
  const mapStarted = await run('!!window.__map');
  const map = await mapSnapshot();
  console.log('6 map', mapStarted, map?.phase, map?.day, JSON.stringify(map?.threat));
  if (!mapStarted || !map) throw new Error('map scene did not start');
  if (map.day !== 2) throw new Error(`map day is ${map.day}`);
  if (map.siegeDay !== 18) throw new Error(`map siege day is ${map.siegeDay}`);
  if (map.daysToThaw !== 13) throw new Error(`map days to thaw is ${map.daysToThaw}`);
  if (map.threat.south !== 6) throw new Error(`map south threat is ${map.threat.south}`);
  if (await run('!!window.__day')) throw new Error('day started before map continue');
  await shot('day29-0-map.png');

  // 军情图底栏的“战局”页签
  await click(431, 259);
  await sleep(400);
  const mapTimeline = (await mapSnapshot())?.timeline;
  console.log('6b map timeline', JSON.stringify({
    visible: mapTimeline?.visible,
    current: mapTimeline?.current,
    count: mapTimeline?.count,
  }));
  if (!mapTimeline?.visible || mapTimeline.count !== 30 || mapTimeline.current !== 18) {
    throw new Error(`map timeline wrong: ${JSON.stringify(mapTimeline)}`);
  }
  await shot('day29-0b-map-timeline.png');
  await key('Escape', 'Escape', 27);
  await sleep(300);
  if ((await mapSnapshot())?.timeline?.visible) throw new Error('map timeline did not close');

  await sleep(500);
  await click(240, 150);
  await sleep(700);
  const started = await run('!!window.__day');
  s = await daySnapshot();
  console.log('7 第 2 天', started, s?.phase);
  if (!started) throw new Error('day scene did not start');
  if (s.phase !== 'news') throw new Error(`expected news, got ${s.phase}`);
  if (s.day !== 2) throw new Error(`day is ${s.day}`);
  if (s.siegeDay !== 18) throw new Error(`siege day is ${s.siegeDay}`);
  if (s.daysToThaw !== 13) throw new Error(`days to thaw is ${s.daysToThaw}`);
  if (s.foodDays !== 9) throw new Error(`morning food is ${s.foodDays}`);
  if (s.coalDays !== 13) throw new Error(`morning coal is ${s.coalDays}`);
  if (s.ammoDays !== 11) throw new Error(`morning ammo is ${s.ammoDays}`);
  if (!s.news.visible) throw new Error('news card is not visible');
  if (s.news.day !== 2) throw new Error(`news day is ${s.news.day}`);
  console.log('7a news', JSON.stringify(s.news));
  await sleep(450);
  await shot('day29-1a-news.png');
  await click(365, 219);
  await sleep(400);
  s = await daySnapshot();
  console.log('7a2 timeline from news', JSON.stringify(s.timeline));
  if (!s.timeline.visible || s.timeline.count !== 30 || s.timeline.current !== 18) {
    throw new Error(`news timeline wrong: ${JSON.stringify(s.timeline)}`);
  }
  await shot('day29-1b-timeline.png');
  await key('Escape', 'Escape', 27);
  await sleep(300);
  s = await daySnapshot();
  if (s.timeline.visible) throw new Error('timeline did not close');
  if (!s.news.visible) throw new Error('news card should still be open after timeline');
  await click(240, 150);
  await sleep(500);
  s = await daySnapshot();
  console.log('7b after news', s.phase, JSON.stringify(s.intel));
  if (s.phase !== 'intel' || !s.intel?.visible) {
    throw new Error(`expected intel folder after news, got ${s.phase}`);
  }
  if (s.intel.page !== 0 || s.intel.kind !== 'briefing') {
    throw new Error(`intel should open on briefing, got ${JSON.stringify(s.intel)}`);
  }
  if (s.intel.echo !== 2) throw new Error(`echo lines: ${s.intel.echo}`);
  if (s.intel.echoLabel !== '昨日头版') throw new Error(`echo label: ${s.intel.echoLabel}`);
  if (!s.intel.echoText.includes('援军')) throw new Error(`echo text: ${s.intel.echoText}`);
  await sleep(350);
  await shot('day29-1b-intel-briefing.png');

  await click(240, 150);
  await sleep(350);
  s = await daySnapshot();
  console.log('7c intel file 1', JSON.stringify(s.intel));
  if (s.intel?.page !== 1 || s.intel.kind !== 'file') {
    throw new Error(`intel page 1 wrong: ${JSON.stringify(s.intel)}`);
  }
  await shot('day29-1c-intel-file.png');

  await click(240, 150);
  await sleep(350);
  s = await daySnapshot();
  console.log('7d intel file 2', JSON.stringify(s.intel));
  if (s.intel?.page !== 2 || s.intel.kind !== 'file') {
    throw new Error(`intel page 2 wrong: ${JSON.stringify(s.intel)}`);
  }
  await shot('day29-1d-intel-file-2.png');

  await click(240, 150);
  await sleep(350);
  s = await daySnapshot();
  console.log('7e intel photo', JSON.stringify(s.intel));
  if (s.intel?.page !== 3 || s.intel.kind !== 'photo') {
    throw new Error(`intel photo page wrong: ${JSON.stringify(s.intel)}`);
  }
  if (s.intel.photoLoaded !== true) throw new Error('intel photo did not decode');
  await shot('day29-1e-intel-photo.png');

  await key('Escape', 'Escape', 27);
  await sleep(500);
  s = await daySnapshot();
  console.log('7f after intel', s.phase, JSON.stringify(s.subtitle));
  if (s.intel) throw new Error('intel folder did not close');
  if (s.phase !== 'specialIntro') throw new Error(`expected special intro, got ${s.phase}`);
  if (!s.subtitle?.text.includes('女人')) throw new Error(`special intro text: ${JSON.stringify(s.subtitle)}`);
  await shot('day29-1f-special-intro.png');

  for (let i = 0; i < 5; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'special') break;
    await click(240, 150);
    await sleep(240);
  }
  s = await daySnapshot();
  console.log('7g special sheet', s.phase, JSON.stringify(s.sheet));
  if (s.phase !== 'special' || !s.sheet?.visible) {
    throw new Error(`special sheet did not open: ${JSON.stringify(s.sheet)}`);
  }
  if (s.sheet.options.join(',') !== 'take-in,send-station,hospital') {
    throw new Error(`special options: ${s.sheet.options.join(',')}`);
  }
  await shot('day29-1g-special-sheet.png');

  await click(240, 204);
  await sleep(400);
  s = await daySnapshot();
  console.log('7h special chosen', s.phase, s.choices.micro2, JSON.stringify(s.subtitle));
  if (s.phase !== 'specialAfter') throw new Error(`expected special result, got ${s.phase}`);
  if (s.choices.micro2 !== 'send-station') throw new Error(`micro2: ${s.choices.micro2}`);
  await shot('day29-1h-special-result.png');

  for (let i = 0; i < 6; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'ringing') break;
    await click(240, 150);
    await sleep(220);
  }
  s = await daySnapshot();
  console.log('7i after special', s.phase);
  if (s.phase !== 'ringing') throw new Error(`expected ringing after special, got ${s.phase}`);
  await shot('day29-1-ringing.png');

  await click(128, 210);
  await sleep(600);
  s = await daySnapshot();
  console.log('8 call', s.phase);
  if (s.phase !== 'call') throw new Error('day phone did not answer');
  await shot('day29-2-call.png');

  let ledgerShot = false;
  for (let i = 0; i < 24; i += 1) {
    s = await daySnapshot();
    if (!ledgerShot && s.ledger.visible) {
      await sleep(450);
      s = await daySnapshot();
      console.log('9a ledger', JSON.stringify(s.ledger));
      if (s.ledger.day !== 2) throw new Error(`ledger day is ${s.ledger.day}`);
      if (s.ledger.foodDays !== 9 || s.ledger.coalDays !== 13 || s.ledger.ammoDays !== 11) {
        throw new Error(`ledger stock mismatch: ${JSON.stringify(s.ledger)}`);
      }
      if (s.ledger.report.food !== 20 || s.ledger.report.coal !== 25 || s.ledger.report.ammo !== 15) {
        throw new Error(`ledger report mismatch: ${JSON.stringify(s.ledger.report)}`);
      }
      await shot('day29-2b-ledger.png');
      ledgerShot = true;
    }
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  if (!ledgerShot) throw new Error('ration ledger did not appear');
  s = await daySnapshot();
  console.log('9 ration board', s.phase, JSON.stringify({
    visible: s.board?.visible,
    mode: s.board?.mode,
    options: s.board?.options,
  }));
  if (s.phase !== 'ration' || !s.board?.visible || s.board.mode !== 'ration') {
    throw new Error(`ration board did not open: ${JSON.stringify(s.board)}`);
  }
  if (s.board.options.length !== 3) throw new Error(`ration options: ${s.board.options.length}`);
  await sleep(450);
  await shot('day29-3-board.png');

  const rationToken = s.board.tokens[0];
  const slot = s.board.slot;
  const slotPoint = { x: slot.x + slot.w / 2, y: slot.y + slot.h / 2 };
  await drag(
    { x: rationToken.x + rationToken.w / 2, y: rationToken.y + rationToken.h / 2 },
    slotPoint,
    {
      hold: 300,
      probe: async () => {
        const live = await daySnapshot();
        console.log('9b ration drag preview', JSON.stringify(live.board.preview));
        if (!live.board.dragging) throw new Error('ration token is not dragging');
        if (live.board.preview?.foodDays !== 10) {
          throw new Error(`ration live preview food: ${JSON.stringify(live.board.preview)}`);
        }
        await shot('day29-3a-drag-preview.png');
      },
    },
  );
  s = await daySnapshot();
  console.log('9c ration dropped', JSON.stringify({
    selected: s.board.selected,
    preview: s.board.preview,
  }));
  if (s.board.selected !== 'truth') throw new Error(`ration not selected: ${JSON.stringify(s.board)}`);
  if (s.board.preview?.foodDays !== 10) {
    throw new Error(`ration preview food: ${JSON.stringify(s.board.preview)}`);
  }
  await shot('day29-3a-ration-dropped.png');

  const stamp = s.board.stamp;
  await click(stamp.x + stamp.w / 2, stamp.y + stamp.h / 2);
  await sleep(600);
  s = await daySnapshot();
  console.log('10 ration stamped', s.phase, s.choices.ration, JSON.stringify(s.consequence));
  if (s.choices.ration !== 'truth') throw new Error('ration choice not applied');
  if (!s.consequence?.visible || s.consequence.key !== 'ration-truth') {
    throw new Error(`ration consequence wrong: ${JSON.stringify(s.consequence)}`);
  }
  await shot('day29-3b-consequence-ration.png');

  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  s = await daySnapshot();
  console.log('11 coal board', s.phase, JSON.stringify({
    visible: s.board?.visible,
    mode: s.board?.mode,
    options: s.board?.options,
  }));
  if (s.phase !== 'coal' || !s.board?.visible || s.board.mode !== 'coal') {
    throw new Error(`coal board did not open: ${JSON.stringify(s.board)}`);
  }
  if (s.board.options.length !== 4) throw new Error(`coal options: ${s.board.options.length}`);
  await sleep(450);
  await shot('day29-4-coal.png');

  const coalToken = s.board.tokens[3];
  const coalSlot = s.board.slot;
  const coalSlotPoint = { x: coalSlot.x + coalSlot.w / 2, y: coalSlot.y + coalSlot.h / 2 };
  await drag(
    { x: coalToken.x + coalToken.w / 2, y: coalToken.y + coalToken.h / 2 },
    coalSlotPoint,
    {
      hold: 300,
      probe: async () => {
        const live = await daySnapshot();
        console.log('11a coal drag preview', JSON.stringify(live.board.preview));
        if (!live.board.dragging) throw new Error('coal token is not dragging');
        if (live.board.preview?.coalDays !== 9) {
          throw new Error(`coal live preview: ${JSON.stringify(live.board.preview)}`);
        }
        await shot('day29-4a-drag-preview.png');
      },
    },
  );
  s = await daySnapshot();
  console.log('11b coal dropped', JSON.stringify({
    selected: s.board.selected,
    preview: s.board.preview,
  }));
  if (s.board.selected !== 'split') throw new Error(`coal not selected: ${JSON.stringify(s.board)}`);
  if (s.board.preview?.coalDays !== 9) {
    throw new Error(`coal preview: ${JSON.stringify(s.board.preview)}`);
  }
  await shot('day29-4a-coal-dropped.png');

  const coalStamp = s.board.stamp;
  await click(coalStamp.x + coalStamp.w / 2, coalStamp.y + coalStamp.h / 2);
  await sleep(600);
  s = await daySnapshot();
  console.log('12 coal stamped', s.phase, s.choices.coal, JSON.stringify(s.consequence));
  if (s.choices.coal !== 'split') throw new Error('coal choice not applied');
  if (!s.consequence?.visible || s.consequence.key !== 'coal-split') {
    throw new Error(`coal consequence wrong: ${JSON.stringify(s.consequence)}`);
  }
  await shot('day29-4b-consequence-coal.png');

  let nightSeen = false;
  for (let i = 0; i < 16; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'night' && !nightSeen) {
      console.log('12b night', JSON.stringify(s.subtitle));
      if (s.choices.micro2 !== 'send-station') throw new Error(`night micro2: ${s.choices.micro2}`);
      nightSeen = true;
      await sleep(450);
      await shot('day29-4c-night.png');
    }
    if (s.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(170);
  }
  if (!nightSeen) throw new Error('night close did not appear');
  await sleep(400);
  s = await daySnapshot();
  console.log('13 day end', JSON.stringify({
    phase: s.phase,
    day: s.day,
    endedDay: s.endedDay,
    siegeDay: s.siegeDay,
    daysToThaw: s.daysToThaw,
    stats: s.stats,
    foodDays: s.foodDays,
    coalDays: s.coalDays,
    ammoDays: s.ammoDays,
    endedFoodDays: s.endedFoodDays,
    endedCoalDays: s.endedCoalDays,
    choices: s.choices,
  }));
  if (s.phase !== 'dayEnd') throw new Error('did not reach day end');
  if (s.choices.micro2 !== 'send-station') throw new Error(`day-end micro2: ${s.choices.micro2}`);
  if (s.endedDay !== 2) throw new Error(`ended day is ${s.endedDay}`);
  if (s.day !== 3) throw new Error(`next day is ${s.day}`);
  if (s.siegeDay !== 19) throw new Error(`next siege day is ${s.siegeDay}`);
  if (s.daysToThaw !== 12) throw new Error(`next days to thaw is ${s.daysToThaw}`);
  if (s.endedFoodDays !== 10) throw new Error(`day-end food is ${s.endedFoodDays}`);
  if (s.endedCoalDays !== 9) throw new Error(`day-end coal is ${s.endedCoalDays}`);
  if (s.foodDays !== 9) throw new Error(`expected next morning food 9, got ${s.foodDays}`);
  if (s.coalDays !== 8) throw new Error(`expected next morning coal 8, got ${s.coalDays}`);
  if (s.ammoDays !== 10) throw new Error(`expected next morning ammo 10, got ${s.ammoDays}`);
  await shot('day29-5-end.png');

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
