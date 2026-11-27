// The game's rules and state, with no drawing and no browser in it: the turkey's run,
// the farmer closing in behind it, the hazards and collectibles of three stages, the
// particles, the score and the two endings (caught or escaped). step() advances one fixed
// step and returns what happened as bit flags, so the caller can react (sounds, shake)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns: hazards, pickups and particles live in fixed pools.

import {
  FARMER, FIELD, GOAL_DISTANCE, HAZARD, LIVES, PIXELS_PER_METRE, POOL_SIZE,
  SCORE, SPAWN, SPEED, STAGES, TURKEY,
} from './config.js';

export const KIND_OVEN = 0;
export const KIND_FENCE = 1;
export const KIND_KNIFE = 2;
export const KIND_LAUNDRY = 3;
export const KIND_PUMPKIN = 4;
export const KIND_FALLING_KNIFE = 5;
export const KIND_CORN = 6;
export const KIND_FEATHER = 7;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_STREAK = 8;
export const EVENT_OVER = 16;
export const EVENT_ESCAPED = 32;

function overlaps(a, b, inset) {
  return a.x + inset < b.x + b.width && a.x + a.width - inset > b.x
    && a.y + inset < b.y + b.height && a.y + a.height - inset > b.y;
}

function turkeyBox(turkey) {
  return {
    x: turkey.x,
    y: turkey.y,
    width: turkey.sliding ? TURKEY.slideWidth : TURKEY.width,
    height: turkey.sliding ? TURKEY.slideHeight : TURKEY.height,
  };
}

/** Hazard weights per stage: [kind, weight]. Later stages add nastier hazards. */
const STAGE_HAZARDS = [
  [[KIND_FENCE, 3], [KIND_KNIFE, 3], [KIND_OVEN, 2]],
  [[KIND_FENCE, 2], [KIND_KNIFE, 2], [KIND_OVEN, 2], [KIND_PUMPKIN, 2], [KIND_LAUNDRY, 2]],
  [[KIND_OVEN, 3], [KIND_PUMPKIN, 2], [KIND_LAUNDRY, 2], [KIND_FALLING_KNIFE, 2], [KIND_KNIFE, 1]],
];

export function createWorld(random) {
  const turkey = {
    x: TURKEY.homeX, y: FIELD.groundY - TURKEY.height, vy: 0,
    onGround: true, jumps: 0, sliding: false, invulnerable: 0,
    stumbleTimer: 0, runPhase: 0, slideDust: 0,
  };
  const hazards = [];
  const pickups = [];
  const particles = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    hazards.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, vy: 0, rot: 0, stuck: 0, seed: 0 });
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, baseY: 0, bob: 0 });
  }
  for (let i = 0; i < 160; i += 1) {
    particles.push({ active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 0, color: '', rot: 0, vrot: 0 });
  }
  const state = {
    turkey, hazards, pickups, particles,
    score: 0, bonus: 0, lives: LIVES, distance: 0, scrollX: 0,
    farmerGap: FARMER.startGap, farmerPhase: 0, stage: 0,
    cornStreak: 0, elapsed: 0, over: null,
    shake: 0, flash: 0, flashColor: '#ff5a4b',
    timeSinceHit: 99, speed: SPEED.base, nextHazardAt: 500,
  };
  let dustTimer = 0;
  let leafTimer = 0;
  let smokeTimer = 0;

  function reset() {
    turkey.x = TURKEY.homeX;
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.jumps = 0;
    turkey.sliding = false;
    turkey.invulnerable = 0;
    turkey.stumbleTimer = 0;
    turkey.runPhase = 0;
    for (const h of hazards) h.active = false;
    for (const p of pickups) p.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.bonus = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.scrollX = 0;
    state.farmerGap = FARMER.startGap;
    state.farmerPhase = 0;
    state.stage = 0;
    state.cornStreak = 0;
    state.elapsed = 0;
    state.over = null;
    state.shake = 0;
    state.flash = 0;
    state.timeSinceHit = 99;
    state.speed = SPEED.base;
    state.nextHazardAt = 500;
    dustTimer = 0;
    leafTimer = 0;
    smokeTimer = 0;
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function spawnParticle(kind, x, y, vx, vy, life, size, color) {
    const p = free(particles);
    if (!p) return;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.max = life;
    p.size = size;
    p.color = color;
    p.rot = random() * Math.PI * 2;
    p.vrot = (random() - 0.5) * 6;
  }

  function featherBurst(x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      spawnParticle(1, x, y, (random() - 0.5) * 260, -random() * 220 - 40, 0.7 + random() * 0.5, 5 + random() * 5, color);
    }
  }

  function sparkle(x, y, color) {
    for (let i = 0; i < 8; i += 1) {
      spawnParticle(2, x, y, (random() - 0.5) * 160, (random() - 0.5) * 160, 0.4 + random() * 0.3, 3 + random() * 3, color);
    }
  }

  function pickHazardKind() {
    const table = STAGE_HAZARDS[state.stage];
    let total = 0;
    for (const [, weight] of table) total += weight;
    let roll = random() * total;
    for (const [kind, weight] of table) {
      roll -= weight;
      if (roll <= 0) return kind;
    }
    return KIND_FENCE;
  }

  function spawnHazard() {
    const item = free(hazards);
    if (!item) return;
    const kind = pickHazardKind();
    item.active = true;
    item.kind = kind;
    item.vy = 0;
    item.rot = 0;
    item.stuck = 0;
    item.seed = random();
    const x = FIELD.width + 90;
    if (kind === KIND_OVEN) {
      item.width = HAZARD.oven.width;
      item.height = HAZARD.oven.height;
      item.x = x;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_FENCE) {
      item.width = HAZARD.fence.width;
      item.height = HAZARD.fence.height;
      item.x = x;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_KNIFE) {
      item.width = HAZARD.knife.width;
      item.height = HAZARD.knife.height;
      item.x = x;
      item.y = FIELD.groundY - item.height;
      item.rot = -0.35 - random() * 0.25;
    } else if (kind === KIND_LAUNDRY) {
      item.width = HAZARD.laundry.width;
      item.height = HAZARD.laundry.height;
      item.x = x;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_PUMPKIN) {
      item.width = HAZARD.pumpkin.width;
      item.height = HAZARD.pumpkin.height;
      item.x = x;
      item.y = FIELD.groundY - item.height;
    } else {
      // Falling knife: dropped from the sky onto the turkey's neighbourhood.
      item.width = HAZARD.fallingKnife.width;
      item.height = HAZARD.fallingKnife.height;
      item.x = Math.min(FIELD.width - 120, Math.max(140, turkey.x + (random() - 0.5) * 320));
      item.y = -item.height - random() * 60;
      item.vy = 120;
    }
  }

  function spawnPickup(kind, x, y) {
    const item = free(pickups);
    if (!item) return;
    item.active = true;
    item.kind = kind;
    item.width = kind === KIND_CORN ? 30 : 34;
    item.height = kind === KIND_CORN ? 30 : 34;
    item.x = x;
    item.y = y;
    item.baseY = y;
    item.bob = random() * Math.PI * 2;
  }

  function maybeSpawnPickup() {
    if (random() > SPAWN.cornChance) return;
    const x = FIELD.width + 120 + random() * 260;
    if (random() < SPAWN.featherChance) {
      spawnPickup(KIND_FEATHER, x, FIELD.groundY - 170);
      return;
    }
    if (random() < SPAWN.cornArcChance) {
      // An arc of three cobs over a jump: the middle one needs a leap.
      spawnPickup(KIND_CORN, x, FIELD.groundY - 40);
      spawnPickup(KIND_CORN, x + 64, FIELD.groundY - 150);
      spawnPickup(KIND_CORN, x + 128, FIELD.groundY - 40);
    } else {
      spawnPickup(KIND_CORN, x, FIELD.groundY - 40);
    }
  }

  /** The gap between hazards, in world pixels: at least ~0.95 s of travel at any speed,
   *  so a jump (0.8 s airborne) always ends before the next hazard arrives. */
  function hazardGap() {
    const seconds = 0.95 + random() * 0.55;
    return Math.max(360, state.speed * seconds);
  }

  function currentSpeed() {
    const progress = Math.min(1, state.distance / GOAL_DISTANCE);
    let speed = SPEED.base + SPEED.bonusAtGoal * progress;
    if (turkey.stumbleTimer > 0) speed *= SPEED.stumbleFactor;
    return speed;
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.kind === 0) { p.vy += 30 * dt; p.vx *= 0.98; } // dust settles
      else if (p.kind === 1) { p.vy += 500 * dt; p.vx *= 0.985; p.vy = Math.min(p.vy, 160); } // feathers flutter down
      else if (p.kind === 3) { p.vy += 12 * dt; p.x += Math.sin(p.life * 6 + p.rot) * 22 * dt; } // leaves drift
      else if (p.kind === 4) { p.vy -= 26 * dt; p.vx += 14 * dt; } // smoke rises
      else if (p.kind === 5) { p.vy += 320 * dt; p.vx *= 0.99; } // confetti falls
    }
  }

  function catchTurkey(reason) {
    state.score = Math.floor(state.distance) + state.bonus;
    state.over = 'caught';
    state.flash = 0.9;
    state.flashColor = '#ff5a4b';
    state.shake = 14;
    featherBurst(turkey.x + 30, turkey.y + 20, 26, '#8a5230');
    return EVENT_OVER;
  }

  /**
   * One fixed step. `input` is { direction (-1, 0, 1), jump (edge), slide (held) }.
   * With `harmless` set (the title screen's backdrop) things scroll past but nothing
   * touches the turkey and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.timeSinceHit += dt;
    const speed = currentSpeed();
    state.speed = speed;
    state.scrollX += speed * dt;
    state.distance += (speed * dt) / PIXELS_PER_METRE;
    state.stage = state.distance < STAGES[0].until ? 0 : state.distance < STAGES[1].until ? 1 : 2;

    // The farmer recovers ground only while the turkey runs clean.
    if (!harmless && state.timeSinceHit > 2) {
      state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.recoverPerSecond * dt);
    }
    state.farmerPhase += dt * (6 + speed / 90);

    // --- turkey movement ---
    turkey.x = Math.min(TURKEY.maxX, Math.max(TURKEY.minX, turkey.x + input.direction * TURKEY.moveSpeed * dt));
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    if (turkey.stumbleTimer > 0) turkey.stumbleTimer = Math.max(0, turkey.stumbleTimer - dt);
    turkey.sliding = input.slide && turkey.onGround;
    if (input.jump) {
      if (turkey.onGround) {
        turkey.vy = TURKEY.jumpVelocity;
        turkey.onGround = false;
        turkey.jumps = 1;
        turkey.sliding = false;
      } else if (turkey.jumps < 2) {
        // Double jump: the wings beat and the turkey climbs again.
        turkey.vy = TURKEY.doubleJumpVelocity;
        turkey.jumps = 2;
        featherBurst(turkey.x + 10, turkey.y + 40, 4, '#e8d8c8');
      }
    }
    if (turkey.onGround) {
      // Planted on the ground: crouch or stand, never sink below the rest height.
      turkey.y = FIELD.groundY - (turkey.sliding ? TURKEY.slideHeight : TURKEY.height);
      turkey.vy = 0;
      turkey.jumps = 0;
    } else {
      turkey.vy += TURKEY.gravity * dt;
      // Holding slide in the air slams the turkey down: dive under the laundry line.
      if (input.slide) turkey.vy += 4800 * dt;
      turkey.y += turkey.vy * dt;
      const restY = FIELD.groundY - (turkey.sliding ? TURKEY.slideHeight : TURKEY.height);
      if (turkey.y >= restY) {
        turkey.y = restY;
        turkey.vy = 0;
        turkey.onGround = true;
        turkey.jumps = 0;
      }
    }
    if (turkey.onGround && !turkey.sliding) turkey.runPhase += dt * (8 + speed / 60);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);

    // --- spawning ---
    if (state.scrollX >= state.nextHazardAt) {
      spawnHazard();
      maybeSpawnPickup();
      state.nextHazardAt = state.scrollX + hazardGap();
    }

    // --- ambient leaves and running dust ---
    leafTimer -= dt;
    if (leafTimer <= 0) {
      spawnParticle(3, random() * FIELD.width, -12, -20 - random() * 30, 34 + random() * 40, 7, 7 + random() * 6, ['#e8a33c', '#d2691e', '#a0522d'][Math.floor(random() * 3)]);
      leafTimer = 0.35 + random() * 0.5;
    }
    if (turkey.onGround && !harmless) {
      dustTimer -= dt;
      if (dustTimer <= 0) {
        spawnParticle(0, turkey.x + 8, FIELD.groundY - 4, -40 - random() * 40, -18 - random() * 26, 0.5, 4 + random() * 4, '#c9a878');
        dustTimer = 0.07;
      }
    }
    smokeTimer -= dt;
    if (smokeTimer <= 0) {
      for (const h of hazards) {
        if (h.active && h.kind === KIND_OVEN) {
          spawnParticle(4, h.x + h.width * 0.72, h.y + 4, 0, -30, 1.4, 6 + random() * 5, '#b8b0a8');
        }
      }
      smokeTimer = 0.16;
    }
    updateParticles(dt);

    // --- hazards move and collide ---
    const box = turkeyBox(turkey);
    for (const h of hazards) {
      if (!h.active) continue;
      if (h.kind === KIND_FALLING_KNIFE) {
        h.vy = Math.min(HAZARD.fallingKnife.fallSpeed, h.vy + 2600 * dt);
        h.y += h.vy * dt;
        if (h.y >= FIELD.groundY - h.height) {
          h.y = FIELD.groundY - h.height;
          h.stuck += dt;
          if (h.stuck > 0.9) h.active = false;
        }
      } else {
        h.x -= speed * dt;
        if (h.kind === KIND_PUMPKIN) {
          h.x -= HAZARD.pumpkin.extraSpeed * dt;
          h.rot -= (speed + HAZARD.pumpkin.extraSpeed) * dt / (h.width / 2);
        }
        if (h.x + h.width < -40) {
          h.active = false;
          continue;
        }
      }
      if (harmless || turkey.invulnerable > 0) continue;
      let hitBox = h;
      if (h.kind === KIND_LAUNDRY) {
        // Only the hanging pots hurt: the bar above them is clear air, and sliding
        // under the pots (which end 34 px above the ground) is safe.
        hitBox = { x: h.x, y: h.y, width: h.width, height: h.height - HAZARD.laundry.bottomClearance };
      } else if (h.kind === KIND_OVEN) {
        hitBox = { x: h.x + 6, y: h.y + 8, width: h.width - 12, height: h.height - 8 };
      }
      if (overlaps(box, hitBox, 7)) {
        h.active = false;
        state.lives -= 1;
        state.cornStreak = 0;
        state.timeSinceHit = 0;
        state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitPenalty);
        turkey.invulnerable = TURKEY.invulnerable;
        turkey.stumbleTimer = TURKEY.stumble;
        state.shake = 12;
        state.flash = 0.55;
        state.flashColor = '#ff5a4b';
        featherBurst(turkey.x + 30, turkey.y + 24, 16, '#8a5230');
        events |= EVENT_HIT;
        if (state.lives <= 0 || state.farmerGap <= FARMER.catchGap) {
          events |= catchTurkey();
          return events;
        }
      }
    }

    // --- pickups ---
    for (const p of pickups) {
      if (!p.active) continue;
      p.x -= speed * dt;
      p.bob += dt * 5;
      p.y = p.baseY + Math.sin(p.bob) * 5;
      if (p.x + p.width < -20) {
        p.active = false;
        continue;
      }
      if (harmless) continue;
      if (overlaps(box, p, -6)) {
        p.active = false;
        sparkle(p.x + p.width / 2, p.y + p.height / 2, p.kind === KIND_CORN ? '#ffd94d' : '#fff3c4');
        if (p.kind === KIND_CORN) {
          state.bonus += SCORE.corn;
          state.cornStreak += 1;
          state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.cornBonus);
          events |= EVENT_CORN;
          if (state.cornStreak % SCORE.streakEvery === 0) {
            state.bonus += SCORE.streakBonus;
            events |= EVENT_STREAK;
          }
        } else {
          state.bonus += SCORE.feather;
          events |= EVENT_FEATHER;
        }
      }
    }

    // --- farmer catches up? ---
    if (!harmless && state.farmerGap <= FARMER.catchGap) {
      events |= catchTurkey();
      return events;
    }

    // --- escape? ---
    if (!harmless && state.distance >= GOAL_DISTANCE) {
      state.score = Math.floor(state.distance) + state.bonus;
      state.over = 'escaped';
      state.flash = 0.9;
      state.flashColor = '#ffd94d';
      for (let i = 0; i < 40; i += 1) {
        spawnParticle(5, random() * FIELD.width, -10 - random() * 80, (random() - 0.5) * 60, 60 + random() * 90, 2.5, 5 + random() * 5, ['#ffd94d', '#e5534b', '#5d8a3a', '#e8a33c'][Math.floor(random() * 4)]);
      }
      events |= EVENT_ESCAPED;
      return events;
    }

    state.score = harmless ? 0 : Math.floor(state.distance) + state.bonus;
    return events;
  }

  reset();
  return { state, reset, step };
}
