// 用真实鼠标/空格走完六段入场动画，验证叠化能接到办公室电话。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?intro=procedural&noMenu=1';
const PORT = 9461;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-intro-'));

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
  const intro = () => run('window.__intro ? window.__intro.snapshot() : null');
  const opening = () => run('window.__opening ? window.__opening.snapshot() : null');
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
  await sleep(1500);
  await run('document.fonts.ready');
  await sleep(400);

  let s = await intro();
  console.log('0 start', s?.phase);
  if (!s) throw new Error('intro scene missing');
  if (s.phase !== 'start') throw new Error(`expected intro start, got ${s.phase}`);
  await shot('intro-0-title.png');

  await click(240, 135);
  await sleep(2700);
  s = await intro();
  console.log('1 paper', s.phase, s.shot, s.shotT);
  if (s.phase !== 'shot' || s.shot !== 'paper') throw new Error('did not enter paper shot');
  await shot('intro-1-paper.png');

  // 点击把当前镜头推到片尾，叠化进下一段
  await click(240, 135);
  await sleep(1100);
  s = await intro();
  console.log('2 street enter', s.phase, s.shot, s.shotT, 'cross', s.cross);
  if (s.phase !== 'shot' || s.shot !== 'street') throw new Error('did not enter street shot');
  await sleep(4300);
  s = await intro();
  console.log('2 street', s.phase, s.shot, s.shotT);
  await shot('intro-2-street.png');

  await click(240, 135);
  await sleep(1100);
  s = await intro();
  console.log('3 rail enter', s.phase, s.shot, s.shotT, 'cross', s.cross);
  if (s.phase !== 'shot' || s.shot !== 'rail') throw new Error('did not enter rail shot');
  await sleep(4400);
  s = await intro();
  console.log('3 rail', s.phase, s.shot, s.shotT);
  await shot('intro-3-rail.png');

  await click(240, 135);
  await sleep(1100);
  s = await intro();
  console.log('4 map enter', s.phase, s.shot, s.shotT, 'cross', s.cross);
  if (s.phase !== 'shot' || s.shot !== 'map') throw new Error('did not enter map shot');
  await sleep(3100);
  s = await intro();
  console.log('4 map', s.phase, s.shot, s.shotT);
  await shot('intro-4-map.png');

  await click(240, 135);
  await sleep(1100);
  s = await intro();
  console.log('5 brief enter', s.phase, s.shot, s.shotT, 'cross', s.cross);
  if (s.phase !== 'shot' || s.shot !== 'brief') throw new Error('did not enter brief shot');
  await sleep(2800);
  s = await intro();
  console.log('5 brief', s.phase, s.shot, s.shotT);
  await shot('intro-5-brief.png');

  await click(240, 135);
  await sleep(1100);
  s = await intro();
  console.log('6 identity enter', s.phase, s.shot, s.shotT, 'cross', s.cross);
  if (s.phase !== 'shot' || s.shot !== 'identity') throw new Error('did not enter identity shot');
  await sleep(2700);
  s = await intro();
  console.log('6 identity', s.phase, s.shot, s.shotT);
  await shot('intro-6-identity.png');

  await key('Space', ' ', 32);
  await sleep(1600);
  let o = await opening();
  console.log('7 office desk', o?.phase, JSON.stringify(o?.desk));
  if (!o || o.phase !== 'desk') throw new Error(`expected office desk, got ${o?.phase}`);

  // 案头：点帽子 → 拿起 → 省略号 → 主线剧情选项（先不看）→ 点文件袋，电话才响。
  await click(206, 210);
  await sleep(280);
  await shot('intro-7-cap-lift.png');
  for (let i = 0; i < 40; i += 1) {
    o = await opening();
    if (o?.phase === 'capLine') break;
    await sleep(100);
  }
  console.log('7 cap line', o?.phase, o?.capLift);
  if (o.phase !== 'capLine') throw new Error(`expected cap line, got ${o.phase}`);
  await shot('intro-7-cap-line.png');
  await sleep(600);
  await click(240, 200);
  for (let i = 0; i < 20; i += 1) {
    o = await opening();
    if (o?.phase === 'capAsk') break;
    await sleep(100);
  }
  console.log('7 cap ask', o?.phase, o?.sheet?.prompt);
  if (o.phase !== 'capAsk') throw new Error(`expected cap choice, got ${o.phase}`);
  await shot('intro-7-cap-ask.png');
  // 走“观看主线剧情”：确认进入战争/主角/期望的静帧序列，再跳过回案头。
  await click(240, 176);
  for (let i = 0; i < 20; i += 1) {
    o = await opening();
    if (o?.phase === 'capFilm') break;
    await sleep(100);
  }
  console.log('7 cap film', o?.phase, o?.film);
  if (o.phase !== 'capFilm') throw new Error(`expected cap film, got ${o.phase}`);
  if (o.film?.total !== 5 || o.film?.shot !== 0) {
    throw new Error(`unexpected film state: ${JSON.stringify(o.film)}`);
  }
  await sleep(900);
  await shot('intro-7-cap-watch.png');
  await key('Escape', 'Escape', 27);
  for (let i = 0; i < 20; i += 1) {
    o = await opening();
    if (o?.phase === 'desk' && o?.capFlowDone) break;
    await sleep(100);
  }
  if (o.phase !== 'desk' || !o.capFlowDone) throw new Error(`cap flow did not return to desk: ${o.phase}`);
  await click(300, 210);
  for (let i = 0; i < 20; i += 1) {
    o = await opening();
    if (o.phase === 'intel' || o.phase === 'ringing') break;
    await sleep(150);
  }
  if (o.phase === 'intel') {
    await run('window.__opening.skipMorning()');
    for (let i = 0; i < 20; i += 1) {
      o = await opening();
      if (o.phase === 'ringing') break;
      await sleep(150);
    }
  }
  o = await opening();
  console.log('8 office ringing', o?.phase, JSON.stringify(o?.desk), 'timer', o?.deskRingTimer, 'errors', JSON.stringify(await run('window.__errors')));
  if (o.phase !== 'ringing') throw new Error(`expected office ringing, got ${o?.phase}`);
  await shot('intro-7-office.png');

  const errors = await run('window.__errors');
  console.log('errors', JSON.stringify(errors));
  if (errors.length) throw new Error(`runtime errors: ${JSON.stringify(errors)}`);
  const missingGlyphs = await run('window.__bitmapText ? window.__bitmapText.missing() : []');
  console.log('missing glyphs', JSON.stringify(missingGlyphs));
  if (missingGlyphs.length) throw new Error(`missing glyphs: ${JSON.stringify(missingGlyphs)}`);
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
