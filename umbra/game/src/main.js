// main.js — Umbra's loop: title → play the three floors → win or lose, and the frozen
// screenshot scenes shots.js builds. Everything else lives in the modules it imports.

import { LEVELS } from './levels.js';
import { World } from './world.js';
import { buildGuards } from './guardai.js';
import { stepDetection, getMeter, resetMeter, setMeter } from './detection.js';
import { moveVector, isDown, pressed, endFrame } from './input.js';
import { sfx } from './audio.js';
import { drawTitle, drawWorld, drawHUD, drawWin, drawLose } from './render.js';
import { buildShot } from './shots.js';
import { VIEW_W, VIEW_H, PLAYER_SPEED, SNEAK_SPEED, PLAYER_RADIUS, clamp } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') ?? '1', 10) || 1;

// ---- game state -----------------------------------------------------------

let mode = 'title';           // title | play | win | lose
let levelIndex = 0;
let world, guards, player;
let alarms = 0;               // guards that first entered chase this run
const alarmedGuards = new Set();
let runTime = 0;              // s across the whole run
let t = 0;                    // animation clock

function loadLevel(i) {
  levelIndex = i;
  world = new World(LEVELS[i]);
  guards = buildGuards(LEVELS[i]);
  alarmedGuards.clear();
  resetMeter();
  // spawn on 'P'
  for (let ty = 0; ty < world.rows; ty++) {
    for (let tx = 0; tx < world.cols; tx++) {
      if (LEVELS[i].map[ty][tx] === 'P') {
        player = { pos: { x: (tx + 0.5) * 48, y: (ty + 0.5) * 48 }, facing: 0, sneaking: false };
      }
    }
  }
}

function exitTile() {
  for (let ty = 0; ty < world.rows; ty++) {
    for (let tx = 0; tx < world.cols; tx++) {
      if (LEVELS[levelIndex].map[ty][tx] === 'E') return { tx, ty };
    }
  }
  return null;
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
}

function setStatus(text) { if (statusLine) statusLine.textContent = text; }

// ---- update ---------------------------------------------------------------

function updatePlay(dt) {
  runTime += dt;
  const mv = moveVector();
  player.sneaking = isDown('sneak');
  const speed = player.sneaking ? SNEAK_SPEED : PLAYER_SPEED;
  if (mv.x || mv.y) {
    world.moveCircle(player.pos, PLAYER_RADIUS, mv.x * speed * dt, mv.y * speed * dt);
    player.facing = Math.atan2(mv.y, mv.x);
  }

  const det = stepDetection(dt, guards, player.pos, world);

  for (const [gi, g] of guards.entries()) {
    const sees = det.seenBy === g;
    g.update(dt, world, player.pos, sees);
    if (g.state === 'chase' && !alarmedGuards.has(gi)) {
      alarmedGuards.add(gi);
      alarms++;
      sfx.spot();
    }
  }

  if (guards.some((g) => g.caught)) {
    mode = 'lose';
    sfx.caught();
    setStatus(`Spotted on ${LEVELS[levelIndex].name}. Press R to retry.`);
    return;
  }

  const ex = exitTile();
  if (ex && world.tileOf(player.pos.x, player.pos.y).tx === ex.tx && world.tileOf(player.pos.x, player.pos.y).ty === ex.ty) {
    if (levelIndex + 1 < LEVELS.length) {
      sfx.clear();
      loadLevel(levelIndex + 1);
      setStatus(`${LEVELS[levelIndex].name}. Find the exit.`);
    } else {
      mode = 'win';
      winStats = { time: fmtTime(runTime), alarms };
      sfx.win();
      setStatus(`Extracted in ${fmtTime(runTime)}. Press Enter to run again.`);
    }
  }
}

function update(dt) {
  if (mode === 'title') {
    if (pressed('confirm')) { sfx.unlock(); sfx.start(); loadLevel(0); mode = 'play'; setStatus(`${LEVELS[0].name}. Find the exit.`); }
  } else if (mode === 'play') {
    if (pressed('restart')) { loadLevel(levelIndex); setStatus(`${LEVELS[levelIndex].name} — again.`); }
    else updatePlay(dt);
  } else if (mode === 'lose') {
    if (pressed('restart')) { loadLevel(levelIndex); mode = 'play'; setStatus(`${LEVELS[levelIndex].name}. Find the exit.`); }
  } else if (mode === 'win') {
    if (pressed('confirm')) { mode = 'title'; runTime = 0; alarms = 0; setStatus('Umbra: Silent Run. Press Enter to start.'); }
  }
}

// ---- draw -----------------------------------------------------------------

function draw() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);

  if (mode === 'title') drawTitle(ctx, t);
  else if (mode === 'play') { drawWorld(ctx, { world, player, guards, levelName: LEVELS[levelIndex].name }, t); drawHUD(ctx, { levelName: LEVELS[levelIndex].name, meter: getMeter() }); }
  else if (mode === 'win') drawWin(ctx, winStats, t);
  else if (mode === 'lose') drawLose(ctx, LEVELS[levelIndex].name);
}

// ---- boot -----------------------------------------------------------------

let winStats = { time: '0:00.0', alarms: 0 };

if (shotName) {
  // frozen screenshot scene: build it, then keep painting it so the compositor has a frame to capture
  const shot = buildShot(shotName, seed);
  if (shot.mode === 'play') {
    world = shot.world; guards = shot.guards; player = shot.player;
    levelIndex = LEVELS.findIndex((l) => l.name === shot.levelName);
    setMeter(shot.meter);
    mode = 'play';
  } else if (shot.mode === 'win') {
    winStats = shot.stats;
    mode = 'win';
  } else {
    mode = 'title';
  }
  setStatus('Screenshot scene.');
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shotName) update(dt);
  t += dt;
  draw();
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);