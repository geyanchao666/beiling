// 字体/缩放探针：检查位图字库是否接管、画布与 DPR、并截一张图。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9461;
const BASE = 'http://127.0.0.1:5173/?skipIntro=1';
const W = Number(process.env.PROBE_W ?? 1920);
const H = Number(process.env.PROBE_H ?? 1080);
const DPR = Number(process.env.PROBE_DPR ?? 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-font-probe-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`, BASE,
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

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: W, height: H, deviceScaleFactor: DPR, mobile: false,
  });
  await sleep(3000);
  const info = await run(`(() => {
    const c = document.getElementById('stage');
    return {
      ready: window.__bitmapText?.ready,
      missing: window.__bitmapText?.missing?.() ?? null,
      errors: window.__errors,
      dpr: devicePixelRatio,
      inner: [window.innerWidth, window.innerHeight],
      canvas: [c.width, c.height],
      css: [c.clientWidth, c.clientHeight],
      rect: [c.getBoundingClientRect().width, c.getBoundingClientRect().height],
    };
  })()`);
  console.log(JSON.stringify(info, null, 2));
  const name = `font-probe-${W}x${H}@${DPR}.png`;
  const shot = await cdp('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(ROOT, 'evidence', name), Buffer.from(shot.data, 'base64'));
  console.log(`shot evidence/${name}`);
  ws.close();
} finally {
  if (chrome.exitCode === null) spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  await sleep(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {});
}
