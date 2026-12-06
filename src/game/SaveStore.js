// @ts-check

/**
 * 第一幕存档点：第 5 天日终把 GameState.snapshot() 写进 localStorage。
 * 只存数据，不存场景实例；读取方从第 6 天 05:40 的日循环重放。
 */

export const ACT1_CHECKPOINT_KEY = 'beiling.act1.checkpoint.v1';

/**
 * @typedef {{
 *   version: number,
 *   scene: 'dayStart',
 *   savedAt: number,
 *   snapshot: ReturnType<import('./GameState.js').GameState['snapshot']>,
 * }} Act1Checkpoint
 */

/** @param {Act1Checkpoint['snapshot']} snapshot */
export function saveAct1Checkpoint(snapshot) {
  try {
    /** @type {Act1Checkpoint} */
    const save = { version: 1, scene: 'dayStart', savedAt: Date.now(), snapshot };
    localStorage.setItem(ACT1_CHECKPOINT_KEY, JSON.stringify(save));
    return true;
  } catch {
    // 隐私模式/文件协议下 localStorage 可能不可用，游戏照常继续。
    return false;
  }
}

/** @returns {Act1Checkpoint | null} */
export function loadAct1Checkpoint() {
  try {
    const raw = localStorage.getItem(ACT1_CHECKPOINT_KEY);
    if (!raw) return null;
    const save = JSON.parse(raw);
    if (save?.version !== 1 || save.scene !== 'dayStart' || !save.snapshot) return null;
    return save;
  } catch {
    return null;
  }
}

export function clearAct1Checkpoint() {
  try {
    localStorage.removeItem(ACT1_CHECKPOINT_KEY);
  } catch {
    // 没有可清的存储，忽略。
  }
}
