// 关键事件链：第 6 天谈判 → 四拍密室 → 第 7 天苏敏的条件副本。
// 这条线专门验证“选择会改后面的场景”，不是只改一个 flag。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&devDay=6&supply=0';
const PORT = 9472;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-key-spy-'));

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
      target = list.find((t) => t.type === 'page' && t.url.startsWith('http://127.0.0.1:5173/'));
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
  const waitIdle = async (n = 40) => {
    for (let i = 0; i < n; i += 1) {
      if (!(await run('window.__transition.busy()'))) return;
      await sleep(100);
    }
  };
  const waitFor = async (fn, label, n = 80) => {
    let value = null;
    for (let i = 0; i < n; i += 1) {
      value = await fn();
      if (value) return value;
      await sleep(150);
    }
    throw new Error(`timeout waiting for ${label}`);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(1400);
  await run('document.fonts.ready');
  await sleep(400);

  // ---- 第 6 天：map → news → intel → radio → special → 白旗 ----
  await waitFor(async () => {
    const m = await mapSnapshot();
    return m?.phase === 'ready' ? m : null;
  }, 'day 6 map');
  await waitIdle();
  await click(240, 150);
  let s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.day === 6 && x?.phase === 'news' ? x : null;
  }, 'day 6 news');
  await waitIdle();
  await sleep(500);
  await click(240, 150);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'intel' && x.intel?.visible ? x : null;
  }, 'day 6 intel');
  await sleep(650);
  for (let i = 0; i < 5; i += 1) {
    await key('Space', ' ', 32);
    await sleep(450);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'radio' && x.radio?.visible ? x : null;
  }, 'radio');
  await sleep(300);
  await click(378, 202);
  await sleep(250);
  await click(330, 230);
  await sleep(400);
  await click(393, 230);
  await sleep(500);

  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 3) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (!s?.sheet?.visible) throw new Error(`sergeant sheet missing: ${s?.phase}`);
  await key('Digit3', '3', 51);
  await sleep(400);
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.consequence?.visible) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible && x.consequence.key === 'white-flag' ? x : null;
  }, 'white flag');
  await click(240, 135);
  await sleep(500);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.sheet?.visible && x.sheet.options?.length === 4 ? x : null;
  }, 'day 6 main sheet');
  await key('Digit2', '2', 50);
  await sleep(650);

  // ---- 密室四拍 ----
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.key?.visible && x.key.eventId === 'spy6' ? x : null;
  }, 'spy6 key event');
  if (s.key.beatId !== 'brief') throw new Error(`spy6 first beat wrong: ${s.key.beatId}`);
  await sleep(500);
  await shot('key-spy-1-brief.png');
  await key('Digit3', '3', 51); // 先把魏克摆上桌
  await sleep(500);
  s = await daySnapshot();
  if (s.key.beatId !== 'room1') throw new Error(`spy6 room1 missing: ${JSON.stringify(s.key)}`);
  if (!s.key.reaction?.includes('东侧')) throw new Error(`brief reaction missing: ${s.key.reaction}`);
  await shot('key-spy-2-room1.png');
  await key('Digit2', '2', 50); // 问魏克知不知道
  await sleep(500);
  s = await daySnapshot();
  if (s.key.beatId !== 'room2') throw new Error(`spy6 room2 missing: ${JSON.stringify(s.key)}`);
  await shot('key-spy-3-room2.png');
  await key('Digit2', '2', 50); // 要蜡封副本
  await sleep(500);
  s = await daySnapshot();
  if (s.key.beatId !== 'debrief') throw new Error(`spy6 debrief missing: ${JSON.stringify(s.key)}`);
  if (!s.key.reaction?.includes('蜡封')) throw new Error(`paper reaction missing: ${s.key.reaction}`);
  await shot('key-spy-4-debrief.png');
  await key('Digit1', '1', 49); // 先压住

  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible && x.consequence.key === 'day6-negotiate' ? x : null;
  }, 'day6 negotiate consequence');
  await sleep(300);
  await shot('key-spy-5-consequence.png');
  await click(240, 135);
  await sleep(500);

  // ---- 信使：关押；之后进夜、日结、第 7 天 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 3) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (!s?.sheet?.visible) throw new Error(`messenger sheet missing: ${s?.phase}`);
  await key('Digit2', '2', 50);
  await sleep(500);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible ? x : null;
  }, 'messenger consequence');
  await click(240, 135);
  await sleep(500);
  for (let i = 0; i < 14; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'dayEnd') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (s?.phase !== 'dayEnd') throw new Error(`day 6 did not end: ${s?.phase}`);
  await sleep(700);
  for (let i = 0; i < 8; i += 1) {
    const m = await mapSnapshot();
    const d = await run('window.__day');
    if (m?.phase === 'ready' && m.day === 7 && d === null) break;
    await key('Space', ' ', 32);
    await sleep(500);
  }
  await waitFor(async () => {
    const m = await mapSnapshot();
    const d = await run('window.__day');
    return m?.phase === 'ready' && m.day === 7 && d === null ? m : null;
  }, 'day 7 map');
  await waitIdle();
  await click(240, 150);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.day === 7 && x?.phase === 'news' ? x : null;
  }, 'day 7 news');
  await sleep(500);
  await click(240, 150);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'intel' && x.intel?.visible ? x : null;
  }, 'day 7 intel');
  await sleep(650);
  for (let i = 0; i < 5; i += 1) {
    await key('Space', ' ', 32);
    await sleep(450);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.key?.visible && x.key.eventId === 'spy7' ? x : null;
  }, 'day 7 spy echo');
  if (s.key.beatId !== 'copy') throw new Error(`spy7 beat wrong: ${s.key.beatId}`);
  await sleep(450);
  await shot('key-spy-6-day7-echo.png');
  await key('Digit1', '1', 49); // 留着，先不印
  await sleep(700);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'specialIntro' || x?.phase === 'special' ? x : null;
  }, 'day 7 special after echo');

  const g = await gameSnapshot();
  if (g.choices.keyEvents?.['spy6:brief'] !== 'probe-wei') {
    throw new Error(`spy6 brief wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.choices.keyEvents?.['spy6:room1'] !== 'ask-wei') {
    throw new Error(`spy6 room1 wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.choices.keyEvents?.['spy6:room2'] !== 'wax-seal') {
    throw new Error(`spy6 room2 wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.choices.keyEvents?.['spy6:debrief'] !== 'keep-secret') {
    throw new Error(`spy6 debrief wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.choices.keyEvents?.['spy7:copy'] !== 'keep-copy') {
    throw new Error(`spy7 copy wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  for (const flag of ['spyWeiSuspicious', 'spyPaper', 'spyTermsKnown', 'spyKept', 'suHasCopy']) {
    if (g.flags[flag] !== true) throw new Error(`missing flag ${flag}`);
  }
  if (g.knowledge?.qin !== true) throw new Error('ask-qin should make Qin know');
  if (g.knowledge?.han !== false) throw new Error('Han should not know in this branch');
  console.log('key spy state', JSON.stringify({
    choices: g.choices.keyEvents,
    flags: {
      spyWeiSuspicious: g.flags.spyWeiSuspicious,
      spyPaper: g.flags.spyPaper,
      spyTermsKnown: g.flags.spyTermsKnown,
      spyKept: g.flags.spyKept,
      suHasCopy: g.flags.suHasCopy,
    },
    knowledge: g.knowledge,
  }));

  const errors = await run('window.__errors');
  const missing = await run('window.__bitmapText.missing()');
  console.log('errors', JSON.stringify(errors));
  console.log('missing glyphs', JSON.stringify(missing));
  if (errors.length) throw new Error(`runtime errors: ${JSON.stringify(errors)}`);
  if (missing.length) throw new Error(`missing glyphs: ${missing.join(' ')}`);
  console.log('PASS: key spy chain (day 6 meeting -> day 7 Su copy)');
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
