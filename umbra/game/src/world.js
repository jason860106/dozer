// world.js — the level as data: tile queries, line of sight, and circle-vs-wall movement.

import { TILE } from './config.js';

export class World {
  constructor(level) {
    this.level = level;
    this.rows = level.map.length;
    this.cols = level.map[0].length;
    this.width = this.cols * TILE;
    this.height = this.rows * TILE;
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return '#';
    return this.level.map[ty][tx];
  }

  isWall(tx, ty) { return this.tileAt(tx, ty) === '#'; }
  isShadow(tx, ty) { return this.tileAt(tx, ty) === ','; }

  tileCenter(tx, ty) { return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE }; }

  /** True if nothing solid stands between two points (sampled along the segment). */
  lineOfSight(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(d / (TILE * 0.24)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isWall(Math.floor((ax + (bx - ax) * t) / TILE), Math.floor((ay + (by - ay) * t) / TILE))) return false;
    }
    return true;
  }

  /** Distance along a ray from (ax,ay) at `angle` until it hits a wall or `maxDist`. */
  raycast(ax, ay, angle, maxDist) {
    const cx = Math.cos(angle), sy = Math.sin(angle);
    const steps = Math.max(1, Math.ceil(maxDist / (TILE * 0.2)));
    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * maxDist;
      const px = ax + cx * d, py = ay + sy * d;
      if (this.isWall(Math.floor(px / TILE), Math.floor(py / TILE))) {
        return Math.max(0, d - TILE * 0.1);
      }
    }
    return maxDist;
  }

  /** Move a circle (px position + radius) by vel*dt, sliding along walls, axis by axis. */
  moveCircle(pos, radius, dx, dy) {
    pos.x += dx;
    if (this.collides(pos.x, pos.y, radius)) {
      pos.x = dx > 0 ? Math.floor((pos.x + radius) / TILE) * TILE - radius - 0.01
                     : (Math.floor((pos.x - radius) / TILE) + 1) * TILE + radius + 0.01;
    }
    pos.y += dy;
    if (this.collides(pos.x, pos.y, radius)) {
      pos.y = dy > 0 ? Math.floor((pos.y + radius) / TILE) * TILE - radius - 0.01
                     : (Math.floor((pos.y - radius) / TILE) + 1) * TILE + radius + 0.01;
    }
  }

  collides(x, y, radius) {
    const minTx = Math.floor((x - radius) / TILE), maxTx = Math.floor((x + radius) / TILE);
    const minTy = Math.floor((y - radius) / TILE), maxTy = Math.floor((y + radius) / TILE);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!this.isWall(tx, ty)) continue;
        // circle vs tile AABB
        const nx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
        const ny = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
        if ((x - nx) ** 2 + (y - ny) ** 2 < radius ** 2) return true;
      }
    }
    return false;
  }

  /** Tile coordinates of a point. */
  tileOf(x, y) { return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) }; }
}