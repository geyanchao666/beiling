// 第二、三幕、主页与结局新图检查：35 个键已注册、PNG 存在、480×270、颜色数 ≤32。
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONSEQUENCE_IMAGES } from '../src/art/CinematicArt.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const KEYS = [
  'white-flag',
  'day6-relief', 'day6-negotiate', 'day6-han', 'day6-both',
  'two-headlines',
  'day7-truth', 'day7-iron', 'day7-fold',
  'safe-conditions',
  'day8-negotiate', 'day8-refuse', 'day8-pressure',
  'day9-public', 'day9-deny', 'day9-sacrifice',
  'day10-medicine', 'day10-ceasefire', 'day10-evacuate',
  'day11-hold', 'day11-autonomy', 'day11-evac', 'day11-truth',
  'day12-tunnel', 'day12-broadcast',
  'day13-lastnight', 'day14-dawn',
  'title-bg',
  'ending-mutiny', 'ending-truth', 'ending-autonomy', 'ending-evac',
  'ending-hold', 'ending-east', 'ending-silence',
];
const errors = [];
const paths = [];
for (const key of KEYS) {
  const src = CONSEQUENCE_IMAGES[key];
  if (!src) {
    errors.push(`missing registry key: ${key}`);
    continue;
  }
  const abs = join(ROOT, src);
  if (!existsSync(abs)) {
    errors.push(`missing file: ${key} -> ${src}`);
    continue;
  }
  const buf = readFileSync(abs);
  const isPng = buf.length > 24 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const w = isPng ? buf.readUInt32BE(16) : 0;
  const h = isPng ? buf.readUInt32BE(20) : 0;
  if (!isPng) errors.push(`not PNG: ${key}`);
  else if (w !== 480 || h !== 270) errors.push(`${key}: ${w}x${h}, expected 480x270`);
  paths.push(abs);
}

// 用 Pillow 数颜色；Python 不可用时只报警，不假装通过。
if (errors.length === 0) {
  const python = process.env.PYTHON || 'C:\\Users\\Administrator\\anaconda3\\python.exe';
  const code = [
    'import sys',
    'from PIL import Image',
    'bad=[]',
    'for p in sys.argv[1:]:',
    '    im=Image.open(p).convert("RGB")',
    '    n=len(im.getcolors(maxcolors=100000) or [])',
    '    if n>32: bad.append(f"{p}: {n} colors")',
    'print("color_check_fail" if bad else "color_check_ok")',
    'for b in bad: print(b)',
  ].join('\n');
  const r = spawnSync(python, ['-I', '-c', code, ...paths], { encoding: 'utf8' });
  if (r.status !== 0) {
    errors.push(`python color check unavailable: ${(r.stderr || r.error || '').toString().slice(0, 200)}`);
  } else if (!r.stdout.includes('color_check_ok')) {
    errors.push(...r.stdout.split(/\r?\n/).filter((line) => line.includes('colors')));
  }
}

if (errors.length) {
  console.error('check-act2-images FAILED');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`check-act2-images PASS: ${KEYS.length} keys, 480x270, <=32 colors`);
