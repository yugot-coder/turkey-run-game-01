// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the spawn pattern. ?shot=start|play|end|escaped (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, LIVES, STAGES, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CORN, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_OVER, EVENT_STREAK,
  createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  MUTE_BUTTON, RESTART_BUTTON, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, START_BUTTON, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function inside(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.width
    && point.y >= rect.y && point.y <= rect.y + rect.height;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: audio.isMuted(), mouse: { x: -1, y: -1 } });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let stageShown = 0;
  let jumpQueued = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    stageShown = 0;
    jumpQueued = false;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Playing. ${LIVES} lives. Run ${1200} metres to the forest!`);
  }

  function endGame(escaped) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${world.state.score}. Best ${best}.`);
    } else {
      audio.caught();
      announce(`Caught for dinner. Score ${world.state.score}. Best ${best}.`);
    }
  }

  /** One frame's actions, read once by frame() and shared by the handlers below. */
  function handleActions(actions) {
    const click = input.takeClick();
    const mouse = input.mouse();
    const fieldMouse = renderer.toField(mouse.x, mouse.y);
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (click) {
      const fieldClick = renderer.toField(click.x, click.y);
      audio.unlock();
      if (inside(fieldClick, MUTE_BUTTON)) {
        audio.toggleMute();
        return;
      }
      if (screen === SCREEN_TITLE && inside(fieldClick, START_BUTTON)) {
        audio.click();
        startGame();
        return;
      }
      if (screen === SCREEN_OVER && inside(fieldClick, RESTART_BUTTON)) {
        audio.click();
        startGame();
        return;
      }
    }
    if ((actions & (ACTION_CONFIRM | ACTION_JUMP)) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { direction: 0, jump: false, slide: false }, true);
      return;
    }
    // Jump is an edge, queued once per frame by frame() and consumed by the first step.
    const jumpEdge = jumpQueued;
    jumpQueued = false;
    const events = world.step(STEP, {
      direction: input.direction(),
      jump: jumpEdge,
      slide: input.slideHeld(),
    }, false);
    if (jumpEdge) audio.jump();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit! 1 life left — the farmer is close!' : `Hit! ${world.state.lives} lives left.`);
    }
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_STREAK) announce(`Corn streak! +${25} bonus.`);
    if (world.state.stage !== stageShown) {
      stageShown = world.state.stage;
      renderer.showBanner(STAGES[stageShown].name + ' — KEEP RUNNING!', world.state.elapsed + 2.2);
      announce(`${STAGES[stageShown].name}.`);
    }
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_JUMP) jumpQueued = true;
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const mouse = input.mouse();
    renderer.draw(world.state, screen, best, {
      muted: audio.isMuted(),
      mouse: renderer.toField(mouse.x, mouse.y),
    });
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Dash. Press Space or click Start to run from Farmer Gus.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
