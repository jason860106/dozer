// render.js — every pixel Umbra draws: title, world, guards and their occluded cones, HUD, win and lose.

import { TILE, VIEW_W, VIEW_H, CONE_HALF_ANGLE, CONE_RANGE, COLORS } from './config.js';

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

/** Fit the level into the logical view; returns the transform renderers share. */
export function cameraFor(world) {
  const scale = Math.min((VIEW_W - 48) / world.width, (VIEW_H - 96) / world.height);
  return { scale, ox: (VIEW_W - world.width * scale) / 2, oy: (VIEW_H - world.height * scale) / 2 + 18 };
}

function vignette(ctx) {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function spacedText(ctx, text, cx, y, spacing) {
  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let x = cx - total / 2;
  ctx.textAlign = 'left';
  [...text].forEach((ch, i) => { ctx.fillText(ch, x, y); x += widths[i] + spacing; });
  ctx.textAlign = 'center';
}

// ---- title ----------------------------------------------------------------

export function drawTitle(ctx, t) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // two decorative sweeping cones in the dark
  for (const [gx, gy, base] of [[170, 560, -0.5], [1110, 160, Math.PI + 0.4]]) {
    const a = base + Math.sin(t * 0.7) * 0.5;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(a);
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 240);
    g.addColorStop(0, 'rgba(244,168,61,0.20)');
    g.addColorStop(1, 'rgba(244,168,61,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 240, -CONE_HALF_ANGLE, CONE_HALF_ANGLE);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = COLORS.title;
  ctx.font = `700 108px ${FONT}`;
  spacedText(ctx, 'UMBRA', VIEW_W / 2, 268, 26);
  ctx.font = `400 30px ${FONT}`;
  ctx.fillStyle = COLORS.hud;
  spacedText(ctx, 'SILENT RUN', VIEW_W / 2, 322, 14);

  ctx.strokeStyle = 'rgba(139,150,173,0.35)';
  ctx.beginPath(); ctx.moveTo(VIEW_W / 2 - 190, 352); ctx.lineTo(VIEW_W / 2 + 190, 352); ctx.stroke();

  const pulse = 0.55 + 0.45 * Math.sin(t * 2.4);
  ctx.fillStyle = `rgba(76,201,240,${pulse.toFixed(3)})`;
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText('PRESS ENTER TO INFILTRATE', VIEW_W / 2, 430);

  ctx.fillStyle = COLORS.hud;
  ctx.font = `400 19px ${FONT}`;
  ctx.fillText('WASD / ARROWS move   ·   SHIFT sneak through shadow   ·   R restart', VIEW_W / 2, 500);
  ctx.fillText('Reach the green exit unseen. Three floors. One way out.', VIEW_W / 2, 534);
  vignette(ctx);
}

// ---- world ----------------------------------------------------------------

function drawTiles(ctx, world) {
  for (let ty = 0; ty < world.rows; ty++) {
    for (let tx = 0; tx < world.cols; tx++) {
      const ch = world.tileAt(tx, ty);
      const x = tx * TILE, y = ty * TILE;
      if (ch === '#') {
        ctx.fillStyle = COLORS.wall;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = COLORS.wallTop;
        ctx.fillRect(x, y, TILE, 5);
        continue;
      }
      ctx.fillStyle = (tx + ty) % 2 ? COLORS.floor : COLORS.floorAlt;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      if (ch === ',') {
        ctx.fillStyle = COLORS.shadow;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = 'rgba(76,201,240,0.22)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3.5, y + 3.5, TILE - 7, TILE - 7);
      }
    }
  }
}

function drawExit(ctx, world, t) {
  for (let ty = 0; ty < world.rows; ty++) {
    for (let tx = 0; tx < world.cols; tx++) {
      if (world.tileAt(tx, ty) !== 'E') continue;
      const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
      const pulse = 0.6 + 0.4 * Math.sin(t * 3);
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, TILE * 1.5);
      g.addColorStop(0, `rgba(61,220,132,${(0.35 * pulse).toFixed(3)})`);
      g.addColorStop(1, 'rgba(61,220,132,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - TILE * 1.5, cy - TILE * 1.5, TILE * 3, TILE * 3);
      ctx.fillStyle = COLORS.exit;
      ctx.beginPath();
      ctx.roundRect(cx - 13, cy - 17, 26, 34, 5);
      ctx.fill();
      ctx.fillStyle = '#0a2a18';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function conePolygon(world, guard) {
  const N = 26;
  const pts = [{ x: guard.pos.x, y: guard.pos.y }];
  for (let i = 0; i <= N; i++) {
    const a = guard.facing - CONE_HALF_ANGLE + (2 * CONE_HALF_ANGLE * i) / N;
    const d = world.raycast(guard.pos.x, guard.pos.y, a, CONE_RANGE);
    pts.push({ x: guard.pos.x + Math.cos(a) * d, y: guard.pos.y + Math.sin(a) * d });
  }
  return pts;
}

function drawCones(ctx, world, guards) {
  const coneColor = { patrol: COLORS.conePatrol, suspect: COLORS.coneSuspect, chase: COLORS.coneChase };
  for (const g of guards) {
    const pts = conePolygon(world, g);
    const grad = ctx.createRadialGradient(g.pos.x, g.pos.y, 6, g.pos.x, g.pos.y, CONE_RANGE);
    grad.addColorStop(0, coneColor[g.state]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
    // faint rim so the cone reads against dark floors
    ctx.strokeStyle = coneColor[g.state].replace(/[\d.]+\)$/, '0.35)');
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawGuards(ctx, guards) {
  for (const g of guards) {
    const col = COLORS[g.color];
    // facing wedge
    ctx.save();
    ctx.translate(g.pos.x, g.pos.y);
    ctx.rotate(g.facing);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(6, -7); ctx.lineTo(20, 0); ctx.lineTo(6, 7);
    ctx.closePath();
    ctx.fill();
    // body
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    // state glyph above the head
    if (g.state !== 'patrol') {
      ctx.fillStyle = g.state === 'chase' ? COLORS.guardChase : COLORS.guardSuspect;
      ctx.font = `700 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(g.state === 'chase' ? '!' : '?', g.pos.x, g.pos.y - 22);
    }
  }
}

function drawPlayer(ctx, player) {
  const { pos, facing, sneaking } = player;
  if (sneaking) {
    ctx.strokeStyle = 'rgba(76,201,240,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(facing);
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.moveTo(5, -6); ctx.lineTo(17, 0); ctx.lineTo(5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.player;
  ctx.fill();
  ctx.strokeStyle = COLORS.playerDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx, state, t) {
  const { world, player, guards } = state;
  const cam = cameraFor(world);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(cam.ox, cam.oy);
  ctx.scale(cam.scale, cam.scale);
  drawTiles(ctx, world);
  drawExit(ctx, world, t);
  drawCones(ctx, world, guards);
  drawGuards(ctx, guards);
  drawPlayer(ctx, player);
  ctx.restore();
}

// ---- HUD ------------------------------------------------------------------

export function drawHUD(ctx, state) {
  const { levelName, meter } = state;
  ctx.fillStyle = 'rgba(7,9,14,0.72)';
  ctx.fillRect(0, 0, VIEW_W, 54);

  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = COLORS.hudBright;
  ctx.textAlign = 'left';
  ctx.fillText(levelName, 22, 34);

  // detection meter, dead centre
  const bw = 300, bh = 14, bx = VIEW_W / 2 - bw / 2, by = 20;
  ctx.fillStyle = 'rgba(139,150,173,0.25)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill();
  if (meter > 0.01) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, COLORS.guardPatrol);
    g.addColorStop(1, COLORS.guardChase);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(bx, by, bw * meter, bh, 7); ctx.fill();
  }
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = COLORS.hud;
  ctx.textAlign = 'center';
  ctx.fillText('DETECTION', VIEW_W / 2, by + bh + 16);

  ctx.textAlign = 'right';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillStyle = COLORS.hud;
  ctx.fillText('R restart · SHIFT sneak', VIEW_W - 22, 34);
  ctx.textAlign = 'left';
}

// ---- end screens ----------------------------------------------------------

export function drawWin(ctx, stats, t) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pulse = 0.7 + 0.3 * Math.sin(t * 2);
  ctx.fillStyle = `rgba(61,220,132,${pulse.toFixed(3)})`;
  ctx.font = `700 84px ${FONT}`;
  spacedText(ctx, 'EXTRACTED', VIEW_W / 2, 300, 16);
  ctx.fillStyle = COLORS.hudBright;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillText(`Time ${stats.time}   ·   Alarms raised ${stats.alarms}`, VIEW_W / 2, 372);
  ctx.fillStyle = COLORS.hud;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('Three floors, zero traces. ENTER — run it again', VIEW_W / 2, 430);
  vignette(ctx);
}

export function drawLose(ctx, levelName) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.guardChase;
  ctx.font = `700 84px ${FONT}`;
  spacedText(ctx, 'SPOTTED', VIEW_W / 2, 310, 16);
  ctx.fillStyle = COLORS.hud;
  ctx.font = `400 24px ${FONT}`;
  ctx.fillText(`${levelName} keeps its secrets — for now`, VIEW_W / 2, 380);
  ctx.fillStyle = COLORS.hudBright;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('PRESS R TO RETRY', VIEW_W / 2, 440);
  vignette(ctx);
}