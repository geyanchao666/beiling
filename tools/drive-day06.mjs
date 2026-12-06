// 第 6 天专项：晨报 → 情报夹 → 电台东缘 → 白旗信使 → 四选一 → 信使处置 → 夜。
// 用 ?devDay=6 的测试夹具直接开局；第 6 天本身全部真实点击。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&devDay=6&supply=0';
const PORT = 9466;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day06-'));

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
  const waitFor = async (fn, label, n = 60) => {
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

  // ---- 军情图 → 第 6 天办公室 ----
  await waitFor(async () => {
    const m = await mapSnapshot();
    return m?.phase === 'ready' ? m : null;
  }, 'day 6 map ready');
  await waitIdle();
  await click(240, 150);
  await waitFor(async () => {
    const s = await daySnapshot();
    return s?.day === 6 && s?.phase === 'news' ? s : null;
  }, 'day 6 news');
  let s = await daySnapshot();
  if (s.news.world?.[0]?.text !== '隧道有微弱呼号' || s.news.world?.[1]?.text !== '白旗后停炮一夜') {
    throw new Error(`day 6 world news wrong: ${JSON.stringify(s.news.world)}`);
  }
  await waitIdle();
  await sleep(500);
  await shot('day06-0-news.png');

  // ---- 情报夹四页 ----
  await click(240, 150);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'intel' && x.intel?.visible ? x : null;
  }, 'day 6 intel');
  if (!xHasSecrecy(s)) throw new Error('intel secrecy line missing');
  if (s.intel.pageCount !== 4) throw new Error(`day 6 intel pages wrong: ${s.intel.pageCount}`);
  await sleep(600);
  await shot('day06-1-intel.png');
  for (let i = 0; i < 3; i += 1) {
    await key('Space', ' ', 32);
    await sleep(450);
  }
  s = await daySnapshot();
  if (s.intel.kind !== 'photo' || s.intel.photoKey !== 'white-flag' || s.intel.photoLoaded !== true) {
    throw new Error(`day 6 white-flag photo missing: ${JSON.stringify(s.intel)}`);
  }
  await shot('day06-1b-intel-photo.png');
  await key('Space', ' ', 32);
  await sleep(450);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'radio' && x.radio?.visible ? x : null;
  }, 'radio');
  await sleep(500);
  await shot('day06-2-radio.png');

  // ---- 电台：调到最东边，收听，合上 ----
  await click(378, 202);
  await sleep(250);
  await click(330, 230);
  await sleep(400);
  s = await daySnapshot();
  if (!s.radio.eastHeard) throw new Error(`east call sign missing: ${JSON.stringify(s.radio)}`);
  let g = await gameSnapshot();
  if (g.eastSeed < 2) throw new Error(`eastSeed not advanced: ${g.eastSeed}`);
  await shot('day06-3-radio-east.png');
  await click(393, 230);
  await sleep(500);

  // ---- 信使：特殊事件 → 白旗静帧 → 四选一 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 3) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (!s?.sheet?.visible || s.sheet.options.length !== 3) {
    throw new Error(`sergeant sheet missing: ${s?.phase}`);
  }
  await key('Digit3', '3', 51);
  await sleep(500);
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.consequence?.visible) break;
    await key('Space', ' ', 32);
    await sleep(400);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible && x.consequence.key === 'white-flag' ? x : null;
  }, 'white flag shot');
  if (s.consequence.hasImage !== true) throw new Error('white flag still missing');
  await sleep(500);
  await shot('day06-4-white-flag.png');
  await click(240, 135);
  await sleep(500);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.sheet?.visible && x.sheet.options?.length === 4 ? x : null;
  }, 'day 6 main sheet');
  await sleep(450);
  await shot('day06-5-main.png');
  await key('Digit1', '1', 49);
  await sleep(600);

  // ---- 援军线关键事件：南门煤单，两拍 ----
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.key?.visible && x.key.eventId === 'gate6' ? x : null;
  }, 'gate6 key event');
  if (s.key.beatId !== 'coal') throw new Error(`gate6 beat wrong: ${s.key.beatId}`);
  await sleep(400);
  await shot('day06-5b-gate-coal.png');
  await key('Digit1', '1', 49);
  await sleep(500);
  s = await daySnapshot();
  if (s.key.beatId !== 'word') throw new Error(`gate6 did not advance: ${JSON.stringify(s.key)}`);
  await shot('day06-5c-gate-word.png');
  await key('Digit1', '1', 49);
  await sleep(700);

  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible && x.consequence.key === 'day6-relief' ? x : null;
  }, 'day 6 relief consequence');
  if (s.consequence.hasImage !== true) throw new Error('day6 relief still missing');
  await shot('day06-6-relief.png');
  await click(240, 135);
  await sleep(500);

  // ---- 信使处置 ----
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 3) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.sheet?.visible && x.sheet.options?.length === 3 ? x : null;
  }, 'messenger sheet');
  await sleep(400);
  await shot('day06-7-messenger.png');
  await key('Digit2', '2', 50);
  await sleep(600);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible ? x : null;
  }, 'messenger consequence');
  await click(240, 135);
  await sleep(500);

  // ---- 夜间收束 → 日结 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'night' || s?.phase === 'dayEnd') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  if (s.phase !== 'night' && s.phase !== 'dayEnd') throw new Error(`expected night, got ${s?.phase}`);
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s.phase === 'dayEnd') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (s?.phase !== 'dayEnd') throw new Error(`day 6 did not end: ${s?.phase}`);
  if (s.day !== 7) throw new Error(`expected day 7 state after tick, got ${s.day}`);
  await shot('day06-8-end.png');

  g = await gameSnapshot();
  if (g.choices.day6 !== 'relief') throw new Error(`day6 choice wrong: ${g.choices.day6}`);
  if (g.choices.messenger6 !== 'detain') throw new Error(`messenger choice wrong: ${g.choices.messenger6}`);
  if (g.flags.reliefCommitted !== true) throw new Error('reliefCommitted missing');
  if (g.flags.tunnelRepairing !== true || g.flags.whiteFlagSeen !== true) throw new Error('day 6 auto flags missing');
  if (g.flags.qinKnows !== true) throw new Error('ask-qin should set qinKnows');
  if (g.knowledge?.qin !== true) throw new Error('knowledge qin missing');
  if (g.choices.keyEvents?.['gate6:coal'] !== 'south') {
    throw new Error(`gate6 coal choice wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.flags.southCoal !== true) throw new Error('southCoal missing');
  if (g.flags.gateBackchannel !== true) throw new Error('gateBackchannel missing');
  if (g.foodDays !== 5 || g.coalDays !== 0 || g.ammoDays !== 4) {
    throw new Error(`day 7 morning stock wrong: ${g.foodDays}/${g.coalDays}/${g.ammoDays}`);
  }
  console.log('day6 state', JSON.stringify({
    choices: g.choices, flags: g.flags, knowledge: g.knowledge,
    stock: [g.foodDays, g.coalDays, g.ammoDays],
  }));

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

/** @param {any} s */
function xHasSecrecy(s) {
  return Boolean(s?.intel?.secrecy) || Boolean(s?.intel?.pages?.includes?.('secrecy'));
}
