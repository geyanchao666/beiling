// 3 天连玩：第 1 天头版 → 30 天总览 → 第 2 天配给 → 第 3 天报纸/防守 → 第 4 天。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&supply=0';
const PORT = 9457;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day0103-'));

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

  // ---- 第 1 天：头版选“半真” ----
  await click(240, 135);
  await sleep(2400);
  let s = await openingSnapshot();
  if (s.phase !== 'intel' || !s.intel?.visible) throw new Error(`opening intel missing: ${s.phase}`);
  await run('window.__opening.skipMorning()');
  await sleep(400);
  s = await openingSnapshot();
  if (s.phase !== 'ringing') throw new Error('start did not reach ringing');
  await click(128, 210);
  await sleep(700);
  for (let i = 0; i < 40; i += 1) {
    s = await openingSnapshot();
    if (s.choice) break;
    await click(240, 150);
    await sleep(160);
  }
  if (!s.choice) throw new Error('headline choice did not open');
  await sleep(450);
  await click(240, 217);
  await sleep(900);
  s = await openingSnapshot();
  console.log('1 headline', s.phase, s.chosen, JSON.stringify(s.consequence));
  if (s.phase !== 'aftermath' || s.chosen !== 'partial') throw new Error('did not choose partial');
  if (!s.consequence?.visible || s.consequence.key !== 'opening-partial') {
    throw new Error(`opening consequence wrong: ${JSON.stringify(s.consequence)}`);
  }
  await shot('day0103-0a-consequence.png');
  for (let i = 0; i < 30; i += 1) {
    if ((await openingSnapshot()).phase === 'title') break;
    await click(240, 150);
    await sleep(160);
  }
  await shot('day0103-0-title.png');

  // ---- 标题卡后的 30 天总览 ----
  await click(240, 150);
  await sleep(500);
  s = await openingSnapshot();
  console.log('2 timeline', JSON.stringify({
    visible: s.timeline.visible,
    current: s.timeline.current,
    count: s.timeline.count,
  }));
  if (!s.timeline.visible || s.timeline.count !== 30 || s.timeline.current !== 17) {
    throw new Error('opening timeline wrong');
  }
  await shot('day0103-1-timeline.png');
  await key('Escape', 'Escape', 27);
  let mapReady = null;
  for (let i = 0; i < 30; i += 1) {
    mapReady = await mapSnapshot();
    if (mapReady?.phase === 'ready') break;
    await sleep(100);
  }
  if (mapReady?.phase !== 'ready') throw new Error(`day 2 map not ready: ${mapReady?.phase}`);
  for (let i = 0; i < 30; i += 1) {
    if (!(await run('window.__transition.busy()'))) break;
    await sleep(100);
  }

  // ---- 第 2 天 ----
  await click(240, 150);
  for (let i = 0; i < 30; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'news') break;
    await sleep(100);
  }
  console.log('3 day2 news', s?.phase, s?.news?.headline);
  if (s?.phase !== 'news' || s.news.headline !== '南门告急，市民勿慌') {
    throw new Error(`day 2 news wrong: ${s?.phase} ${s?.news?.headline}`);
  }
  for (let i = 0; i < 30; i += 1) {
    if (!(await run('window.__transition.busy()'))) break;
    await sleep(100);
  }
  await sleep(400);
  await shot('day0103-2-news.png');
  await click(240, 150);
  await sleep(500);
  s = await daySnapshot();
  if (s?.phase !== 'intel' || !s.intel?.visible) throw new Error(`day 2 intel missing: ${s?.phase}`);
  await run('window.__day.skipMorning()');
  await sleep(400);
  if ((await daySnapshot())?.phase !== 'ringing') throw new Error('day 2 news did not close');
  await click(128, 210);
  await sleep(600);
  for (let i = 0; i < 24; i += 1) {
    s = await daySnapshot();
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  if (!s.board?.visible) throw new Error('ration board did not open');
  if (s.board.mode !== 'ration' || s.board.options.length !== 3) {
    throw new Error(`ration board wrong: ${JSON.stringify(s.board)}`);
  }
  await sleep(400);
  const rationToken = s.board.tokens[1];
  const slotPoint = {
    x: s.board.slot.x + s.board.slot.w / 2,
    y: s.board.slot.y + s.board.slot.h / 2,
  };
  await drag(
    { x: rationToken.x + rationToken.w / 2, y: rationToken.y + rationToken.h / 2 },
    slotPoint,
    {
      hold: 250,
      probe: async () => {
        const live = await daySnapshot();
        console.log('3a ration live', JSON.stringify(live.board.preview));
        if (!live.board.dragging || live.board.preview?.id !== 'adjust') {
          throw new Error(`ration live preview wrong: ${JSON.stringify(live.board)}`);
        }
      },
    },
  );
  s = await daySnapshot();
  if (s.board.selected !== 'adjust') throw new Error(`ration not selected: ${JSON.stringify(s.board)}`);
  console.log('3a ration preview', JSON.stringify(s.board.preview));
  if (s.board.preview?.foodDays !== 9 || !s.board.preview.deltas.length) {
    throw new Error(`ration preview wrong: ${JSON.stringify(s.board.preview)}`);
  }
  await click(s.board.stamp.x + s.board.stamp.w / 2, s.board.stamp.y + s.board.stamp.h / 2);
  await sleep(600);
  s = await daySnapshot();
  console.log('3a ration consequence', JSON.stringify(s?.consequence));
  if (!s?.consequence?.visible || s.consequence.key !== 'ration-adjust') {
    throw new Error(`ration consequence wrong: ${JSON.stringify(s?.consequence)}`);
  }
  await shot('day0103-2a-consequence-ration.png');
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.board?.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  if (!s.board?.visible) throw new Error('coal board did not open');
  if (s.board.mode !== 'coal' || s.board.options.length !== 4) {
    throw new Error(`coal board wrong: ${JSON.stringify(s.board)}`);
  }
  await sleep(400);
  const coalToken = s.board.tokens[0];
  const coalSlotPoint = {
    x: s.board.slot.x + s.board.slot.w / 2,
    y: s.board.slot.y + s.board.slot.h / 2,
  };
  await drag(
    { x: coalToken.x + coalToken.w / 2, y: coalToken.y + coalToken.h / 2 },
    coalSlotPoint,
    {
      hold: 250,
      probe: async () => {
        const live = await daySnapshot();
        console.log('3b coal live', JSON.stringify(live.board.preview));
        if (!live.board.dragging || live.board.preview?.coalDays !== 10) {
          throw new Error(`coal live preview wrong: ${JSON.stringify(live.board)}`);
        }
      },
    },
  );
  s = await daySnapshot();
  if (s.board.selected !== 'hospital') throw new Error(`coal not selected: ${JSON.stringify(s.board)}`);
  if (s.board.preview?.coalDays !== 10) {
    throw new Error(`coal preview wrong: ${JSON.stringify(s.board.preview)}`);
  }
  await click(s.board.stamp.x + s.board.stamp.w / 2, s.board.stamp.y + s.board.stamp.h / 2);
  await sleep(600);
  s = await daySnapshot();
  console.log('3b coal consequence', JSON.stringify(s?.consequence));
  if (!s?.consequence?.visible || s.consequence.key !== 'coal-hospital') {
    throw new Error(`coal consequence wrong: ${JSON.stringify(s?.consequence)}`);
  }
  await shot('day0103-2b-consequence-coal.png');
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(170);
  }
  s = await daySnapshot();
  console.log('4 day2 end', JSON.stringify({
    phase: s?.phase, endedDay: s?.endedDay, day: s?.day,
    food: s?.foodDays, coal: s?.coalDays, ammo: s?.ammoDays,
    choices: s?.choices,
  }));
  if (s?.phase !== 'dayEnd' || s?.endedDay !== 2 || s.day !== 3) throw new Error('day 2 did not end into day 3');
  if (s.choices.ration !== 'adjust' || s.choices.coal !== 'hospital') throw new Error('day 2 choices wrong');
  if (s.foodDays !== 8 || s.coalDays !== 9 || s.ammoDays !== 10) throw new Error('day 2 stock wrong');
  await shot('day0103-3-day2-end.png');

  // ---- 第 3 天：报纸 → 防守 ----
  await sleep(650);
  await click(240, 150);
  let map = null;
  for (let i = 0; i < 30; i += 1) {
    map = await mapSnapshot();
    if (map?.phase === 'news') break;
    await sleep(100);
  }
  console.log('5 day3 news', map?.phase, map?.news?.headline);
  if (map?.phase !== 'news' || map.news.headline !== '南门告急，市民勿慌') {
    throw new Error('day 3 news missing');
  }
  for (let i = 0; i < 30; i += 1) {
    if (!(await run('window.__transition.busy()'))) break;
    await sleep(100);
  }
  await sleep(400);
  await shot('day0103-4-news3.png');
  await click(240, 150);
  for (let i = 0; i < 20; i += 1) {
    map = await mapSnapshot();
    if (map?.phase === 'intel') break;
    await sleep(100);
  }
  if (map?.phase !== 'intel' || !map.intel?.visible) {
    throw new Error(`day 3 intel missing: ${map?.phase}`);
  }
  await run('window.__map.skipMorning()');
  for (let i = 0; i < 20; i += 1) {
    map = await mapSnapshot();
    if (map?.phase === 'defense') break;
    await sleep(100);
  }
  if (map?.phase !== 'defense') throw new Error('day 3 defense did not start');
  await shot('day0103-5-defense.png');

  await key('Digit2', '2', 50);
  await sleep(300);
  await key('Space', ' ', 32);
  await sleep(500);
  map = await mapSnapshot();
  let game = await gameSnapshot();
  console.log('6 defense', JSON.stringify({
    phase: map?.phase,
    choice: game?.choices?.defense,
    reserveUsed: game?.flags?.reserveUsed,
    threat: game?.threat,
    ammo: game?.ammoDays,
    garrison: game?.factions?.garrison,
    consequence: map?.consequence,
  }));
  if (map?.phase !== 'aftermath') throw new Error('defense did not resolve');
  if (game.choices.defense !== 'hold') throw new Error('defense is not hold');
  if (game.flags.reserveUsed !== false) throw new Error('hold should keep reserve');
  if (game.ammoDays !== 7) throw new Error(`ammo after hold is ${game.ammoDays}`);
  if (game.threat.south !== 7) throw new Error(`threat after hold is ${game.threat.south}`);
  if (!map.consequence?.visible || map.consequence.key !== 'defense-hold') {
    throw new Error(`defense consequence wrong: ${JSON.stringify(map?.consequence)}`);
  }
  await shot('day0103-6-consequence.png');

  await click(240, 150);
  await sleep(300);
  await shot('day0103-6b-aftermath.png');
  await click(240, 150);
  await sleep(500);
  map = await mapSnapshot();
  if (map?.phase !== 'specialIntro') throw new Error(`day 3 evening missing: ${map?.phase}`);
  await run('window.__map.skipEvening()');
  await sleep(300);
  map = await mapSnapshot();
  game = await gameSnapshot();
  console.log('7 day3 end', JSON.stringify({
    phase: map?.phase,
    endedDay: map?.defense?.endedDay,
    day: game?.day,
    food: game?.foodDays,
    coal: game?.coalDays,
    ammo: game?.ammoDays,
    threat: game?.threat,
  }));
  if (map?.phase !== 'dayEnd' || map.defense.endedDay !== 3) throw new Error('day 3 did not end');
  if (game.day !== 4) throw new Error(`next day is ${game.day}`);
  if (game.foodDays !== 7 || game.coalDays !== 8 || game.ammoDays !== 6) {
    throw new Error(`day 4 stock wrong: ${JSON.stringify(game)}`);
  }
  await shot('day0103-7-day3-end.png');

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
