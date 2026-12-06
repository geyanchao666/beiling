// 桌面城图验收：地区说明 → 分配 → 签发回执 → 回到日循环。
// 只测第 6 天的一个代表日；数值层另有 test-supplies.mjs。
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&devDay=6&supply=1';
const PORT = 9495;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
function check(name, ok, extra = '') {
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra);
  if (!ok) failed += 1;
}

const profile = await mkdtemp(join(tmpdir(), 'beiling-supply-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', BASE,
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 120; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith('http://127.0.0.1:5173/'));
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
  const click = async (lx, ly) => {
    const p = await run(`window.__clientPoint(${lx}, ${ly})`);
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(30);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  };
  const waitFor = async (fn, label, n = 120) => {
    for (let i = 0; i < n; i += 1) {
      const value = await fn();
      if (value) return value;
      await sleep(150);
    }
    throw new Error(`timeout waiting for ${label}`);
  };
  const mapSnapshot = () => run('window.__map ? window.__map.snapshot() : null');
  const supplySnapshot = () => run('window.__supply ? window.__supply.snapshot() : null');
  const gameSnapshot = () => run('window.__game.snapshot()');
  const shot = async (name) => {
    await mkdir(join(ROOT, 'evidence'), { recursive: true });
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    console.log('shot', name);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(1200);
  await run('document.fonts.ready');
  await sleep(400);

  await waitFor(async () => {
    const s = await mapSnapshot();
    return s?.phase === 'ready' ? s : null;
  }, 'map ready');
  await click(240, 135);
  const opened = await waitFor(async () => {
    const s = await supplySnapshot();
    return s?.visible ? s : null;
  }, 'supply map');
  check('supply opens from morning map', opened.view === 'map', JSON.stringify(opened));
  check('day 6 issue food/coal/ammo', opened.issue.food === 6 && opened.issue.coal === 4 && opened.issue.ammo === 4, JSON.stringify(opened.issue));
  check('map defaults to a full draft', Object.values(opened.remaining).every((n) => n === 0), JSON.stringify(opened.remaining));
  await sleep(300);
  await shot('supply-map.png');

  // 点医院，进入地区推镜。
  await click(100, 120);
  let s = await waitFor(async () => {
    const x = await supplySnapshot();
    return x?.view === 'region' ? x : null;
  }, 'hospital region');
  check('click hospital opens region view', s.region?.id === 'hospital', JSON.stringify(s.region));
  check('region has three situation lines', s.region?.lines.length === 3, JSON.stringify(s.region));
  check('region line mentions today issue', /今天能发/.test(s.region?.lines[0] ?? ''), JSON.stringify(s.region));
  await shot('supply-region-hospital.png');

  // 三句之后回地图。
  await click(240, 200);
  await sleep(120);
  await click(240, 200);
  await sleep(120);
  await click(240, 200);
  s = await waitFor(async () => {
    const x = await supplySnapshot();
    return x?.view === 'map' ? x : null;
  }, 'back to map');
  check('region lines advance back to map', s.view === 'map');

  // 打开分配板。
  await click(394, 236);
  s = await waitFor(async () => {
    const x = await supplySnapshot();
    return x?.view === 'allocate' ? x : null;
  }, 'allocate view');
  check('allocate view shows issue', s.issue.coal === 4, JSON.stringify(s.issue));
  await shot('supply-allocate.png');

  // 把前线弹药清零，预览守军应下降。
  await run("window.__supply.set('front', 'ammo', 0)");
  s = await supplySnapshot();
  check('stepper changes draft', s.draft.front.ammo === 0, JSON.stringify(s.draft.front));
  check('unallocated is reported', s.remaining.ammo === 3, JSON.stringify(s.remaining));
  check('preview penalizes front', (s.preview?.factions.garrison ?? 0) < 0, JSON.stringify(s.preview));

  // 签发。
  await click(397, 243);
  s = await waitFor(async () => {
    const x = await supplySnapshot();
    return x?.view === 'feedback' ? x : null;
  }, 'feedback');
  check('feedback is signed', s.signed === true, JSON.stringify(s));
  check('feedback has per-region lines', (s.result?.feedback?.length ?? 0) === 5, JSON.stringify(s.result));
  check('feedback shows front shortage', s.result?.regions.find((r) => r.id === 'front')?.short > 0, JSON.stringify(s.result));
  await sleep(300);
  await shot('supply-feedback.png');

  const game = await gameSnapshot();
  check('allocation recorded on day 6', Boolean(game.allocations?.[6]), JSON.stringify(game.allocations?.[6]));
  check('ration stance derived', game.choices.ration === 'truth', JSON.stringify(game.choices));
  check('allocation changes factions', game.factions.garrison < 60, JSON.stringify(game.factions));
  check('allocation total recorded', game.allocationTotals?.days === 1, JSON.stringify(game.allocationTotals));

  // 回执之后回到军情图，再进日循环。
  await click(385, 227);
  await waitFor(async () => {
    const x = await mapSnapshot();
    return x && x.supply && !x.supply.visible ? x : null;
  }, 'supply closed');
  const map = await mapSnapshot();
  check('map marks supply done', map.supplyDone === true, JSON.stringify(map));
  await click(240, 135);
  const day = await waitFor(async () => {
    const x = await run('window.__day ? window.__day.snapshot() : null');
    return x && x.phase ? x : null;
  }, 'day scene');
  check('day scene starts after supply', day.day === 6, JSON.stringify({ day: day.day, phase: day.phase }));

  check('no runtime errors', (await run('window.__errors.length')) === 0, JSON.stringify(await run('window.__errors')));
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
  console.log(`drive-supply FAILED: ${failed}`);
  process.exit(1);
}
console.log('drive-supply PASS');
