// guardai.js — the guards' state machine: patrol a route, investigate what they half-see,
// and chase what they fully see. Their choices are readable: cone colour says what they know.

import { GUARD_PATROL_SPEED, GUARD_SUSPECT_SPEED, GUARD_CHASE_SPEED, GUARD_RADIUS,
         CATCH_DISTANCE, LOSE_SIGHT_TIMEOUT, TILE, angleDiff, clamp } from './config.js';

export class Guard {
  constructor(def) {
    const c = (t) => ({ x: (t[0] + 0.5) * TILE, y: (t[1] + 0.5) * TILE });
    this.route = def.route.map(c);
    this.pos = { ...this.route[0] };
    this.waypoint = 1 % this.route.length;
    this.facing = Math.atan2(this.route[this.waypoint].y - this.pos.y, this.route[this.waypoint].x - this.pos.x);
    this.state = 'patrol';          // patrol | suspect | chase
    this.lastSeen = null;           // where the player vanished, for suspect/chase
    this.loseTimer = 0;             // s without line of sight during a chase
    this.idleTimer = 0;             // s investigating without new information
    this.sweepPhase = 0;            // drives the head-scan while suspect
    this.caught = false;
  }

  get color() {
    return this.state === 'chase' ? 'guardChase' : this.state === 'suspect' ? 'guardSuspect' : 'guardPatrol';
  }

  /** One simulation step. `visible` is true when detection.js can see the player right now. */
  update(dt, world, playerPos, visible) {
    if (visible) {
      this.lastSeen = { ...playerPos };
      this.loseTimer = 0;
    }

    let target = null, speed = GUARD_PATROL_SPEED;

    if (this.state === 'patrol') {
      target = this.route[this.waypoint];
      if (Math.hypot(target.x - this.pos.x, target.y - this.pos.y) < 4) {
        this.waypoint = (this.waypoint + 1) % this.route.length;
        target = this.route[this.waypoint];
      }
    } else if (this.state === 'suspect') {
      speed = GUARD_SUSPECT_SPEED;
      target = this.lastSeen ?? this.route[this.waypoint];
      this.sweepPhase += dt * 2.2;
      if (Math.hypot(target.x - this.pos.x, target.y - this.pos.y) < 8) {
        this.idleTimer += dt;
        if (this.idleTimer > 4) { this.state = 'patrol'; this.idleTimer = 0; }
      } else this.idleTimer = 0;
    } else { // chase
      speed = GUARD_CHASE_SPEED;
      target = this.lastSeen ?? playerPos;
      if (!visible) {
        this.loseTimer += dt;
        if (this.loseTimer > LOSE_SIGHT_TIMEOUT) { this.state = 'suspect'; this.loseTimer = 0; }
      }
    }

    // Move toward the target, sliding along walls
    if (target) {
      const dx = target.x - this.pos.x, dy = target.y - this.pos.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        world.moveCircle(this.pos, GUARD_RADIUS, (dx / d) * speed * dt, (dy / d) * speed * dt);
        const want = Math.atan2(dy, dx);
        this.facing += angleDiff(this.facing, want) * clamp(dt * 6, 0, 1);
      } else if (this.state === 'suspect') {
        // Standing at the last seen spot: scan the area head to head
        this.facing += Math.sin(this.sweepPhase) * dt * 2.4;
      }
    }

    // Catch: a chasing guard touching the player ends the run
    if (this.state === 'chase' && Math.hypot(playerPos.x - this.pos.x, playerPos.y - this.pos.y) < CATCH_DISTANCE) {
      this.caught = true;
    }
  }

  /** Called by detection.js when the meter crosses a threshold. */
  react(meter) {
    if (meter >= 1 && this.state !== 'chase') { this.state = 'chase'; this.loseTimer = 0; }
    else if (meter >= 0.35 && this.state === 'patrol') this.state = 'suspect';
  }
}

export function buildGuards(level) {
  return level.guards.map((g) => new Guard(g));
}