// CLASH OF SPARKS — tuning numbers, characters and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = 2400;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;

// Four original fighters. speed is walk speed (px/s), power multiplies damage,
// reach multiplies attack range, jump is jump velocity.
export const CHARACTERS = [
  {
    id: 'ember', name: 'EMBER', title: 'The Kindled Fist',
    color: '#ff5a3c', dark: '#b32d17', accent: '#ffb347', skin: '#f2c09a',
    speed: 330, power: 1.0, reach: 1.0, jump: 980,
    blurb: 'Balanced brawler, honest fire.',
  },
  {
    id: 'volt', name: 'VOLT', title: 'The Storm Step',
    color: '#ffd23c', dark: '#a8840a', accent: '#fff3a3', skin: '#e8b98a',
    speed: 420, power: 0.85, reach: 0.9, jump: 1050,
    blurb: 'Fastest feet. Hits light, often.',
  },
  {
    id: 'terra', name: 'TERRA', title: 'The Mountain Guard',
    color: '#4caf6d', dark: '#256b3d', accent: '#b8e986', skin: '#c98f5f',
    speed: 260, power: 1.35, reach: 1.05, jump: 880,
    blurb: 'Slow, heavy, unstoppable.',
  },
  {
    id: 'frost', name: 'FROST', title: 'The Pale Reach',
    color: '#4fc3f7', dark: '#1565a8', accent: '#c8ecff', skin: '#eed3b3',
    speed: 310, power: 0.95, reach: 1.25, jump: 950,
    blurb: 'Long reach, cold patience.',
  },
];

export const MOVES = {
  punch:   { dmg: 6,  range: 78,  startup: 0.07, active: 0.08, recover: 0.13, knock: 140, stun: 0.22, meter: 8 },
  kick:    { dmg: 11, range: 102, startup: 0.13, active: 0.10, recover: 0.20, knock: 260, stun: 0.34, meter: 12 },
  special: { dmg: 18, range: 132, startup: 0.18, active: 0.12, recover: 0.30, knock: 420, stun: 0.50, meter: -50, cost: 50, dash: 520 },
};

export const PALETTE = {
  skyTop: '#1a1033', skyMid: '#4b2358', skyLow: '#c65a3c',
  sun: '#ffb347', mountainFar: '#3a2350', mountainNear: '#2a1838',
  ground: '#241a2e', floorLine: '#3d2b4d', panel: '#171221',
  text: '#f5efe6', muted: '#b9a8c9', gold: '#ffd23c',
  p1: '#ff5a3c', p2: '#4fc3f7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'clash-of-sparks.record';
