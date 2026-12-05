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
import { loadCinematicImages } from './art/CinematicArt.js';
import { OpeningScene } from './scene/OpeningScene.js';
import { MapScene } from './scene/MapScene.js';
import { DayScene } from './scene/DayScene.js';
import { FadeTransition } from './scene/FadeTransition.js';
import { GameState } from './game/GameState.js';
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
try {
  const bitmapFonts = await loadBitmapFonts();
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

const params = new URLSearchParams(location.search);
const skipIntro = params.get('skipIntro') === '1';
const proceduralIntro = params.get('intro') === 'procedural';

/** @type {Record<string, HTMLImageElement> | null} */
let introImages = null;
if (!skipIntro && !proceduralIntro) {
  try {
    introImages = await loadCinematicImages();
  } catch (err) {
    console.warn('[cinematic] assets unavailable, falling back to procedural intro', err);
    introImages = null;
  }
}

/** @type {OpeningScene | null} */
let opening = null;

window.__game = { snapshot: () => gameState.snapshot() };
window.__audio = audio;
window.__intro = null;
window.__opening = null;
window.__map = null;
window.__day = null;
window.__transition = {
  busy: () => fade.busy,
  phase: () => fade.phase,
};

function makeOpening(opts = {}) {
  const scene = new OpeningScene({ keyboard, pointer, audio, sfx, ...opts });
  window.__opening = scene.debug();
  scene.onContinue = () => {
    gameState.applyOpeningChoice(scene.chosen);
    startDay();
  };
  return scene;
}

/**
 * 每个回合都从这里开始：先自动看军情图，再进办公室。
 * D-28 以后接日循环时复用这个入口，地图会读最新的 state.threat。
 */
function startDay() {
  const map = new MapScene({
    keyboard,
    pointer,
    audio,
    sfx,
    state: gameState,
    onContinue: () => {
      const day = new DayScene({
        keyboard,
        pointer,
        audio,
        sfx,
        state: gameState,
        skipDayCard: true,
      });
      window.__day = day.debug();
      fade.to(day);
    },
  });
  window.__map = map.debug();
  window.__day = null;
  fade.to(map);
}

if (skipIntro) {
  // 无头测试/重玩旁路：保留原来的标题开始流程。
  opening = makeOpening();
  scenes.push(opening);
} else {
  const intro = (!proceduralIntro && introImages)
    ? new CinematicIntroScene({ keyboard, pointer, audio, sfx, images: introImages })
    : new IntroScene({ keyboard, pointer, audio, sfx });
  window.__intro = intro.debug();
  window.__introKind = intro instanceof CinematicIntroScene ? 'cinematic' : 'procedural';
  intro.onDone = (natural) => {
    opening = makeOpening({ startAtRinging: true });
    // 自然播完时，序幕最后一帧已经叠成办公室全景；
    // 直接替换，接上同一部响铃电话，不再黑一下。
    if (natural) scenes.replace(opening);
    else fade.to(opening);
  };
  scenes.push(intro);
}

const loop = new GameLoop({
  fixedHz: CONFIG.fixedHz,
  maxFrameTime: CONFIG.maxFrameTime,
  maxUpdates: CONFIG.maxUpdatesPerFrame,
  statsHz: CONFIG.statsHz,

  update(dt) {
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
