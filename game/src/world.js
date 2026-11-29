// The match: two fighters, rounds, the timer, projectiles and particles. No drawing and
// no browser in it: step() advances one fixed step from the two fighters' inputs and
// returns what happened as bit flags, so the caller can react (sounds, announcements)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns; the projectile and particle pools are fixed up front.

import { ATTACKS, FIELD, FIGHTERS, ROUNDS_TO_WIN, ROUND_SECONDS, STEP } from './config.js';
import { blankInput, createFighter, STATE_KO } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_SPECIAL = 32;
export const EVENT_TIMEOUT = 64;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const PROJECTILE_POOL = 4;
const PARTICLE_POOL = 96;
const SPAWN_LEFT = 380;
const SPAWN_RIGHT = 900;

function overlaps(ax, aw, bx, bw) {
  return ax - aw / 2 < bx + bw / 2 && ax + aw / 2 > bx - bw / 2;
}

export function createWorld(random) {
  const fighters = [
    createFighter(FIGHTERS[0], 0, SPAWN_LEFT, 1),
    createFighter(FIGHTERS[1], 1, SPAWN_RIGHT, -1),
  ];
  const projectiles = [];
  for (let i = 0; i < PROJECTILE_POOL; i += 1) {
    projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, life: 0 });
  }
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, kind: 0 });
  }
  const state = {
    fighters,
    projectiles,
    particles,
    round: 1,
    phase: PHASE_INTRO,
    phaseT: 1.2,
    timer: ROUND_SECONDS,
    banner: 'ROUND 1',
    bannerT: 1.2,
    winner: -1,
    shake: 0,
    slowmo: 0,
    elapsed: 0,
  };

  function freeProjectile() {
    for (const p of projectiles) if (!p.active) return p;
    return null;
  }

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return null;
  }

  /** A burst of sparks at (x, y); kind 0 is a hit spark, 1 is dust, 2 is an ember trail. */
  function burst(x, y, count, kind, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - (kind === 0 ? 60 : 0);
      p.maxLife = 0.25 + random() * 0.35;
      p.life = p.maxLife;
      p.size = 2 + random() * 4;
      p.kind = kind;
    }
  }

  function reset() {
    fighters[0].wins = 0;
    fighters[1].wins = 0;
    fighters[0].resetForRound(SPAWN_LEFT, 1);
    fighters[1].resetForRound(SPAWN_RIGHT, -1);
    for (const p of projectiles) p.active = false;
    for (const p of particles) p.active = false;
    state.round = 1;
    state.phase = PHASE_INTRO;
    state.phaseT = 1.2;
    state.timer = ROUND_SECONDS;
    state.banner = 'ROUND 1';
    state.bannerT = 1.2;
    state.winner = -1;
    state.shake = 0;
    state.slowmo = 0;
    state.elapsed = 0;
  }

  function startRound() {
    fighters[0].resetForRound(SPAWN_LEFT, 1);
    fighters[1].resetForRound(SPAWN_RIGHT, -1);
    for (const p of projectiles) p.active = false;
    state.phase = PHASE_INTRO;
    state.phaseT = 1.2;
    state.timer = ROUND_SECONDS;
    state.banner = `ROUND ${state.round}`;
    state.bannerT = 1.2;
  }

  function endRound(winnerIndex, byTimeout) {
    fighters[winnerIndex].wins += 1;
    state.winner = winnerIndex;
    state.phase = PHASE_ROUND_END;
    state.banner = byTimeout ? 'TIME UP' : 'K.O.!';
    state.bannerT = 1.6;
    state.phaseT = 1.8;
    state.slowmo = 0.7;
    state.shake = 10;
    if (fighters[winnerIndex].wins >= ROUNDS_TO_WIN) {
      state.phase = PHASE_MATCH_END;
      state.banner = `${FIGHTERS[winnerIndex].name.toUpperCase()} WINS`;
      state.bannerT = 2.4;
      state.phaseT = 2.4;
      fighters[winnerIndex].winPose();
      return EVENT_MATCH;
    }
    return EVENT_ROUND;
  }

  function resolveMelee(attacker, defender) {
    const attack = attacker.activeAttack();
    if (attack === null) return 0;
    const reach = attack.reach;
    const facing = attacker.facing;
    const gap = Math.abs(defender.x - attacker.x);
    const inRange = gap < reach + 34;
    const inFront = (defender.x - attacker.x) * facing > 0;
    if (!inRange || !inFront) return 0;
    attacker.markAttackHit();
    attacker.gainMeter(attack.meterGain);
    const blocked = defender.state === 'block' && defender.grounded;
    const ko = defender.takeHit(blocked ? attack.chip : attack.damage, attack.push, blocked ? attack.blockStun : attack.hitStun, blocked);
    burst(defender.x - defender.facing * 20, defender.y - defender.height * 0.62, blocked ? 6 : 12, 0, blocked ? 160 : 320);
    state.shake = Math.max(state.shake, blocked ? 3 : 7);
    if (ko) return EVENT_KO;
    return blocked ? EVENT_BLOCK : EVENT_HIT;
  }

  function resolveProjectiles() {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * STEP;
      p.life -= STEP;
      if (random() < 0.6) burst(p.x, p.y, 1, 2, 40);
      const target = fighters[1 - p.owner];
      const hit = Math.abs(p.x - target.x) < 36 && p.y > target.y - target.height && p.y < target.y + 4;
      if (hit) {
        p.active = false;
        const attack = ATTACKS.special;
        const blocked = target.state === 'block' && target.grounded;
        const ko = target.takeHit(blocked ? attack.chip : attack.damage, attack.push, blocked ? attack.blockStun : attack.hitStun, blocked);
        burst(p.x, p.y, 10, 0, 280);
        state.shake = Math.max(state.shake, 6);
        if (ko) events |= EVENT_KO;
        else events |= blocked ? EVENT_BLOCK : EVENT_HIT;
        continue;
      }
      if (p.life <= 0 || p.x < 40 || p.x > FIELD.width - 40) p.active = false;
    }
    return events;
  }

  function separateBodies() {
    const a = fighters[0];
    const b = fighters[1];
    const minGap = 58;
    const gap = b.x - a.x;
    if (Math.abs(gap) >= minGap || a.state === STATE_KO || b.state === STATE_KO) return;
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x = Math.max(70, a.x - push * dir);
    b.x = Math.min(FIELD.width - 70, b.x + push * dir);
  }

  /**
   * One fixed step. `inputs` is an array of two per-fighter inputs. During the intro the
   * fighters cannot act; during fight the timer runs and hits resolve.
   */
  function step(dt, inputs) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.slowmo > 0) state.slowmo = Math.max(0, state.slowmo - dt);
    if (state.bannerT > 0) state.bannerT -= dt;

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 1 ? -30 : 500) * dt;
      if (p.y > FIELD.groundY) {
        p.y = FIELD.groundY;
        p.vy = 0;
      }
    }

    if (state.phase === PHASE_INTRO) {
      state.phaseT -= dt;
      fighters[0].step(dt, blankInput(), 1);
      fighters[1].step(dt, blankInput(), -1);
      if (state.phaseT <= 0) {
        state.phase = PHASE_FIGHT;
        state.banner = 'FIGHT!';
        state.bannerT = 0.7;
      }
      return 0;
    }

    if (state.phase === PHASE_ROUND_END) {
      state.phaseT -= dt;
      fighters[0].step(dt, blankInput(), 1);
      fighters[1].step(dt, blankInput(), -1);
      if (state.phaseT <= 0) {
        state.round += 1;
        startRound();
      }
      return 0;
    }

    if (state.phase === PHASE_MATCH_END) {
      state.phaseT -= dt;
      fighters[0].step(dt, blankInput(), 1);
      fighters[1].step(dt, blankInput(), -1);
      return 0;
    }

    // PHASE_FIGHT
    state.timer -= dt;
    const toward0 = fighters[1].x >= fighters[0].x ? 1 : -1;
    const toward1 = -toward0;
    const ev0 = fighters[0].step(dt, inputs[0], toward0);
    const ev1 = fighters[1].step(dt, inputs[1], toward1);
    for (let i = 0; i < 2; i += 1) {
      const ev = i === 0 ? ev0 : ev1;
      if (ev === 'special') {
        const f = fighters[i];
        const p = freeProjectile();
        if (p !== null) {
          p.active = true;
          p.owner = i;
          p.x = f.x + f.facing * 52;
          p.y = f.y - f.height * 0.62;
          p.vx = f.facing * ATTACKS.special.projectileSpeed;
          p.life = 1.4;
          events |= EVENT_SPECIAL;
        }
      }
    }
    separateBodies();
    events |= resolveMelee(fighters[0], fighters[1]);
    events |= resolveMelee(fighters[1], fighters[0]);
    events |= resolveProjectiles();

    const aKo = fighters[0].health <= 0;
    const bKo = fighters[1].health <= 0;
    if (aKo && bKo) {
      // Double KO: nobody takes the round; replay it.
      state.phase = PHASE_ROUND_END;
      state.banner = 'DOUBLE K.O.!';
      state.bannerT = 1.6;
      state.phaseT = 1.8;
      state.winner = -1;
      return events | EVENT_KO | EVENT_ROUND;
    }
    if (aKo || bKo) {
      events |= endRound(bKo ? 0 : 1, false);
      return events | EVENT_KO;
    }
    if (state.timer <= 0) {
      state.timer = 0;
      const winner = fighters[0].health === fighters[1].health ? -1 : fighters[0].health > fighters[1].health ? 0 : 1;
      if (winner === -1) {
        state.phase = PHASE_ROUND_END;
        state.banner = 'DRAW';
        state.bannerT = 1.6;
        state.phaseT = 1.8;
        state.winner = -1;
        return events | EVENT_TIMEOUT | EVENT_ROUND;
      }
      events |= endRound(winner, true);
      return events | EVENT_TIMEOUT;
    }
    return events;
  }

  reset();
  return { state, reset, step, burst, fighters };
}
