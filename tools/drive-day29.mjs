// 用真实鼠标/键盘走完 D-30 开局 + D-29 一天，验证玩家实际能玩。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1';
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

  console.log('0 start', (await openingSnapshot()).phase);
  await click(240, 135);
  await sleep(2400);
  let s = await openingSnapshot();
  console.log('1 after start', s.phase, 'audio', s.audio);
  if (s.phase !== 'ringing') throw new Error('start click did not reach ringing');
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
  await click(88, 216);
  await sleep(800);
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
  await sleep(700);
  const mapStarted = await run('!!window.__map');
  const map = await mapSnapshot();
  console.log('6 map', mapStarted, map?.phase, map?.day, JSON.stringify(map?.threat));
  if (!mapStarted || !map) throw new Error('map scene did not start');
  if (map.day !== 29) throw new Error(`map day is ${map.day}`);
  if (map.threat.south !== 6) throw new Error(`map south threat is ${map.threat.south}`);
  if (await run('!!window.__day')) throw new Error('day started before map continue');
  await shot('day29-0-map.png');

  await sleep(500);
  await click(240, 150);
  await sleep(700);
  const started = await run('!!window.__day');
  s = await daySnapshot();
  console.log('7 D-29', started, s?.phase);
  if (!started) throw new Error('day scene did not start');
  if (s.phase !== 'ringing') throw new Error(`expected ringing, got ${s.phase}`);
  await shot('day29-1-ringing.png');

  await click(128, 210);
  await sleep(600);
  s = await daySnapshot();
  console.log('8 call', s.phase);
  if (s.phase !== 'call') throw new Error('day phone did not answer');
  await shot('day29-2-call.png');

  for (let i = 0; i < 16; i += 1) {
    s = await daySnapshot();
    if (s.sheet.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  s = await daySnapshot();
  console.log('9 ration', s.phase, JSON.stringify(s.sheet));
  if (s.phase !== 'ration' || !s.sheet.visible) throw new Error('ration sheet did not open');
  await shot('day29-3-ration.png');

  await key('Digit1', '1', 49);
  await sleep(500);
  s = await daySnapshot();
  console.log('10 ration picked', s.phase, s.choices.ration);
  if (s.choices.ration !== 'truth') throw new Error('ration choice not applied');

  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.sheet.visible) break;
    await click(240, 150);
    await sleep(170);
  }
  s = await daySnapshot();
  console.log('11 coal', s.phase, JSON.stringify(s.sheet));
  if (s.phase !== 'coal' || !s.sheet.visible) throw new Error('coal sheet did not open');
  await shot('day29-4-coal.png');

  await key('Digit3', '3', 51);
  await sleep(500);
  s = await daySnapshot();
  console.log('12 coal picked', s.phase, s.choices.coal);
  if (s.choices.coal !== 'workers') throw new Error('coal choice not applied');

  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'dayEnd') break;
    await click(240, 150);
    await sleep(170);
  }
  await sleep(400);
  s = await daySnapshot();
  console.log('13 day end', JSON.stringify({
    phase: s.phase,
    day: s.day,
    stats: s.stats,
    foodDays: s.foodDays,
    coalDays: s.coalDays,
    choices: s.choices,
  }));
  if (s.phase !== 'dayEnd') throw new Error('did not reach day end');
  if (s.day !== 29) throw new Error('day is not 29');
  if (s.foodDays !== 21) throw new Error(`expected food 21, got ${s.foodDays}`);
  if (s.coalDays !== 21) throw new Error(`expected coal 21, got ${s.coalDays}`);
  await shot('day29-5-end.png');

  const errors = await run('window.__errors');
  console.log('errors', JSON.stringify(errors));
  if (errors.length) throw new Error(`runtime errors: ${JSON.stringify(errors)}`);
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
