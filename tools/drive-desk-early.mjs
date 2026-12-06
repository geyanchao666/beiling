// 案头早段验收：第 2 天四件、第 3 天沙盘直接进防守。
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const HOST = 'http://127.0.0.1:5173/';
const DAY2 = `${HOST}?devDay=2&desk=1`;
const DAY3 = `${HOST}?devDay=3&desk=1`;
const PORT = 9497;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
function check(name, ok, extra = '') {
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra);
  if (!ok) failed += 1;
}

const profile = await mkdtemp(join(tmpdir(), 'beiling-desk-early-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', DAY2,
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 120; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith(HOST));
      if (target) break;
    } catch {}
    await sleep(150);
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
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const n = id++;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const run = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const waitFor = async (fn, label, n = 120) => {
    for (let i = 0; i < n; i += 1) {
      try {
        const value = await fn();
        if (value) return value;
      } catch {}
      await sleep(150);
    }
    throw new Error(`timeout waiting for ${label}`);
  };
  const desk = () => run('window.__desk ? window.__desk.snapshot() : null');
  const day = () => run('window.__day ? window.__day.snapshot() : null');
  const map = () => run('window.__map ? window.__map.snapshot() : null');
  const shot = async (name) => {
    await mkdir(join(ROOT, 'evidence'), { recursive: true });
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    console.log('shot', name);
  };
  const readProp = async (prop, end = 'seen') => {
    await run(`window.__desk.open('${prop}')`);
    await waitFor(async () => {
      const x = await desk();
      if (prop === 'news') return x?.news.visible && x.news.ready;
      if (prop === 'intel') return x?.intel.visible;
      if (prop === 'map') return x?.supply?.visible;
      return false;
    }, `${prop} open`);
    if (prop === 'map') {
      await run('window.__supply.confirm()');
      await run('window.__supply.finish()');
    } else {
      for (let i = 0; i < 12; i += 1) {
        const x = await desk();
        if (x?.seen?.[prop]) break;
        await sleep(260);
        await run('window.__desk.advance()');
      }
    }
    return waitFor(async () => {
      const x = await desk();
      return x?.seen?.[prop] ? x : null;
    }, end);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });

  // ---- 第 2 天：只解锁四件，必需三件 ----
  let s = await waitFor(async () => {
    const x = await desk();
    return x && x.day === 2 && x.props.length === 4 ? x : null;
  }, 'day 2 desk');
  check('day2 unlocks four props', s.props.map((p) => p.id).join(',') === 'phone,news,map,intel', JSON.stringify(s.props));
  check('day2 required three', s.required.join(',') === 'news,map,intel', JSON.stringify(s.required));
  check('day2 phone silent', s.phoneReady === false, JSON.stringify(s));
  await waitFor(async () => !(await run('window.__transition.busy()')), 'day2 fade in');
  await sleep(500);
  await shot('desk-day2-four-props.png');

  await readProp('news');
  await readProp('intel');
  await readProp('map');
  s = await waitFor(async () => {
    const x = await desk();
    return x?.phoneReady ? x : null;
  }, 'day2 phone ready');
  check('day2 required done', s.requiredDone === true, JSON.stringify(s));

  await run("window.__desk.open('phone')");
  const d2 = await waitFor(async () => {
    const x = await day();
    return x && x.day === 2 && x.phase === 'ringing' ? x : null;
  }, 'day2 ringing');
  check('day2 phone enters ringing', d2.phase === 'ringing', JSON.stringify(d2));
  check('day2 did not reopen news', d2.news.visible === false, JSON.stringify(d2.news));
  const alloc2 = await run("window.__game.snapshot().allocations");
  check('day2 supply signed once', Boolean(alloc2?.[2]), JSON.stringify(alloc2));

  // ---- 第 3 天：六件齐；沙盘在读完必需项后才可推演 ----
  await cdp('Page.navigate', { url: DAY3 });
  s = await waitFor(async () => {
    const x = await desk();
    return x && x.day === 3 && x.props.length === 6 ? x : null;
  }, 'day 3 desk');
  check('day3 unlocks six props', s.props.map((p) => p.id).join(',') === 'phone,news,map,intel,ledger,sand', JSON.stringify(s.props));
  check('day3 sand waits for briefing', s.sandReady === false && s.phoneReady === false, JSON.stringify(s));
  await waitFor(async () => !(await run('window.__transition.busy()')), 'day3 fade in');
  await sleep(500);
  await shot('desk-day3-six-props.png');

  await readProp('news');
  await readProp('intel');
  await readProp('map');
  s = await waitFor(async () => {
    const x = await desk();
    return x?.sandReady ? x : null;
  }, 'day3 sand ready');
  check('day3 phone stays quiet', s.phoneReady === false, JSON.stringify(s));
  await run("window.__desk.open('phone')");
  s = await desk();
  check('day3 phone points to sand', s.hint === '今天先推沙盘。', JSON.stringify(s.hint));

  await run("window.__desk.open('sand')");
  const m = await waitFor(async () => {
    const x = await map();
    return x && x.phase === 'defense' ? x : null;
  }, 'day3 defense');
  check('day3 sand enters defense', m.phase === 'defense', JSON.stringify(m));
  check('day3 defense does not reopen supply', m.supply?.visible === false, JSON.stringify(m.supply));
  await shot('desk-day3-defense.png');

  const errors = await run('window.__errors');
  check('no runtime errors', errors.length === 0, JSON.stringify(errors));
  const missing = await run('window.__bitmapText?.missing?.() ?? []');
  const fallback = await run('window.__bitmapText?.fallbackFonts?.() ?? []');
  check('no missing glyphs', missing.length === 0, JSON.stringify(missing));
  check('no native font fallback', fallback.length === 0, JSON.stringify(fallback));
} finally {
  chrome.kill();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}

if (failed) {
  console.log(`drive-desk-early FAILED: ${failed}`);
  process.exit(1);
}
console.log('drive-desk-early PASS');
