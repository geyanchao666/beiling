// 第 8 天专项：晨报 → 情报夹 → 保险箱 → 私人信 → 线索板 → 三选一 → 告诉谁 → 期限 → 夜。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&devDay=8&supply=0';
const PORT = 9468;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day08-'));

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

  // ---- 军情图 → 第 8 天 ----
  await waitFor(async () => {
    const m = await mapSnapshot();
    return m?.phase === 'ready' ? m : null;
  }, 'day 8 map ready');
  await waitIdle();
  await click(240, 150);
  let s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.day === 8 && x?.phase === 'news' ? x : null;
  }, 'day 8 news');
  if (s.news.headline !== '南门血战') throw new Error(`day 8 headline wrong: ${s.news.headline}`);
  await waitIdle();
  await sleep(500);
  await shot('day08-0-news.png');

  // ---- 情报夹四页 → 保险箱 ----
  await click(240, 150);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'intel' && x.intel?.visible ? x : null;
  }, 'day 8 intel');
  if (!s.intel.secrecy) throw new Error('day 8 intel secrecy missing');
  await sleep(600);
  await shot('day08-1-intel.png');
  for (let i = 0; i < 4; i += 1) {
    await key('Space', ' ', 32);
    await sleep(450);
  }

  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'safe' && x.safe?.visible ? x : null;
  }, 'safe box');
  await sleep(400);
  await shot('day08-2-safe-closed.png');
  for (let i = 0; i < 3; i += 1) {
    await click(240, 132);
    await sleep(350);
  }
  s = await daySnapshot();
  if (!s.safe.opened) throw new Error(`safe did not open: ${JSON.stringify(s.safe)}`);
  await sleep(800);
  await shot('day08-3-safe-open.png');
  await click(402, 241);
  await sleep(500);

  // ---- 私人信：读完 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 3) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (!s?.sheet?.visible || s.sheet.options.length !== 3) throw new Error(`letter sheet missing: ${s?.phase}`);
  await sleep(400);
  await key('Digit1', '1', 49);
  await sleep(500);
  for (let i = 0; i < 12; i += 1) {
    s = await daySnapshot();
    if (s?.key?.visible && s.key.eventId === 'court8') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }

  // ---- 首都专线：不降 + 索粮，两拍 ----
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.key?.visible && x.key.eventId === 'court8' ? x : null;
  }, 'court8 key event');
  if (s.key.beatId !== 'oath') throw new Error(`court8 beat wrong: ${s.key.beatId}`);
  await sleep(400);
  await shot('day08-3b-court-oath.png');
  await key('Digit1', '1', 49);
  await sleep(500);
  s = await daySnapshot();
  if (s.key.beatId !== 'supply') throw new Error(`court8 did not advance: ${JSON.stringify(s.key)}`);
  await shot('day08-3c-court-supply.png');
  await key('Digit3', '3', 51);
  await sleep(700);

  // ---- 线索板 ----
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.clue?.visible ? x : null;
  }, 'clue board');
  await sleep(500);
  await shot('day08-4-clueboard.png');
  if (s.clue.people?.join(',') !== 'qin,han,su,lu,wei') {
    throw new Error(`clue people wrong: ${JSON.stringify(s.clue.people)}`);
  }
  if (s.clue.knowledge?.lu !== true) throw new Error('clue board should mark Lu as known');
  if (!s.clue.context?.includes('粮煤已拒')) {
    throw new Error(`clue context missing court refusal: ${s.clue.context}`);
  }
  await click(86, 100);
  await sleep(300);
  await shot('day08-5-clue-qin.png');
  await click(402, 241);
  await sleep(500);

  // ---- 正式条件三选一：拿条件逼首都 ----
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.sheet?.visible && x.sheet.options?.length === 3 ? x : null;
  }, 'day 8 main sheet');
  await sleep(400);
  await shot('day08-6-main.png');
  await key('Digit3', '3', 51);
  await sleep(600);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible && x.consequence.key === 'day8-pressure' ? x : null;
  }, 'day 8 pressure consequence');
  if (s.consequence.hasImage !== true) throw new Error('day 8 pressure still missing');
  await shot('day08-7-pressure.png');
  await click(240, 135);
  await sleep(500);

  // ---- 告诉谁：只告诉苏敏 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 5) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.sheet?.visible && x.sheet.options?.length === 5 ? x : null;
  }, 'tell sheet');
  await sleep(400);
  await shot('day08-8-tell.png');
  await key('Digit3', '3', 51);
  await sleep(600);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible ? x : null;
  }, 'tell consequence');
  await click(240, 135);
  await sleep(500);

  // ---- 告诉谁之后：线索板上的新红线 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.clue?.visible) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.clue?.visible ? x : null;
  }, 'clue board after tell');
  if (s.clue.knowledge?.su !== true) throw new Error('post-tell clue board should mark Su known');
  if (!s.clue.context?.includes('粮煤已拒')) throw new Error('post-tell clue context lost');
  await sleep(400);
  await shot('day08-8b-clue-after.png');
  await click(402, 241);
  await sleep(500);

  // ---- 期限 → 夜 → 日结 ----
  for (let i = 0; i < 14; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'night' || s?.phase === 'dayEnd') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  for (let i = 0; i < 14; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'dayEnd') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (s?.phase !== 'dayEnd') throw new Error(`day 8 did not end: ${s?.phase}`);
  if (s.day !== 9) throw new Error(`expected day 9 state, got ${s.day}`);
  await shot('day08-9-end.png');

  const g = await gameSnapshot();
  if (g.choices.day8Main !== 'pressure') throw new Error(`day8 main wrong: ${g.choices.day8Main}`);
  if (g.choices.day8Tell !== 'su') throw new Error(`day8 tell wrong: ${g.choices.day8Tell}`);
  if (g.flags.offerFormal !== true) throw new Error('offerFormal missing');
  if (g.flags.capitalPressured !== true) throw new Error('capitalPressured missing');
  if (g.flags.pressKnows !== true) throw new Error('pressKnows missing');
  if (g.knowledge?.su !== true) throw new Error('knowledge su missing');
  if (g.knowledge?.qin !== false || g.knowledge?.han !== false) {
    throw new Error(`knowledge qin/han should be false: ${JSON.stringify(g.knowledge)}`);
  }
  if (g.flags.qinKnows === true || g.flags.hanKnows === true) {
    throw new Error('qin/han should not know in this branch');
  }
  if (g.choices.keyEvents?.['court8:oath'] !== 'pledge') {
    throw new Error(`court8 oath wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.choices.keyEvents?.['court8:supply'] !== 'refuse') {
    throw new Error(`court8 supply wrong: ${JSON.stringify(g.choices.keyEvents)}`);
  }
  if (g.flags.courtPledge8 !== true || g.flags.courtRefused !== true) {
    throw new Error('court8 flags missing');
  }
  if (g.knowledge?.publicLevel !== 2) throw new Error(`public level wrong: ${g.knowledge?.publicLevel}`);
  if (g.foodDays !== 3 || g.coalDays !== 0 || g.ammoDays !== 2) {
    throw new Error(`day 9 morning stock wrong: ${g.foodDays}/${g.coalDays}/${g.ammoDays}`);
  }
  console.log('day8 state', JSON.stringify({
    choices: g.choices, flags: g.flags, knowledge: g.knowledge,
    stock: [g.foodDays, g.coalDays, g.ammoDays],
  }));

  // ---- 第 8 天日结 → 第 9 天军情图 → 第三幕晨报（幕间桥） ----
  await sleep(700);
  await key('Space', ' ', 32);
  await waitIdle();
  const m9 = await waitFor(async () => {
    const m = await mapSnapshot();
    return m?.phase === 'ready' && m?.day === 9 ? m : null;
  }, 'day 9 map');
  await sleep(300);
  await shot('day08-10-day09-map.png');
  await click(240, 150);
  const s9 = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.day === 9 && x?.phase === 'news' ? x : null;
  }, 'day 9 news');
  await sleep(600);
  await shot('day08-11-day09-news.png');
  console.log('day9 bridge', JSON.stringify({ map: m9.phase, phase: s9.phase, day: s9.day }));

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
