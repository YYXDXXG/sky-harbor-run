// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints the chase view. Screens: title, play,
// paused, and the end-of-flight panel (landed, crashed or ditched).
//
// ?seed=N fixes the valley. ?shot=start|play|approach|landed (with &seed=N) stages
// that scene instead of running the loop, paints it and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_LANDED, EVENT_RING, EVENT_RING_NEAR, STATE_CRASHED, STATE_DITCHED, STATE_LANDED } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261126;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const input = createInput(window);
const renderer = createRenderer(canvas);

let world = createWorld(createRandom(seed));
let screen = SCREEN_TITLE;
let best = readBest();
let toast = '';
let toastColor = '#ffd94d';
let toastUntil = 0;
let clock = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows: the best score then lasts this visit only.
  }
}

function overInfo() {
  if (world.state === STATE_LANDED) {
    return {
      title: 'TOUCHDOWN!',
      accent: '#7be382',
      lines: [
        `Score ${world.score} · rings ${world.ringsThreaded} of ${world.rings.length}`,
        world.landingSink <= 6 ? 'A smooth landing — bonus awarded.' : 'Firm arrival, but the plane is whole.',
        'Press R or Enter to fly again',
      ],
    };
  }
  if (world.state === STATE_CRASHED) {
    return {
      title: 'CRASHED',
      accent: '#ff6b5e',
      lines: [
        `Score ${world.score} · you reached ${Math.round(world.plane.z)} m of the course`,
        'The valley walls and the meadow are unforgiving.',
        'Press R or Enter to try again',
      ],
    };
  }
  return {
    title: 'OVERSHOT THE RUNWAY',
    accent: '#ff6b5e',
    lines: [
      `Score ${world.score} · rings ${world.ringsThreaded} of ${world.rings.length}`,
      'You flew past the harbour and ditched beyond it.',
      'Press R or Enter to try again',
    ],
  };
}

function uiState() {
  const over = screen === SCREEN_OVER ? overInfo() : null;
  return {
    screen,
    score: world.score,
    ringsThreaded: world.ringsThreaded,
    best,
    time: clock,
    toast,
    toastColor,
    toastAlpha: Math.max(0, Math.min(1, (toastUntil - clock) / 0.4)),
    overTitle: over ? over.title : '',
    overLines: over ? over.lines : [],
    overAccent: over ? over.accent : '#ffffff',
  };
}

function announce(text) {
  if (status) status.textContent = text;
}

function handleEvents(events) {
  for (const event of events) {
    if (event === EVENT_RING) {
      toast = 'RING! +150';
      toastColor = '#7be382';
      toastUntil = clock + 1.1;
    } else if (event === EVENT_RING_NEAR) {
      toast = 'CLOSE +40';
      toastColor = '#ffd94d';
      toastUntil = clock + 0.9;
    } else if (event === EVENT_LANDED || world.state !== 'flying') {
      // handled below by the state check
    }
  }
  if (world.state !== 'flying' && screen === SCREEN_PLAY) {
    screen = SCREEN_OVER;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    announce(overInfo().title);
  }
}

function restart() {
  world = createWorld(createRandom(seed));
  screen = SCREEN_PLAY;
  toast = '';
  announce('Takeoff');
}

if (shot) {
  const staged = stageShot(world, shot);
  screen = staged === 'title' ? SCREEN_TITLE : staged === 'over' ? SCREEN_OVER : SCREEN_PLAY;
  if (screen === SCREEN_OVER && world.score > best) best = world.score;
  renderer.draw(world, uiState());
  renderer.draw(world, uiState());
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let delta = (now - last) / 1000;
    last = now;
    if (delta > MAX_FRAME) delta = MAX_FRAME;
    clock += delta;

    if (input.takeAction(ACTION_PAUSE)) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (input.takeAction(ACTION_RESTART) && screen === SCREEN_OVER) restart();
    if (input.takeAction(ACTION_CONFIRM)) {
      if (screen === SCREEN_TITLE) {
        screen = SCREEN_PLAY;
        announce('Takeoff');
      } else if (screen === SCREEN_OVER) restart();
    }

    if (screen === SCREEN_PLAY) {
      accumulator += delta;
      while (accumulator >= STEP) {
        handleEvents(world.step(STEP, input));
        accumulator -= STEP;
      }
    }
    renderer.draw(world, uiState());
  }
  requestAnimationFrame(frame);
}
