// Ember Clash: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds per round; the round ends early on a KO. */
export const ROUND_SECONDS = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2100;
export const WALK_SPEED = 300;
export const DASH_SPEED = 780;
export const DASH_TIME = 0.16;
export const JUMP_SPEED = 820;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;

/** Fighter bodies: width is the shoulder width used for body collision. */
export const FIGHTER = {
  width: 62,
  standHeight: 148,
  crouchHeight: 98,
  jumpHeight: 148,
};

/**
 * One attack's numbers. startup/active/recovery are seconds; reach is the distance from the
 * attacker's centre at which a standing opponent is hit; damage is health lost on a clean
 * hit; chip is the health lost through a block; push is the knockback speed.
 */
export const ATTACKS = {
  light: { startup: 0.07, active: 0.08, recovery: 0.13, reach: 92, damage: 6, chip: 0, push: 140, hitStun: 0.26, blockStun: 0.16, meterGain: 7 },
  heavy: { startup: 0.15, active: 0.10, recovery: 0.26, reach: 118, damage: 12, chip: 2, push: 300, hitStun: 0.42, blockStun: 0.24, meterGain: 11 },
  special: { startup: 0.20, active: 0.05, recovery: 0.30, reach: 0, damage: 13, chip: 3, push: 220, hitStun: 0.40, blockStun: 0.22, meterGain: 0, meterCost: 30, projectileSpeed: 560 },
};

export const FIGHTERS = [
  {
    name: 'Ash',
    title: 'Ember of the North Gate',
    body: '#c93b2e',
    trim: '#ff9a3c',
    skin: '#f0c297',
    pants: '#3a2a26',
    accent: '#ffb03c',
  },
  {
    name: 'Tide',
    title: 'Warden of the Still Water',
    body: '#1f7a8c',
    trim: '#7de3d0',
    skin: '#d9a06b',
    pants: '#1d2f3a',
    accent: '#7de3d0',
  },
];

export const PALETTE = {
  backdrop: '#0d0a14',
  skyTop: '#2b1a4a',
  skyMid: '#7a2d4d',
  skyLow: '#e2603c',
  sun: '#ffb03c',
  skylineFar: '#3a2350',
  skylineNear: '#241633',
  ground: '#4a3226',
  groundTop: '#6b4a34',
  plank: '#3c2a20',
  torch: '#ff9a3c',
  panel: '#171223',
  panelEdge: '#ff9a3c',
  text: '#f5ead9',
  muted: '#b9a58f',
  healthBack: '#2a1a20',
  healthLow: '#ff3b30',
  healthMid: '#ffb03c',
  healthFull: '#7de36b',
  meter: '#57b6ff',
  meterFull: '#ffe14d',
  timer: '#f5ead9',
  banner: '#ffe14d',
  ko: '#ff3b30',
  spark: '#ffe14d',
  dust: '#c9b18c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
