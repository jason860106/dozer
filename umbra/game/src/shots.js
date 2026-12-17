// shots.js — deterministic scenes for the entry's screenshots: ?shot=title|play|alert|end&seed=N
// builds a state main.js renders as a single frozen frame.

import { LEVELS } from './levels.js';
import { World } from './world.js';
import { buildGuards } from './guardai.js';
import { TILE, makeRng } from './config.js';

const center = (tx, ty) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });

function levelState(i) {
  const world = new World(LEVELS[i]);
  return { world, guards: buildGuards(LEVELS[i]), levelName: LEVELS[i].name };
}

export function buildShot(name, seed) {
  const rng = makeRng(seed);

  if (name === 'title') return { mode: 'title' };

  if (name === 'play') {
    const s = levelState(0);
    s.player = { pos: center(7, 6), facing: Math.PI * 0.25, sneaking: false };
    // put the two guards mid-route, cones sweeping toward the player's corner
    s.guards[0].pos = center(8, 3); s.guards[0].facing = Math.PI * 0.75 + (rng() - 0.5) * 0.3;
    s.guards[1].pos = center(15, 8); s.guards[1].facing = Math.PI * 1.15 + (rng() - 0.5) * 0.3;
    s.meter = 0;
    return { mode: 'play', ...s };
  }

  if (name === 'alert') {
    const s = levelState(1);
    s.player = { pos: center(7, 8), facing: Math.PI * 0.9, sneaking: true };
    const g = s.guards[0];
    g.pos = center(7, 9);
    g.state = 'chase';
    g.lastSeen = { ...s.player.pos };
    g.facing = Math.atan2(s.player.pos.y - g.pos.y, s.player.pos.x - g.pos.x);
    s.guards[1].pos = center(13, 6); s.guards[1].facing = Math.PI;
    s.meter = 0.72;
    return { mode: 'play', ...s };
  }

  if (name === 'end') {
    return { mode: 'win', stats: { time: '1:24.6', alarms: 1 } };
  }

  return { mode: 'title' };
}