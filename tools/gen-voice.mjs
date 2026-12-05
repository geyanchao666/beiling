// 从 src/data/introDialogue.js 取台词，调用 Edge TTS 生成两名士兵的语音。
// 用法：node tools/gen-voice.mjs
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTRO_LINES, SPEAKER_VOICE } from '../src/data/introDialogue.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'assets', 'voice');

const jobs = INTRO_LINES.map((line) => ({
  id: line.id,
  text: line.text,
  mood: line.mood,
  ...SPEAKER_VOICE[line.who],
}));

await mkdir(OUT, { recursive: true });
const jobsPath = join(OUT, 'jobs.json');
await writeFile(jobsPath, JSON.stringify(jobs, null, 2), 'utf8');

const result = spawnSync('python', [join(ROOT, 'tools', 'gen-voice.py'), jobsPath], {
  stdio: 'inherit',
  cwd: ROOT,
});
if (result.status !== 0) {
  console.error('voice generation failed');
  process.exit(result.status || 1);
}

const durations = JSON.parse(await readFile(join(OUT, 'durations.json'), 'utf8'));
console.log('\n台词时长对照（用来排 at 和镜头 dur）：');
for (const line of INTRO_LINES) {
  console.log(`${line.id.padEnd(16)} at ${String(line.at).padStart(5)}  ${String(durations[line.id] ?? '?').padStart(5)}s  ${line.text}`);
}
