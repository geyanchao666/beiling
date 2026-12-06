// 第二幕总验收：依次跑第 6/7/8 天专项驱动，任一天失败即整体失败。
import { spawnSync } from 'node:child_process';

const DRIVERS = [
  ['第 6 天', 'tools/drive-day06.mjs'],
  ['第 6→7 天关键事件链', 'tools/drive-key-spy.mjs'],
  ['第 7 天', 'tools/drive-day07.mjs'],
  ['第 8 天', 'tools/drive-day08.mjs'],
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
  console.error(`\ndrive-act2 FAIL: ${failed}/${DRIVERS.length}`);
  process.exit(1);
}
console.log('\ndrive-act2 PASS: days 6-8');
