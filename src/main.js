// @ts-check

import { CONFIG } from './core/Config.js';
import { GameLoop } from './core/GameLoop.js';
import { CanvasSurface } from './platform/CanvasSurface.js';
import { Keyboard } from './platform/Keyboard.js';
import { Pointer } from './platform/Pointer.js';
import { PixelScreen } from './render/PixelScreen.js';
import { Renderer2D } from './render/Renderer2D.js';
import { SceneStack } from './scene/SceneStack.js';
import { IntroScene } from './scene/IntroScene.js';
import { CinematicIntroScene } from './scene/CinematicIntroScene.js';
import { TitleScene } from './scene/TitleScene.js';
import { loadCinematicImages, loadConsequenceImages } from './art/CinematicArt.js';
import { OpeningScene } from './scene/OpeningScene.js';
import { MapScene } from './scene/MapScene.js';
import { DeskScene } from './scene/DeskScene.js';
import { DayScene } from './scene/DayScene.js';
import { Act3Scene } from './scene/Act3Scene.js';
import { FadeTransition } from './scene/FadeTransition.js';
import { GameState } from './game/GameState.js';
import { loadSettings, saveSettings } from './game/Settings.js';
import { TextBlip } from './audio/TextBlip.js';
import { Sfx } from './audio/Sfx.js';
import { loadBitmapFonts, installBitmapText } from './ui/BitmapText.js';

const canvas = /** @type {HTMLCanvasElement | null} */ (document.getElementById('stage'));
const statsEl = document.getElementById('stats');
if (!canvas || !statsEl) throw new Error('index.html is missing #stage or #stats');

/** 运行时异常留一份，供无头测试读取。 */
window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.error || event.message));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__errors.push(String(event.reason));
});

const surface = new CanvasSurface(canvas, { maxDpr: CONFIG.maxDevicePixelRatio });
const pixel = new PixelScreen(480, 270);
const renderer = new Renderer2D(pixel);

if (document.fonts) {
  await Promise.race([
    Promise.allSettled([
      document.fonts.load('12px "Fusion Pixel 12px Monospaced SC"'),
      document.fonts.load('8px "Fusion Pixel 8px Monospaced SC"'),
    ]),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ]);
}

/** 用离线烘好的 1-bit 图集接管 canvas 文字；失败则退回原生 fillText。 */
let bitmapText = { ready: false, missing: () => [] };
/** @type {any} */
let bitmapFonts = null;
try {
  bitmapFonts = await loadBitmapFonts();
  bitmapText = { ready: true, ...installBitmapText(pixel.ctx, bitmapFonts) };
} catch (err) {
  console.warn('[bitmap-font] atlas unavailable, falling back to canvas text', err);
}
window.__bitmapText = bitmapText;

const scenes = new SceneStack();
const keyboard = new Keyboard();
const pointer = new Pointer(pixel, window);
const audio = new TextBlip();
const sfx = new Sfx(audio);
const fade = new FadeTransition(scenes);
const gameState = new GameState();

/** 音量在音频上下文创建前先存好；unlock() 建好总线时会立即套用。 */
const savedSettings = loadSettings();
audio.muted = savedSettings.muted;
audio.setVolumes({
  master: savedSettings.master,
  music: savedSettings.music,
  sfx: savedSettings.sfx,
});

function applySettings(next) {
  audio.muted = next.muted;
  audio.setVolumes({ master: next.master, music: next.music, sfx: next.sfx });
  saveSettings(next);
}

const params = new URLSearchParams(location.search);
const skipIntro = params.get('skipIntro') === '1';
const proceduralIntro = params.get('intro') === 'procedural';
/** 序幕专项测试用：不进主页，直接进序幕；正常开局不读。 */
const noMenu = params.get('noMenu') === '1';
/** 正常游戏每天晨间摊开桌面城图分物资；`?supply=0` 保留旧配给/煤卡给回归测试。 */
const supplyEnabled = params.get('supply') !== '0';
/** 无头测试用：从第 2–14 天的一个代表性存档直接开始，不重放第一幕。 */
const devDay = Number(params.get('devDay') || 0);
/** 正常游戏第 2–8 天先进入全屏案头；`?desk=0` 回退到旧自动流程。 */
const deskEnabled = params.get('desk') === '1'
  || (params.get('desk') !== '0' && supplyEnabled && !devDay);

/** 序幕与军帽主线共用这十张电影底图；缺图时各自退回程序化画面。 */
/** @type {Record<string, HTMLImageElement> | null} */
let introImages = null;
try {
  introImages = await loadCinematicImages();
} catch (err) {
  console.warn('[cinematic] assets unavailable, falling back to procedural intro', err);
  introImages = null;
}

/** 每次选择后的后果静帧；缺的图会在场景里走程序化兜底。 */
/** @type {Record<string, HTMLImageElement>} */
let consequenceImages = {};
try {
  consequenceImages = await loadConsequenceImages();
} catch (err) {
  console.warn('[consequence] stills unavailable, using procedural fallback', err);
}
window.__consequenceImages = Object.keys(consequenceImages);

/** @type {OpeningScene | null} */
let opening = null;

/** 无头测试用：逻辑坐标 → 浏览器 client 坐标，兼容窗口非整数倍缩放。 */
window.__clientPoint = (x, y) => {
  const p = pixel.presented;
  const rect = canvas.getBoundingClientRect();
  if (!p || !rect.width || !rect.height) return { x, y };
  return {
    x: rect.left + (p.dx + x * p.scale) / (canvas.width / rect.width),
    y: rect.top + (p.dy + y * p.scale) / (canvas.height / rect.height),
  };
};

window.__game = { snapshot: () => gameState.snapshot() };
window.__audio = audio;
window.__sfx = sfx;
window.__title = null;
window.__intro = null;
window.__opening = null;
window.__map = null;
window.__desk = null;
window.__day = null;
window.__transition = {
  busy: () => fade.busy,
  phase: () => fade.phase,
};

function makeOpening(opts = {}) {
  const scene = new OpeningScene({
    keyboard, pointer, audio, sfx, consequenceImages,
    cinematicImages: introImages ?? {},
    state: gameState,
    supplyEnabled,
    ...opts,
  });
  window.__opening = scene.debug();
  scene.onContinue = () => {
    gameState.applyOpeningChoice(scene.chosen);
    if (scene.microChoice) gameState.applyMicroChoice(1, scene.microChoice);
    // 第 1 天结束：夜间消耗后进入第 2 天（9/13/11）。
    gameState.advanceDay();
    startDay();
  };
  return scene;
}

/** 案头之后进入当天办公室；晨报和情报夹已经在桌上读过，不再自动弹。 */
function enterDayAction({ skipBriefing = false } = {}) {
  const day = gameState.day >= 9
    ? new Act3Scene({
        keyboard,
        pointer,
        audio,
        sfx,
        state: gameState,
        consequenceImages,
        onContinue: () => startDay(),
      })
    : new DayScene({
        keyboard,
        pointer,
        audio,
        sfx,
        state: gameState,
        consequenceImages,
        supplyEnabled,
        skipDayCard: true,
        skipBriefing,
        onContinue: () => startDay(),
      });
  window.__day = day.debug();
  const enterDay = () => {
    if (!fade.to(day)) setTimeout(enterDay, 80);
  };
  enterDay();
}

/** 第 3 天：案头上的沙盘已经推完，直接进防守，不再重播晨报和情报。 */
function enterDeskDefense() {
  const map = new MapScene({
    keyboard,
    pointer,
    audio,
    sfx,
    state: gameState,
    consequenceImages,
    cinematicImages: introImages ?? {},
    supplyEnabled,
    mode: 'defense',
    skipBriefing: true,
    onContinue: () => startDay(),
  });
  window.__map = map.debug();
  window.__day = null;
  fade.to(map);
}

/**
 * 每个游戏日都从这里开始。
 * 第 2–8 天先进入全屏案头；第 3 天由沙盘推进；其余日子点电话进办公室。
 */
function startDay() {
  // 第 3 天是沙盘防守日：地图本身就是当天的动作，不再进办公室日循环。
  const defense = gameState.day === 3 && !gameState.choices.defense;
  if (deskEnabled && gameState.day >= 2 && gameState.day <= 8) {
    const desk = new DeskScene({
      keyboard,
      pointer,
      audio,
      sfx,
      state: gameState,
      consequenceImages,
      cinematicImages: introImages ?? {},
      onStartDay: () => enterDayAction({ skipBriefing: true }),
      onDefense: () => enterDeskDefense(),
    });
    window.__desk = desk.debug();
    window.__map = null;
    window.__day = null;
    fade.to(desk);
    return;
  }
  window.__desk = null;
  const map = new MapScene({
    keyboard,
    pointer,
    audio,
    sfx,
    state: gameState,
    consequenceImages,
    cinematicImages: introImages ?? {},
    supplyEnabled,
    mode: defense ? 'defense' : 'briefing',
    onContinue: () => {
      // 第 3 天在沙盘上结算完，接着从第 4 天的军情图重新进日循环。
      if (defense) {
        startDay();
        return;
      }
      enterDayAction();
    },
  });
  window.__map = map.debug();
  window.__day = null;
  fade.to(map);
}

/**
 * 无头测试夹具：给出一个合理的第 2–14 天状态，让专项驱动不用重放前面。
 * 只通过 `?devDay=2..14` 启用；正常开局不读这里。
 * `?route=hold|autonomy|evac|truth` 只给第 12 天以后的夹具选路线。
 * @param {number} day
 */
function seedDevDay(day) {
  gameState.day = day;
  if (day <= 8) {
    // 第 2–8 天共用第二幕库存夹具，避免破坏已有专项驱动的库存断言。
    gameState.foodDays = Math.max(0, 6 - (day - 6));
    gameState.coalDays = Math.max(0, 2 - (day - 6));
    gameState.ammoDays = Math.max(0, 5 - (day - 6));
  } else {
    gameState.foodDays = Math.max(0, day === 9 ? 4 : day === 10 ? 3 : day === 11 ? 2 : 1);
    gameState.coalDays = 0;
    gameState.ammoDays = Math.max(0, day <= 9 ? 2 : 1);
  }
  const routeParam = params.get('route');
  const route = ['hold', 'autonomy', 'evac', 'truth'].includes(routeParam)
    ? routeParam
    : 'hold';

  Object.assign(gameState.choices, {
    opening: 'hope',
    ration: 'truth',
    coal: 'hospital',
    defense: day >= 4 ? 'south' : null,
    day4: 'publish-original',
    coal5: 'workers',
    press: 'leak',
    day6: day >= 7 ? 'relief' : null,
    messenger6: day >= 7 ? 'detain' : null,
    day7: day >= 8 ? 'truth' : null,
    day8Main: day >= 9 ? 'negotiate' : null,
    day8Tell: day >= 9 ? 'su' : null,
    day9: day >= 10 ? 'public' : null,
    day9Sub: day >= 10 ? 'talks' : null,
    day10: day >= 11 ? (route === 'evac' ? 'evacuate' : 'medicine') : null,
    day10Evac: route === 'evac' && day >= 11 ? 'wounded' : null,
    day11: day >= 12 ? route : null,
    day11Prep: day >= 12
      ? (route === 'hold' ? 'fortify' : route === 'autonomy' ? 'guarantee' : route === 'evac' ? 'schedule' : 'print')
      : null,
    day12: day >= 13
      ? (route === 'hold' ? 'guide' : route === 'autonomy' ? 'terms' : route === 'evac' ? 'rail' : 'broadcast')
      : null,
    day13: day >= 14 ? 'archive' : null,
  });

  if (day >= 9) {
    gameState.stats = { trust: 55, order: 55, supply: 40, truth: 55 };
    gameState.factions = {
      garrison: 55,
      capital: 45,
      press: 55,
      workers: 55,
      council: 50,
      enemyGeneral: 55,
      enemyHardliner: 40,
      relief: 55,
      talks: 40,
    };
    if (route === 'hold') gameState.factions.relief = 65;
    if (route === 'autonomy') gameState.factions.talks = 55;
    if (route === 'evac') gameState.factions.workers = 60;
    if (route === 'truth') gameState.stats.truth = 60;
    gameState.path = day >= 12 ? route : null;
    Object.assign(gameState.flags, {
      whiteFlagSeen: true,
      tunnelRepairing: true,
      publicHeadline: 'truth',
      offerFormal: true,
      pressKnows: true,
      qinKnows: false,
      hanKnows: false,
      publicKnows: true,
      talksOpen: true,
      talksSecret: true,
      evacPrepared: route === 'evac' && day >= 11,
      tunnelOpen: route === 'evac' && day >= 13,
      luInPower: route === 'autonomy' && day >= 13,
    });
  } else {
    gameState.flags.whiteFlagSeen = true;
    gameState.flags.tunnelRepairing = true;
    if (day >= 8) gameState.flags.publicHeadline = 'truth';
  }
}

/**
 * 无头结局夹具：只给第 14 天用，补齐在正常流程里需要前面很多天累积才会出现的
 * 低秩序/东缘/失败状态。正常开局不读。
 * @param {string} name
 */
function seedScenario(name) {
  if (name === 'mutiny') {
    gameState.path = 'hold';
    gameState.stats.order = 20;
    gameState.stats.trust = 20;
    gameState.factions.garrison = 20;
    gameState.factions.capital = 20;
  } else if (name === 'east') {
    gameState.path = 'hold';
    gameState.eastSeed = 3;
    gameState.factions.relief = 20;
    gameState.factions.garrison = 40;
    gameState.stats.order = 40;
    gameState.stats.trust = 40;
  } else if (name === 'silence') {
    gameState.path = 'truth';
    gameState.stats.truth = 30;
    gameState.factions.press = 20;
    gameState.flags.publicKnows = false;
  }
}

/**
 * 序幕：优先电影版，缺图时退回程序化。主页点击开始后直接 begin()，
 * 跳过序幕自己的“点击开始”卡，免得连着出现两次标题。
 */
function makeIntro() {
  const intro = (!proceduralIntro && introImages)
    ? new CinematicIntroScene({ keyboard, pointer, audio, sfx, images: introImages, fonts: bitmapFonts })
    : new IntroScene({ keyboard, pointer, audio, sfx });
  window.__intro = intro.debug();
  window.__introKind = intro instanceof CinematicIntroScene ? 'cinematic' : 'procedural';
  intro.onDone = () => {
    // 电影结束先黑一下，再进办公室：桌上先摆帽子和文件袋，电话晚一步响。
    opening = makeOpening({ startAtDesk: true });
    fade.to(opening);
  };
  return intro;
}

if (devDay >= 2 && devDay <= 14) {
  seedDevDay(devDay);
  const scenario = params.get('scenario');
  if (devDay === 14 && scenario) seedScenario(scenario);
  startDay();
} else if (skipIntro) {
  // 无头测试/重玩旁路：保留原来的标题开始流程。
  opening = makeOpening();
  scenes.push(opening);
  fade.fromBlack(0.8);
} else if (noMenu) {
  // 序幕专项测试：跳过主页，保留序幕自己的“点击开始”卡。
  const intro = makeIntro();
  scenes.push(intro);
  fade.fromBlack(0.8);
} else {
  const title = new TitleScene({
    keyboard,
    pointer,
    audio,
    sfx,
    images: consequenceImages,
    settings: savedSettings,
    onSettings: applySettings,
    onStart: () => {
      const intro = makeIntro();
      intro.begin();
      fade.to(intro);
    },
  });
  window.__title = title.debug();
  scenes.push(title);
  fade.fromBlack(0.8);
}

const loop = new GameLoop({
  fixedHz: CONFIG.fixedHz,
  maxFrameTime: CONFIG.maxFrameTime,
  maxUpdates: CONFIG.maxUpdatesPerFrame,
  statsHz: CONFIG.statsHz,

  update(dt) {
    // 首次点击解锁音频后，背景音乐一直循环；没加载完会下一帧重试。
    if (audio.ctx?.state === 'running') sfx.startMusic();
    scenes.update(dt);
    fade.update(dt);
  },

  render() {
    renderer.clear(CONFIG.clearColor);
    scenes.render(renderer, 1);
    fade.render(renderer);
    pixel.present(surface);
  },
});

document.title = CONFIG.title;
loop.start();
