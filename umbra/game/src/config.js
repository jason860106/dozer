// config.js — every tunable number and colour the game runs on, in one place.

export const TILE = 48;                 // px of one level tile at draw scale 1
export const VIEW_W = 1280;             // logical canvas width
export const VIEW_H = 720;              // logical canvas height

// Movement (px/s at scale 1)
export const PLAYER_SPEED = 176;
export const SNEAK_SPEED = 96;
export const GUARD_PATROL_SPEED = 82;
export const GUARD_SUSPECT_SPEED = 105;
export const GUARD_CHASE_SPEED = 148;
export const PLAYER_RADIUS = 13;
export const GUARD_RADIUS = 14;
export const CATCH_DISTANCE = 26;       // px: guard this close to the player catches them

// Vision cones (radians / px)
export const CONE_HALF_ANGLE = Math.PI / 5;   // 36°: a 72° cone
export const CONE_RANGE = 5.4 * TILE;         // px
export const SHADOW_REVEAL_RANGE = 1.3 * TILE; // guards this close see through shadow

// Detection meter (0..1)
export const DETECT_FILL_RATE = 1.35;   // per second at point-blank range
export const DETECT_DECAY_RATE = 0.55;  // per second out of sight
export const SUSPECT_THRESHOLD = 0.35;  // meter above this: guard investigates
export const CHASE_THRESHOLD = 1.0;     // meter full: guard chases
export const LOSE_SIGHT_TIMEOUT = 3.5;  // s without line of sight before a chase cools

// Colours — noir palette: cold darks, warm guards, one cyan hero
export const COLORS = {
  bg: '#07090e',
  floor: '#12161f',
  floorAlt: '#141926',
  grid: '#1b2130',
  wall: '#2a3448',
  wallTop: '#46557a',
  shadow: '#0a0d14',
  exit: '#3ddc84',
  exitGlow: 'rgba(61,220,132,0.25)',
  player: '#4cc9f0',
  playerDark: '#2a7fa3',
  guardPatrol: '#f4a83d',
  guardSuspect: '#ffd166',
  guardChase: '#ef476f',
  conePatrol: 'rgba(244,168,61,0.30)',
  coneSuspect: 'rgba(255,209,102,0.38)',
  coneChase: 'rgba(239,71,111,0.45)',
  hud: '#8b96ad',
  hudBright: '#e8edf6',
  title: '#e8edf6',
};

// Deterministic RNG (mulberry32) so a seed always builds the same scene
export function makeRng(seed) {
  let a = (seed | 0) + 0x6d2b79f5;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
// Shortest signed angle from a to b
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}