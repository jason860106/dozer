// detection.js — one shared suspicion meter: whether any guard's cone holds the player,
// how fast it fills (closer is faster), and whether shadow is doing its job.

import { CONE_HALF_ANGLE, CONE_RANGE, SHADOW_REVEAL_RANGE, DETECT_FILL_RATE, DETECT_DECAY_RATE } from './config.js';

/** Can this guard see the player right now? Cone + range + line of sight + shadow rules. */
export function guardSeesPlayer(guard, playerPos, world) {
  const dx = playerPos.x - guard.pos.x, dy = playerPos.y - guard.pos.y;
  const d = Math.hypot(dx, dy);
  if (d > CONE_RANGE) return false;

  const want = Math.atan2(dy, dx);
  let delta = Math.abs((want - guard.facing) % (Math.PI * 2));
  if (delta > Math.PI) delta = Math.PI * 2 - delta;
  if (delta > CONE_HALF_ANGLE) return false;

  if (!world.lineOfSight(guard.pos.x, guard.pos.y, playerPos.x, playerPos.y)) return false;

  // Shadow hides you — unless the guard is practically on top of you
  const { tx, ty } = world.tileOf(playerPos.x, playerPos.y);
  if (world.isShadow(tx, ty) && d > SHADOW_REVEAL_RANGE) return false;

  return true;
}

let meter = 0;
export const getMeter = () => meter;
export const resetMeter = () => { meter = 0; };
export const setMeter = (v) => { meter = v; };

/** Advance the shared meter one step. Returns { meter, seenBy } — seenBy is the closest seeing guard or null. */
export function stepDetection(dt, guards, playerPos, world) {
  let seenBy = null, best = Infinity;
  for (const g of guards) {
    if (guardSeesPlayer(g, playerPos, world)) {
      const d = Math.hypot(playerPos.x - g.pos.x, playerPos.y - g.pos.y);
      if (d < best) { best = d; seenBy = g; }
    }
  }

  if (seenBy) {
    const closeness = 1 - (best / CONE_RANGE) * 0.6;   // point-blank fills ~1.35/s, far edge ~0.55/s
    meter = Math.min(1, meter + DETECT_FILL_RATE * closeness * dt);
  } else {
    meter = Math.max(0, meter - DETECT_DECAY_RATE * dt);
  }

  for (const g of guards) g.react(meter);
  return { meter, seenBy };
}