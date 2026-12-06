// @ts-check

const KEY = 'beiling.settings.v1';

export const DEFAULT_SETTINGS = Object.freeze({
  master: 0.7,
  music: 0.7,
  sfx: 0.8,
  muted: false,
});

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value)));

/**
 * 读取本地设置。损坏/越界时回默认，不让标题页因为存档问题打不开。
 * @returns {{master:number, music:number, sfx:number, muted:boolean}}
 */
export function loadSettings() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      master: clamp01(parsed.master ?? DEFAULT_SETTINGS.master),
      music: clamp01(parsed.music ?? DEFAULT_SETTINGS.music),
      sfx: clamp01(parsed.sfx ?? DEFAULT_SETTINGS.sfx),
      muted: parsed.muted === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** @param {{master:number, music:number, sfx:number, muted:boolean}} settings */
export function saveSettings(settings) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* 隐私模式/存储满时只影响下次启动，不影响本次游玩 */
  }
}
