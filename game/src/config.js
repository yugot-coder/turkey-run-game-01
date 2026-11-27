// Gobble Dash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. A side-view runner: the turkey stays near
// the left third of the screen while the farm scrolls past it.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many metres the turkey must cover to reach the forest and escape. */
export const GOAL_DISTANCE = 1200;
/** World pixels per metre of distance. */
export const PIXELS_PER_METRE = 30;

export const TURKEY = {
  /** Horizontal band the turkey may move in (left/right keys). */
  minX: 110,
  maxX: 560,
  homeX: 280,
  width: 58,
  height: 62,
  slideWidth: 68,
  slideHeight: 30,
  moveSpeed: 430,
  jumpVelocity: -1050,
  doubleJumpVelocity: -880,
  gravity: 2600,
  invulnerable: 1.4,
  stumble: 0.6,
};

export const FARMER = {
  startGap: 230,
  maxGap: 280,
  catchGap: 52,
  /** Gap lost on every stumble. */
  hitPenalty: 82,
  /** Gap regained per second of clean running. */
  recoverPerSecond: 11,
  cornBonus: 2,
};

export const LIVES = 3;

export const SPEED = {
  base: 365,
  /** Extra scroll speed at the goal distance. */
  bonusAtGoal: 275,
  stumbleFactor: 0.55,
};

export const SPAWN = {
  /** Gap in world pixels between hazards; shrinks as the run gets faster. */
  minGap: 430,
  maxGap: 700,
  gapShrinkPerMetre: 0.16,
  minGapFloor: 300,
  cornChance: 0.55,
  featherChance: 0.16,
  cornArcChance: 0.4,
};

export const HAZARD = {
  oven: { width: 96, height: 118 },
  fence: { width: 76, height: 72 },
  knife: { width: 54, height: 58 },
  /** The laundry line hangs low: only a slide passes under it (taller than a jump's apex). */
  laundry: { width: 118, height: 230, bottomClearance: 34 },
  pumpkin: { width: 58, height: 56, extraSpeed: 130 },
  fallingKnife: { width: 46, height: 96, fallSpeed: 900 },
};

export const SCORE = {
  corn: 10,
  feather: 50,
  streakBonus: 25,
  streakEvery: 5,
};

/** Seconds of play per stage; stages change the scenery and the hazard mix. */
export const STAGES = [
  { name: 'FARMYARD', until: 400 },
  { name: 'CORNFIELD', until: 800 },
  { name: 'KITCHEN YARD', until: GOAL_DISTANCE },
];

export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#1c1410',
  // Sky gradients per stage: [top, horizon].
  sky: [
    ['#ff9e4f', '#ffd9a0'],
    ['#f7b733', '#ffe9a8'],
    ['#7b4b94', '#ff8e5e'],
  ],
  sun: '#fff3c4',
  hillFar: ['#b7793f', '#c98f4e', '#8a5a7a'],
  hillNear: ['#8a5a2b', '#a8763e', '#5d3a5e'],
  tree: ['#5d7a2e', '#6b8f33', '#3d4a2e'],
  barn: ['#a8442e', '#b05236', '#6e2f4e'],
  fence: '#7a4a26',
  cornStalk: '#c9a227',
  ground: ['#c98f4e', '#d9a860', '#7a5a4a'],
  groundDark: ['#a8763e', '#b98a4e', '#5d4438'],
  grass: ['#7a9a3a', '#8fae4a', '#4a6e3a'],
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a2e', '#8a4a1e'],
  turkeyHead: '#e8d8c8',
  turkeyBeak: '#f2a541',
  wattle: '#e5534b',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5fa3',
  farmerSkin: '#e8b88a',
  farmerHat: '#e8c96a',
  oven: '#3a3a42',
  ovenGlow: '#ff7a2e',
  knifeBlade: '#d7dce3',
  knifeHandle: '#7a4a26',
  corn: '#f2c94c',
  cornHusk: '#5d8a3a',
  featherGold: '#ffd94d',
  panel: 'rgba(28, 18, 12, 0.92)',
  panelEdge: '#e8a33c',
  text: '#fff6e8',
  muted: '#d8c4a8',
  danger: '#ff5a4b',
  gold: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
