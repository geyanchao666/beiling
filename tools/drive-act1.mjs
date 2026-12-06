// 第一幕总验收：一个入口依次跑五天专项驱动，任一天失败即整体失败。
// 每天的驱动都真实点击情报夹四页、特殊事件、夜间收束与回响；第 5 天含存档点回读。
import { spawnSync } from 'node:child_process';

const DRIVERS = [
  ['第 1 天', 'tools/drive-opening.mjs'],
  ['第 2 天', 'tools/drive-day29.mjs'],
  ['第 3 天', 'tools/drive-day03.mjs'],
  ['第 4 天', 'tools/drive-day04.mjs'],
  ['第 5 天 + 存档点', 'tools/drive-day05.mjs'],
];

let failed = 0;
for (const [label, file] of DRIVERS) {
  console.log(`\n=== ${label} · ${file} ===`);
  const result = spawnSync(process.execPath, [file], { stdio: 'inherit' });
  if (result.status !== 0) {
    failed += 1;
    console.error(`FAIL ${label} · exit ${result.status}`);
  } else {
    console.log(`PASS ${label}`);
  }
}

if (failed > 0) {
  console.error(`\ndrive-act1 FAIL: ${failed}/${DRIVERS.length}`);
  process.exit(1);
}
console.log('\ndrive-act1 PASS: days 1-5 + act1 checkpoint');
