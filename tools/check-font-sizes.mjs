// 位图字体只支持 8/12/16/24/32/36/48/60/72px。
// 其他字号会退回原生 fillText，放大后必然发糊；这里在源码层拦住。
import { readFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ALLOWED = new Set([8, 12, 16, 24, 32, 36, 48, 60, 72]);
const files = [];

/** @param {string} dir */
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.js')) files.push(path);
  }
}
walk(join(ROOT, 'src'));

const bad = [];
for (const path of files) {
  const text = readFileSync(path, 'utf8');
  const re = /(\d+)px\s+"Fusion Pixel/g;
  let m;
  while ((m = re.exec(text))) {
    const size = Number(m[1]);
    if (!ALLOWED.has(size)) {
      const line = text.slice(0, m.index).split('\n').length;
      bad.push(`${path.slice(ROOT.length)}:${line} ${size}px`);
    }
  }
}

if (bad.length) {
  console.log('check-font-sizes FAIL');
  for (const item of bad) console.log('  unsupported:', item);
  process.exit(1);
}
console.log(`check-font-sizes PASS: ${files.length} files, allowed sizes ${[...ALLOWED].join('/')}`);
