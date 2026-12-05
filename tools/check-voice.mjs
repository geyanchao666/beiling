// 检查序幕语音文件是否齐全、时长是否和台词的排期打架。
// 用法：node tools/check-voice.mjs
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTRO_LINES } from '../src/data/introDialogue.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VOICE = join(ROOT, 'assets', 'voice');
const durations = JSON.parse(await readFile(join(VOICE, 'durations.json'), 'utf8'));

let failed = 0;
const ids = new Set();
for (const line of INTRO_LINES) {
  if (ids.has(line.id)) {
    console.log(`FAIL duplicate id ${line.id}`);
    failed += 1;
  }
  ids.add(line.id);

  const file = join(VOICE, `${line.id}.mp3`);
  try {
    const info = await stat(file);
    const dur = durations[line.id];
    if (!dur || dur < 0.5) throw new Error(`bad duration ${dur}`);
    if (info.size < 4000) throw new Error(`file too small ${info.size}`);
    console.log(`PASS ${line.id.padEnd(16)} ${dur.toFixed(2)}s ${Math.round(info.size / 1024)}KB`);
  } catch (err) {
    console.log(`FAIL ${line.id}: ${err.message}`);
    failed += 1;
  }
}

// 同一镜头里，前一句的语音必须在下句字幕出现前说完，否则会叠音。
for (const shot of [...new Set(INTRO_LINES.map((l) => l.shot))]) {
  const lines = INTRO_LINES.filter((l) => l.shot === shot);
  for (let i = 0; i + 1 < lines.length; i += 1) {
    const gap = lines[i + 1].at - lines[i].at - (durations[lines[i].id] ?? 0);
    const ok = gap >= 0.15;
    if (!ok) failed += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'} overlap ${lines[i].id} -> ${lines[i + 1].id}: ${gap.toFixed(2)}s`);
  }
}

if (failed) {
  console.log(`${failed} failure(s)`);
  process.exitCode = 1;
} else {
  console.log('all voice files and line gaps OK');
}
