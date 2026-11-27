// The screenshot scenes behind ?shot=start|play|end|escaped. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (jump the ground hazards in time, slide under the laundry line, sidestep the falling
// knives, chase the corn when it is safe), so the frame is what a real game looks like
// and the same seed always gives the same frame. The end scene's pilot never jumps, so
// it is caught out once the hazards arrive, as a hurried player is.
import { FIELD, GOAL_DISTANCE, STEP, TURKEY } from './config.js';
import {
  EVENT_ESCAPED, EVENT_OVER, KIND_CORN, KIND_FALLING_KNIFE, KIND_FEATHER,
  KIND_FENCE, KIND_KNIFE, KIND_LAUNDRY, KIND_OVEN, KIND_PUMPKIN,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;

/** The nearest active hazard or pickup of a kind, ahead of the turkey, or null. */
function nearestAhead(state, kinds) {
  let best = null;
  const tx = state.turkey.x;
  for (const list of [state.hazards, state.pickups]) {
    for (const item of list) {
      if (!item.active || !kinds.includes(item.kind)) continue;
      if (item.x + item.width < tx) continue;
      if (best === null || item.x < best.x) best = item;
    }
  }
  return best;
}

/**
 * The autopilot's input for one step. `skill` 1 plays well; 0 never jumps or slides.
 * Jump when a ground hazard is close enough that the leap clears it; slide when the
 * laundry line is on top of the turkey; sidestep a falling knife's landing spot; drift
 * toward the nearest corn otherwise.
 */
export function autopilot(state, skill) {
  const turkey = state.turkey;
  const input = { direction: 0, jump: false, slide: false };
  if (skill === 0 || state.over) return input;

  const speed = state.speed;
  // Leap late: the turkey must still be airborne while the hazard passes its whole
  // width, so the trigger is a fraction of the jump's travel, tighter for wide ovens.
  const jumpReach = speed * 0.5;
  const hazard = nearestAhead(state, [KIND_OVEN, KIND_FENCE, KIND_KNIFE, KIND_LAUNDRY, KIND_PUMPKIN]);
  const falling = nearestAhead(state, [KIND_FALLING_KNIFE]);
  const corn = nearestAhead(state, [KIND_CORN, KIND_FEATHER]);

  // A laundry line that is the nearest hazard takes priority over every other hazard:
  // sliding under it (and slamming down to do so) matters more than the next jump.
  // When something else is nearer, that hazard is handled first instead.
  const laundry = nearestAhead(state, [KIND_LAUNDRY]);
  if (laundry && (!hazard || laundry.x <= hazard.x)) {
    const laundryGap = laundry.x - (turkey.x + TURKEY.width);
    // Keep sliding until the line has fully passed the turkey's left edge.
    if (laundryGap < 300 && laundry.x + laundry.width > turkey.x - 10) {
      input.slide = true;
      return input;
    }
  }

  if (falling && falling.y < FIELD.groundY - 260) {
    // A knife is coming down: step away from where it will land.
    const target = falling.x + falling.width / 2;
    const centre = turkey.x + TURKEY.width / 2;
    if (Math.abs(target - centre) < 90) input.direction = target > centre ? -1 : 1;
  }
  if (hazard) {
    const gap = hazard.x - (turkey.x + TURKEY.width);
    if (turkey.onGround && gap < jumpReach && gap > -20) {
      // Wide ovens need the leap a touch later than low fences: the turkey must still
      // be airborne while the hazard passes its whole width.
      if (hazard.kind === KIND_OVEN ? gap < jumpReach * 0.6 : gap < jumpReach * 0.65) input.jump = true;
    } else if (!turkey.onGround && turkey.vy > 0 && hazard.kind !== KIND_LAUNDRY
      && gap > -120 && gap < 120 && turkey.y + TURKEY.height > hazard.y - 20) {
      // Second chance: flap again rather than land on the hazard.
      input.jump = true;
    }
  }
  if (!input.jump && !input.slide && corn && corn.x > turkey.x) {
    const centre = turkey.x + TURKEY.width / 2;
    const target = corn.x + corn.width / 2;
    if (target > centre + 14) input.direction = 1;
    else if (target < centre - 14) input.direction = -1;
    // Jump for a high cob — but never when a hazard is close ahead.
    const hazardNear = hazard && hazard.x - turkey.x < 420;
    if (!hazardNear && corn.y < FIELD.groundY - 120 && corn.x - turkey.x < 150 && turkey.onGround) input.jump = true;
  } else if (!input.jump && !input.slide) {
    // Nothing to chase: drift back to the home spot, where the warning distance
    // to the next hazard is longest.
    if (turkey.x > TURKEY.homeX + 30) input.direction = -1;
    else if (turkey.x < TURKEY.homeX - 30) input.direction = 1;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, end or escaped; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'escaped') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { direction: 0, jump: false, slide: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const skill = name === 'end' ? 0 : 1;
  const limit = name === 'play' ? PLAY_SECONDS : LIMIT_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state, skill), false);
    if (events & EVENT_OVER) break;
    if (events & EVENT_ESCAPED) break;
    if (name === 'play' && world.state.distance > GOAL_DISTANCE * 0.4) break;
  }
  const over = world.state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

export { SAMPLE };
