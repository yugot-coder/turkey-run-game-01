// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn with canvas vector shapes — no image files, no fonts from
// the network. Parallax farm scenery (sky, sun, clouds, hills, barn, fence, cornfield),
// the running turkey, the chasing farmer, the oven, the carving knives, the corn and the
// HUD. Text that holds a number is rebuilt only when the number changes.

import { FIELD, FONT, GOAL_DISTANCE, LIVES, PALETTE, STAGES } from './config.js';
import { hash01 } from './random.js';
import {
  KIND_CORN, KIND_FALLING_KNIFE, KIND_FEATHER, KIND_FENCE, KIND_KNIFE,
  KIND_LAUNDRY, KIND_OVEN, KIND_PUMPKIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const START_BUTTON = { x: 490, y: 486, width: 300, height: 64 };
/** The over screen's panel is 446 tall at y 137, so its button sits at y 473. */
export const RESTART_BUTTON = { x: 490, y: 473, width: 300, height: 64 };
export const MUTE_BUTTON = { x: 1232, y: 12, width: 36, height: 36 };

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distLabel = cachedLabel('');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const distEndLabel = cachedLabel('DISTANCE ');
  const fonts = new Map();
  let banner = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function outlinedText(value, x, y, size, color, outline, align) {
    context.font = font(size, 'bold');
    context.textAlign = align || 'center';
    context.textBaseline = 'alphabetic';
    context.lineWidth = Math.max(3, size / 9);
    context.strokeStyle = outline;
    context.lineJoin = 'round';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawButton(rect, label, hover) {
    context.fillStyle = hover ? '#ffb84d' : PALETTE.gold;
    roundRect(rect.x, rect.y, rect.width, rect.height, 14);
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = '#7a4a26';
    context.stroke();
    text(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 9, 26, '#4a2c12', 'center', 'bold');
  }

  // ---------- scenery ----------

  function drawSky(state) {
    const stage = state.stage;
    const top = PALETTE.sky[stage][0];
    const bottom = PALETTE.sky[stage][1];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun with rays.
    const sunX = 1120;
    const sunY = 96;
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 44, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255, 243, 196, 0.55)';
    context.lineWidth = 5;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      context.beginPath();
      context.moveTo(sunX + Math.cos(angle) * 54, sunY + Math.sin(angle) * 54);
      context.lineTo(sunX + Math.cos(angle) * 72, sunY + Math.sin(angle) * 72);
      context.stroke();
    }
    // Clouds drift at a tenth of the scroll.
    for (let i = 0; i < 5; i += 1) {
      const span = FIELD.width + 420;
      const cx = ((i * 317 + hash01(i + 40) * 260 - state.scrollX * 0.08) % span + span) % span - 210;
      const cy = 60 + hash01(i + 80) * 150;
      const s = 0.8 + hash01(i + 120) * 0.7;
      context.fillStyle = 'rgba(255, 250, 240, 0.85)';
      context.beginPath();
      context.ellipse(cx, cy, 62 * s, 20 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34 * s, cy + 6 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx - 38 * s, cy + 8 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(state) {
    const stage = state.stage;
    // Far hills.
    context.fillStyle = PALETTE.hillFar[stage];
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 20) {
      const worldX = x + state.scrollX * 0.18;
      context.lineTo(x, FIELD.groundY - 130 - Math.sin(worldX * 0.004) * 46 - Math.sin(worldX * 0.0013) * 30);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // Near hills with trees.
    context.fillStyle = PALETTE.hillNear[stage];
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 20) {
      const worldX = x + state.scrollX * 0.34;
      context.lineTo(x, FIELD.groundY - 62 - Math.sin(worldX * 0.006 + 2) * 26);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // Trees on the near hill.
    const spacing = 190;
    const offset = state.scrollX * 0.34;
    const first = Math.floor(offset / spacing) - 1;
    for (let i = first; i < first + 10; i += 1) {
      const x = i * spacing - offset + hash01(i + 7) * 60;
      const baseY = FIELD.groundY - 62 - Math.sin((x + offset) * 0.006 + 2) * 26;
      const h = 52 + hash01(i + 21) * 30;
      context.fillStyle = '#6b4a2a';
      context.fillRect(x - 4, baseY - h * 0.45, 8, h * 0.45);
      context.fillStyle = PALETTE.tree[stage];
      context.beginPath();
      context.arc(x, baseY - h * 0.62, h * 0.42, 0, Math.PI * 2);
      context.arc(x - h * 0.3, baseY - h * 0.42, h * 0.3, 0, Math.PI * 2);
      context.arc(x + h * 0.3, baseY - h * 0.42, h * 0.3, 0, Math.PI * 2);
      context.fill();
    }
    // The farmhouse barn, once per parallax loop, only in the kitchen yard.
    if (stage === 2) {
      const span = 1500;
      const bx = ((900 - state.scrollX * 0.34) % span + span) % span - 150;
      const by = FIELD.groundY - 40;
      context.fillStyle = PALETTE.barn[stage];
      context.fillRect(bx, by - 110, 190, 110);
      context.beginPath();
      context.moveTo(bx - 14, by - 110);
      context.lineTo(bx + 95, by - 172);
      context.lineTo(bx + 204, by - 110);
      context.closePath();
      context.fillStyle = '#5d3a2e';
      context.fill();
      context.fillStyle = '#ffd94d';
      context.fillRect(bx + 28, by - 78, 26, 26);
      context.fillRect(bx + 136, by - 78, 26, 26);
      context.fillStyle = '#3a2a1e';
      context.fillRect(bx + 78, by - 64, 34, 64);
    }
  }

  function drawFence(state) {
    const spacing = 92;
    const offset = state.scrollX * 0.6;
    const first = Math.floor(offset / spacing) - 1;
    context.fillStyle = PALETTE.fence;
    const railY1 = FIELD.groundY - 46;
    const railY2 = FIELD.groundY - 24;
    context.fillRect(0, railY1, FIELD.width, 6);
    context.fillRect(0, railY2, FIELD.width, 6);
    for (let i = first; i < first + 16; i += 1) {
      const x = i * spacing - offset;
      context.fillRect(x, FIELD.groundY - 62, 10, 62);
    }
  }

  function drawCornfield(state) {
    if (state.stage !== 1) return;
    const spacing = 58;
    const offset = state.scrollX * 0.85;
    const first = Math.floor(offset / spacing) - 1;
    for (let i = first; i < first + 25; i += 1) {
      const x = i * spacing - offset + hash01(i + 300) * 22;
      const h = 96 + hash01(i + 340) * 60;
      const lean = Math.sin(state.elapsed * 1.4 + i) * 4;
      context.strokeStyle = '#8a6d2f';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(x, FIELD.groundY);
      context.quadraticCurveTo(x + lean, FIELD.groundY - h * 0.6, x + lean * 2, FIELD.groundY - h);
      context.stroke();
      context.fillStyle = PALETTE.cornStalk;
      context.beginPath();
      context.ellipse(x + lean * 2, FIELD.groundY - h * 0.72, 9, 22, 0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5d8a3a';
      context.beginPath();
      context.ellipse(x - 12, FIELD.groundY - h * 0.5, 14, 5, -0.5, 0, Math.PI * 2);
      context.ellipse(x + 12, FIELD.groundY - h * 0.62, 14, 5, 0.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(state) {
    const stage = state.stage;
    context.fillStyle = PALETTE.ground[stage];
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundDark[stage];
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Grass tufts and pebbles, seeded by ground index so they scroll with the world.
    const spacing = 46;
    const offset = state.scrollX;
    const first = Math.floor(offset / spacing) - 1;
    for (let i = first; i < first + 30; i += 1) {
      const x = i * spacing - offset + hash01(i + 500) * 26;
      const r = hash01(i + 520);
      if (r < 0.55) {
        context.strokeStyle = PALETTE.grass[stage];
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(x, FIELD.groundY + 16);
        context.lineTo(x - 4, FIELD.groundY + 4);
        context.moveTo(x + 4, FIELD.groundY + 16);
        context.lineTo(x + 5, FIELD.groundY + 3);
        context.moveTo(x + 8, FIELD.groundY + 16);
        context.lineTo(x + 12, FIELD.groundY + 6);
        context.stroke();
      } else if (r < 0.8) {
        context.fillStyle = 'rgba(0, 0, 0, 0.18)';
        context.beginPath();
        context.ellipse(x, FIELD.groundY + 58 + hash01(i + 540) * 30, 9, 4, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        // A fallen autumn leaf lying on the dirt.
        context.fillStyle = ['#e8a33c', '#d2691e', '#c96a2e'][Math.floor(hash01(i + 560) * 3)];
        context.beginPath();
        context.ellipse(x, FIELD.groundY + 40 + hash01(i + 580) * 46, 8, 4, hash01(i + 600) * 3, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  // ---------- things in the world ----------

  function drawOven(item) {
    const x = item.x;
    const y = item.y;
    // Chimney.
    context.fillStyle = '#2c2c34';
    context.fillRect(x + item.width * 0.62, y - 26, 22, 30);
    // Body.
    context.fillStyle = PALETTE.oven;
    roundRect(x, y, item.width, item.height, 8);
    context.fill();
    context.strokeStyle = '#1e1e24';
    context.lineWidth = 3;
    context.stroke();
    // Glowing door window: the dinner is already cooking in there.
    context.fillStyle = PALETTE.ovenGlow;
    roundRect(x + 14, y + 34, item.width - 28, 44, 6);
    context.fill();
    context.fillStyle = 'rgba(255, 220, 120, 0.85)';
    context.beginPath();
    context.moveTo(x + 26, y + 70);
    context.quadraticCurveTo(x + 34, y + 44, x + 44, y + 66);
    context.quadraticCurveTo(x + 54, y + 46, x + 66, y + 70);
    context.closePath();
    context.fill();
    // Door handle and knobs.
    context.fillStyle = '#c9ced6';
    context.fillRect(x + 14, y + 20, item.width - 28, 6);
    context.beginPath();
    context.arc(x + 24, y + 92, 4, 0, Math.PI * 2);
    context.arc(x + item.width - 24, y + 92, 4, 0, Math.PI * 2);
    context.fill();
    // Heat shimmer: three wavy lines above the oven.
    context.strokeStyle = 'rgba(255, 122, 46, 0.7)';
    context.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const wx = x + 22 + i * 26;
      context.beginPath();
      context.moveTo(wx, y - 8);
      context.quadraticCurveTo(wx + 6, y - 18, wx, y - 28);
      context.stroke();
    }
  }

  function drawFenceHazard(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y, 10, item.height);
    context.fillRect(item.x + item.width - 10, item.y, 10, item.height);
    context.fillRect(item.x - 4, item.y + 14, item.width + 8, 9);
    context.fillRect(item.x - 4, item.y + 40, item.width + 8, 9);
    context.fillStyle = '#a8763e';
    context.beginPath();
    context.moveTo(item.x, item.y);
    context.lineTo(item.x + 10, item.y - 8);
    context.lineTo(item.x + 10, item.y);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(item.x + item.width - 10, item.y);
    context.lineTo(item.x + item.width, item.y - 8);
    context.lineTo(item.x + item.width, item.y);
    context.closePath();
    context.fill();
  }

  function drawKnife(item, falling) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(falling ? 0 : item.rot || -0.4);
    // Handle.
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(-9, -item.height / 2, 18, item.height * 0.34, 6);
    context.fill();
    // Blade, point down.
    const bladeTop = -item.height / 2 + item.height * 0.32;
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-13, bladeTop);
    context.lineTo(13, bladeTop);
    context.lineTo(0, item.height / 2);
    context.closePath();
    context.fill();
    // Glint.
    context.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-5, bladeTop + 6);
    context.lineTo(2, item.height / 2 - 12);
    context.stroke();
    context.restore();
    if (falling) {
      // The shadow on the ground warns where it will land.
      context.fillStyle = 'rgba(0, 0, 0, 0.3)';
      context.beginPath();
      context.ellipse(item.x + item.width / 2, FIELD.groundY + 8, item.width * 0.7, 6, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawLaundry(item) {
    const x = item.x;
    const top = item.y;
    // Poles.
    context.fillStyle = '#6b4a2a';
    context.fillRect(x, top, 8, item.height);
    context.fillRect(x + item.width - 8, top, 8, item.height);
    // Sagging line.
    context.strokeStyle = '#e8d8c8';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 4, top + 8);
    context.quadraticCurveTo(x + item.width / 2, top + 34, x + item.width - 4, top + 8);
    context.stroke();
    // Hanging pots and a shirt: the low-hanging danger you must slide under.
    const hangY = top + 22;
    context.fillStyle = '#8a8f96';
    context.beginPath();
    context.arc(x + 26, hangY + 34, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#5d6167';
    context.fillRect(x + 20, hangY + 12, 12, 12);
    context.fillStyle = '#c0392b';
    context.beginPath();
    context.arc(x + 62, hangY + 36, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8e8e8';
    context.beginPath();
    context.moveTo(x + 88, hangY + 10);
    context.lineTo(x + 108, hangY + 10);
    context.lineTo(x + 104, hangY + 52);
    context.lineTo(x + 92, hangY + 52);
    context.closePath();
    context.fill();
  }

  function drawPumpkin(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.rot || 0);
    context.fillStyle = '#e07b1f';
    context.beginPath();
    context.ellipse(0, 0, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b85c10';
    context.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.ellipse(i * 9, 0, 9, item.height / 2 - 3, 0, 0, Math.PI * 2);
      context.stroke();
    }
    // A grumpy carved face, rolling at you.
    context.fillStyle = '#3a1c08';
    context.beginPath();
    context.moveTo(-14, -8);
    context.lineTo(-6, -2);
    context.lineTo(-14, 2);
    context.closePath();
    context.moveTo(14, -8);
    context.lineTo(6, -2);
    context.lineTo(14, 2);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-12, 10);
    context.lineTo(12, 10);
    context.lineTo(0, 18);
    context.closePath();
    context.fill();
    context.restore();
    context.fillStyle = '#5d8a3a';
    context.fillRect(cx - 3, cy - item.height / 2 - 8, 6, 10);
  }

  function drawCorn(item, time) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const bob = Math.sin(time * 5 + item.bob) * 2;
    context.save();
    context.translate(cx, cy + bob);
    context.rotate(Math.sin(time * 3 + item.bob) * 0.12);
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(0, 0, 11, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#d9a92e';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(i * 5, -12);
      context.lineTo(i * 5, 12);
      context.stroke();
    }
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(-9, 6);
    context.quadraticCurveTo(-16, 18, -6, 20);
    context.lineTo(-2, 10);
    context.closePath();
    context.moveTo(9, 6);
    context.quadraticCurveTo(16, 18, 6, 20);
    context.lineTo(2, 10);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawFeatherPickup(item, time) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(time * 4 + item.bob) * 4;
    const glow = 0.5 + Math.sin(time * 6) * 0.3;
    context.save();
    context.translate(cx, cy);
    context.rotate(-0.5 + Math.sin(time * 2 + item.bob) * 0.2);
    context.fillStyle = `rgba(255, 217, 77, ${0.25 + glow * 0.3})`;
    context.beginPath();
    context.arc(0, 0, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.featherGold;
    context.beginPath();
    context.ellipse(0, 0, 8, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b8860b';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -16);
    context.lineTo(0, 18);
    context.stroke();
    context.restore();
  }

  // ---------- the turkey and the farmer ----------

  function drawTurkey(state) {
    const t = state.turkey;
    const cx = t.x + 29;
    const ground = FIELD.groundY;
    const sliding = t.sliding;
    const airborne = !t.onGround;
    const blink = t.invulnerable > 0 && Math.floor(t.invulnerable * 10) % 2 === 0;
    if (blink) return;
    context.save();
    if (sliding) {
      context.translate(cx, ground - 15);
      // Stretched low body.
      context.fillStyle = PALETTE.turkeyBody;
      context.beginPath();
      context.ellipse(0, 0, 34, 13, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.turkeyDark;
      context.beginPath();
      context.ellipse(-6, 4, 24, 8, 0, 0, Math.PI * 2);
      context.fill();
      // Head low, beak forward.
      context.fillStyle = PALETTE.turkeyHead;
      context.beginPath();
      context.arc(30, -8, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.turkeyBeak;
      context.beginPath();
      context.moveTo(38, -10);
      context.lineTo(50, -6);
      context.lineTo(38, -2);
      context.closePath();
      context.fill();
      context.fillStyle = '#1c1410';
      context.beginPath();
      context.arc(32, -11, 2.4, 0, Math.PI * 2);
      context.fill();
      // Tail feathers trailing.
      for (let i = 0; i < 3; i += 1) {
        context.fillStyle = PALETTE.turkeyTail[i];
        context.beginPath();
        context.ellipse(-30 - i * 7, -4 + i * 3, 12, 5, -0.4, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      return;
    }
    const bob = airborne ? 0 : Math.sin(t.runPhase * 2) * 2;
    const legSwing = airborne ? 0.5 : Math.sin(t.runPhase * 2);
    context.translate(cx, ground - 62 + bob);
    // Legs.
    context.strokeStyle = '#f2a541';
    context.lineWidth = 5;
    context.lineCap = 'round';
    const legA = legSwing * 14;
    const legB = -legSwing * 14;
    context.beginPath();
    context.moveTo(-6, 34);
    context.lineTo(-6 + legA, 60);
    context.moveTo(8, 34);
    context.lineTo(8 + legB, 60);
    context.stroke();
    // Tail fan, swaying with the run.
    const sway = Math.sin(t.runPhase * 2) * 0.08;
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42 + sway;
      context.fillStyle = PALETTE.turkeyTail[i];
      context.save();
      context.translate(-16, 6);
      context.rotate(angle + Math.PI / 2);
      context.beginPath();
      context.ellipse(0, -22, 9, 24, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, 18, 26, 30, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 220, 170, 0.25)';
    context.beginPath();
    context.ellipse(6, 12, 14, 20, 0.2, 0, Math.PI * 2);
    context.fill();
    // Wing: flaps hard while airborne, tucked while running.
    const flap = airborne ? Math.sin(state.elapsed * 26) * 0.9 - 0.4 : Math.sin(t.runPhase * 2) * 0.12;
    context.save();
    context.translate(-4, 8);
    context.rotate(flap);
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-6, 8, 15, 9, -0.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Head, beak, wattle, eye.
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(16, -22, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(26, -24);
    context.lineTo(40, -19);
    context.lineTo(26, -15);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(24, -10, 4, 7, 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1c1410';
    context.beginPath();
    context.arc(20, -25, 2.6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(21, -26, 1, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawFarmer(state) {
    const t = state.turkey;
    const gap = state.farmerGap;
    const fx = t.x - gap - 30;
    if (fx < -140) return;
    const ground = FIELD.groundY;
    const phase = state.farmerPhase;
    const close = gap < 120;
    const legSwing = Math.sin(phase * 2);
    context.save();
    context.translate(fx, ground);
    // Legs: overalls, pumping.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-8, -46);
    context.lineTo(-8 + legSwing * 18, 0);
    context.moveTo(8, -46);
    context.lineTo(8 - legSwing * 18, 0);
    context.stroke();
    // Body: red shirt, blue overalls.
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(-20, -96, 40, 56, 10);
    context.fill();
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(-16, -62, 32, 22);
    context.fillStyle = '#ffd94d';
    context.fillRect(-14, -58, 6, 6);
    context.fillRect(8, -58, 6, 6);
    // Arms: one pumping, one holding the net out when close.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(-16, -86);
    context.lineTo(-30, -62 + legSwing * 10);
    context.stroke();
    if (close) {
      context.beginPath();
      context.moveTo(16, -86);
      context.lineTo(44, -78);
      context.stroke();
      // The net, reaching for the turkey.
      context.strokeStyle = '#8a6d2f';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(44, -78);
      context.lineTo(66, -84);
      context.stroke();
      context.strokeStyle = 'rgba(232, 216, 200, 0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(78, -86, 18, 14, 0, 0, Math.PI * 2);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(16, -86);
      context.lineTo(32, -62 - legSwing * 10);
      context.stroke();
      // Net carried on the back.
      context.strokeStyle = '#8a6d2f';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-6, -96);
      context.lineTo(18, -112);
      context.stroke();
      context.strokeStyle = 'rgba(232, 216, 200, 0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(28, -116, 14, 11, 0.4, 0, Math.PI * 2);
      context.stroke();
    }
    // Head: beard, angry brows, straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(0, -108, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8e8e8';
    context.beginPath();
    context.arc(2, -96, 11, 0, Math.PI);
    context.fill();
    context.fillStyle = '#1c1410';
    context.beginPath();
    context.arc(7, -110, 2.4, 0, Math.PI * 2);
    context.fill();
    // Angry brow.
    context.strokeStyle = '#1c1410';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(2, -116);
    context.lineTo(12, -112);
    context.stroke();
    // Straw hat.
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(0, -120, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(0, -120, 13, Math.PI, 0);
    context.fill();
    context.fillStyle = '#c0392b';
    context.fillRect(-13, -124, 26, 4);
    // Shout lines when the farmer is closing in.
    if (close) {
      context.fillStyle = '#fff';
      context.font = font(16, 'bold');
      context.textAlign = 'left';
      context.fillText('COME BACK HERE!', 24, -136);
    }
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.max);
      if (p.kind === 0) {
        context.fillStyle = `rgba(201, 168, 120, ${alpha * 0.7})`;
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === 1) {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.rot);
        context.fillStyle = p.color;
        context.globalAlpha = alpha;
        context.beginPath();
        context.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
        context.globalAlpha = 1;
      } else if (p.kind === 3) {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.rot);
        context.fillStyle = p.color;
        context.globalAlpha = alpha;
        context.beginPath();
        context.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
        context.globalAlpha = 1;
      } else if (p.kind === 4) {
        context.fillStyle = `rgba(184, 176, 168, ${alpha * 0.55})`;
        context.beginPath();
        context.arc(p.x, p.y, p.size * (2 - alpha), 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === 5) {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.rot);
        context.fillStyle = p.color;
        context.globalAlpha = alpha;
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        context.restore();
        context.globalAlpha = 1;
      } else {
        context.fillStyle = p.color;
        context.globalAlpha = alpha;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 1;
      }
    }
  }

  // ---------- HUD and panels ----------

  function drawHeart(x, y, size, filled) {
    context.save();
    context.translate(x, y);
    context.scale(size / 20, size / 20);
    context.fillStyle = filled ? '#e5534b' : 'rgba(255, 255, 255, 0.25)';
    context.beginPath();
    context.moveTo(0, 6);
    context.bezierCurveTo(-12, -6, -6, -14, 0, -7);
    context.bezierCurveTo(6, -14, 12, -6, 0, 6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawMuteButton(muted, hover) {
    const b = MUTE_BUTTON;
    context.fillStyle = hover ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.35)';
    roundRect(b.x, b.y, b.width, b.height, 8);
    context.fill();
    context.fillStyle = '#fff6e8';
    context.beginPath();
    context.moveTo(b.x + 7, b.y + 14);
    context.lineTo(b.x + 13, b.y + 14);
    context.lineTo(b.x + 18, b.y + 8);
    context.lineTo(b.x + 18, b.y + 28);
    context.lineTo(b.x + 13, b.y + 22);
    context.lineTo(b.x + 7, b.y + 22);
    context.closePath();
    context.fill();
    if (muted) {
      context.strokeStyle = '#ff5a4b';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(b.x + 21, b.y + 11);
      context.lineTo(b.x + 30, b.y + 25);
      context.moveTo(b.x + 30, b.y + 11);
      context.lineTo(b.x + 21, b.y + 25);
      context.stroke();
    } else {
      context.strokeStyle = '#fff6e8';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(b.x + 20, b.y + 18, 6, -0.9, 0.9);
      context.arc(b.x + 20, b.y + 18, 10, -0.9, 0.9);
      context.stroke();
    }
  }

  function drawHud(state, muted, hoverMute) {
    // Top bar: a translucent strip so the HUD reads over any sky.
    context.fillStyle = 'rgba(20, 12, 8, 0.42)';
    context.fillRect(0, 0, FIELD.width, 64);
    text(scoreLabel(state.score), 24, 42, 30, PALETTE.text, 'left', 'bold');
    // Stage + distance progress to the forest.
    const stage = STAGES[state.stage];
    text(stage.name, FIELD.width / 2, 26, 17, PALETTE.muted, 'center', 'bold');
    const barX = FIELD.width / 2 - 210;
    const barY = 34;
    const barW = 420;
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(barX, barY, barW, 16, 8);
    context.fill();
    const progress = Math.min(1, state.distance / GOAL_DISTANCE);
    context.fillStyle = '#5d8a3a';
    roundRect(barX + 2, barY + 2, Math.max(12, (barW - 4) * progress), 12, 6);
    context.fill();
    // Turkey marker on the bar, forest flag at the end.
    const markerX = barX + 4 + (barW - 8) * progress;
    context.fillStyle = '#e8a33c';
    context.beginPath();
    context.arc(markerX, barY + 8, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#5d8a3a';
    context.fillRect(barX + barW - 4, barY - 10, 3, 26);
    context.beginPath();
    context.moveTo(barX + barW - 1, barY - 10);
    context.lineTo(barX + barW + 14, barY - 5);
    context.lineTo(barX + barW - 1, barY);
    context.closePath();
    context.fill();
    text(distLabel(Math.floor(state.distance)) + ' m / ' + GOAL_DISTANCE + ' m', FIELD.width / 2, 66, 15, PALETTE.text, 'center');
    // Lives as hearts, then the mute button.
    const firstHeart = FIELD.width - 24 - 36 - LIVES * 26;
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(firstHeart + i * 26 + 10, 34, 20, i < state.lives);
    }
    drawMuteButton(muted, hoverMute);
    // Farmer danger bar along the bottom.
    const danger = 1 - state.farmerGap / 280;
    const dBarX = FIELD.width / 2 - 150;
    const dBarY = FIELD.height - 26;
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(dBarX, dBarY, 300, 12, 6);
    context.fill();
    context.fillStyle = danger > 0.65 ? PALETTE.danger : '#e8a33c';
    if (danger > 0.02) {
      roundRect(dBarX + 2, dBarY + 2, Math.max(8, 296 * danger), 8, 4);
      context.fill();
    }
    const warn = state.farmerGap < 120;
    text('FARMER', dBarX - 10, dBarY + 11, 15, warn ? PALETTE.danger : PALETTE.text, 'right', 'bold');
    if (warn) {
      const pulse = 0.6 + Math.sin(state.elapsed * 10) * 0.4;
      context.fillStyle = `rgba(255, 90, 75, ${pulse})`;
      context.font = font(15, 'bold');
      context.textAlign = 'left';
      context.fillText("HE'S CATCHING UP!", dBarX + 310, dBarY + 11);
    }
    // Stage banner, when one was just announced.
    if (banner && state.elapsed < banner.until) {
      const alpha = Math.min(1, (banner.until - state.elapsed) * 1.5);
      context.globalAlpha = alpha;
      outlinedText(banner.text, FIELD.width / 2, 150, 40, '#fff6e8', 'rgba(28, 18, 12, 0.9)');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, button, hoverButton) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom + (button ? 84 : 0);
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    outlinedText(title, FIELD.width / 2, y + 74, 46, '#fff6e8', 'rgba(28, 18, 12, 0.9)');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    if (button) {
      const rect = { x: button.x, y: button.y, width: button.width, height: button.height };
      drawButton(rect, button.label, hoverButton);
    }
    text(prompt, FIELD.width / 2, y + height - 22, 20, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming. Farmer Gus wants you for dinner.',
    'Run 1200 m through the farm to the forest — jump the oven,',
    'dodge the carving knives, slide under the laundry line.',
    '',
    'SPACE / ↑  jump (twice = wing flap)      ↓  slide      ← →  sidestep',
    'P pause      M sound      Click the buttons or press SPACE',
  ];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, options) {
    const opts = options || {};
    const muted = !!opts.muted;
    const mouse = opts.mouse || { x: -1, y: -1 };
    const hoverStart = mouse.x >= START_BUTTON.x && mouse.x <= START_BUTTON.x + START_BUTTON.width
      && mouse.y >= START_BUTTON.y && mouse.y <= START_BUTTON.y + START_BUTTON.height;
    const hoverRestart = mouse.x >= RESTART_BUTTON.x && mouse.x <= RESTART_BUTTON.x + RESTART_BUTTON.width
      && mouse.y >= RESTART_BUTTON.y && mouse.y <= RESTART_BUTTON.y + RESTART_BUTTON.height;
    const hoverMute = mouse.x >= MUTE_BUTTON.x && mouse.x <= MUTE_BUTTON.x + MUTE_BUTTON.width
      && mouse.y >= MUTE_BUTTON.y && mouse.y <= MUTE_BUTTON.y + MUTE_BUTTON.height;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(state.elapsed * 71) * state.shake * 0.6 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.elapsed * 83) * state.shake * 0.6 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    drawSky(state);
    drawHills(state);
    drawFence(state);
    drawCornfield(state);
    drawGround(state);

    // World objects, back to front.
    for (const item of state.pickups) {
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item, state.elapsed);
      else drawFeatherPickup(item, state.elapsed);
    }
    for (const item of state.hazards) {
      if (!item.active) continue;
      if (item.kind === KIND_OVEN) drawOven(item);
      else if (item.kind === KIND_FENCE) drawFenceHazard(item);
      else if (item.kind === KIND_KNIFE) drawKnife(item, false);
      else if (item.kind === KIND_LAUNDRY) drawLaundry(item);
      else if (item.kind === KIND_PUMPKIN) drawPumpkin(item);
      else if (item.kind === KIND_FALLING_KNIFE) drawKnife(item, true);
    }
    drawFarmer(state);
    drawTurkey(state);
    drawParticles(state);

    // Hit / escape flash.
    if (state.flash > 0) {
      context.fillStyle = state.flashColor;
      context.globalAlpha = state.flash * 0.35;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.globalAlpha = 1;
    }

    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(20, 10, 6, 0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      outlinedText('GOBBLE DASH', FIELD.width / 2, 128, 84, '#ffd94d', 'rgba(60, 20, 0, 0.95)');
      outlinedText('THE GREAT TURKEY ESCAPE', FIELD.width / 2, 168, 28, '#fff6e8', 'rgba(60, 20, 0, 0.9)');
      const lines = TITLE_LINES.slice();
      lines[3] = best > 0 ? bestLabel(best) : 'No escape yet — be the first turkey to make it!';
      // Panel under the title: instructions + start button.
      const panelH = 150 + lines.length * 34 + 76 + 84;
      const px = (FIELD.width - PANEL.width) / 2;
      const py = 196;
      context.fillStyle = PALETTE.panel;
      roundRect(px, py, PANEL.width, panelH, 18);
      context.fill();
      context.lineWidth = 3;
      context.strokeStyle = PALETTE.panelEdge;
      context.stroke();
      for (let i = 0; i < lines.length; i += 1) {
        text(lines[i], FIELD.width / 2, py + 44 + i * 34, 20, i === 3 ? PALETTE.gold : PALETTE.muted, 'center');
      }
      drawButton(START_BUTTON, '▶  START RUNNING', hoverStart);
      text('or press SPACE', FIELD.width / 2, py + panelH - 18, 18, PALETTE.gold, 'center');
      drawMuteButton(muted, hoverMute);
      return;
    }

    drawHud(state, muted, hoverMute);

    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(20, 10, 6, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('PAUSED', ['The knives will wait for you.', 'Farmer Gus will not.'], 'Press P to keep running', null, false);
    } else if (screen === SCREEN_OVER) {
      context.fillStyle = state.over === 'escaped' ? 'rgba(20, 40, 10, 0.45)' : 'rgba(40, 8, 4, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      if (state.over === 'escaped') {
        drawPanel('YOU ESCAPED!', [
          finalLabel(state.score),
          distEndLabel(Math.floor(state.distance)) + ' m — the forest at last!',
          bestLabel(best),
          'Farmer Gus is still looking in the cornfield.',
        ], 'Press SPACE or click to run again', { label: '↻  RUN AGAIN', x: RESTART_BUTTON.x, y: RESTART_BUTTON.y, width: RESTART_BUTTON.width, height: RESTART_BUTTON.height }, hoverRestart);
      } else {
        drawPanel('CAUGHT FOR DINNER!', [
          finalLabel(state.score),
          distEndLabel(Math.floor(state.distance)) + ' m before the oven got you.',
          bestLabel(best),
          'Farmer Gus is already preheating the oven…',
        ], 'Press SPACE or click to run again', { label: '↻  RUN AGAIN', x: RESTART_BUTTON.x, y: RESTART_BUTTON.y, width: RESTART_BUTTON.width, height: RESTART_BUTTON.height }, hoverRestart);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Canvas device pixels -> playfield coordinates, for button hit tests. */
    toField(px, py) {
      return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
    },
    /** Show a big stage banner until the world's elapsed time passes `until`. */
    showBanner(text, until) {
      banner = { text, until };
    },
  };
}
