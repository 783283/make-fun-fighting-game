// One fighter: body, state machine and moves. No drawing and no browser in it — the
// renderer reads the fields here and draws the pose they imply. A fighter is a point (its
// centre x, its feet y) with a facing, a velocity, health, meter and a state; step() moves
// it one fixed step and reports what it tried to do, so the world can resolve hits.
//
// States: idle, walk, jump, crouch, block, dash, light, heavy, special, hit, ko, win, intro.
// An attack runs startup -> active -> recovery; only during active can it land, and only
// once per swing (attackHasHit). Blocking is holding down while grounded: it stops all
// grounded attacks (chip damage only) and blocks projectiles the same way.

import {
  ATTACKS, DASH_SPEED, DASH_TIME, FIELD, FIGHTER, GRAVITY, JUMP_SPEED, MAX_HEALTH,
  MAX_METER, WALK_SPEED,
} from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_BLOCK = 'block';
export const STATE_DASH = 'dash';
export const STATE_LIGHT = 'light';
export const STATE_HEAVY = 'heavy';
export const STATE_SPECIAL = 'special';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';
export const STATE_INTRO = 'intro';

const ATTACK_STATE = { light: STATE_LIGHT, heavy: STATE_HEAVY, special: STATE_SPECIAL };

/** Per-frame input for one fighter: -1/0/1 move, jump/block/crouch edges and attack edges. */
export function blankInput() {
  return { move: 0, jump: false, down: false, light: false, heavy: false, special: false, dash: false };
}

export function createFighter(def, index, x, facing) {
  const fighter = {
    def,
    index,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    state: STATE_INTRO,
    stateT: 0,
    health: MAX_HEALTH,
    meter: 0,
    wins: 0,
    height: FIGHTER.standHeight,
    attackHasHit: false,
    attackKind: null,
    walkPhase: Math.random() * 6,
    grounded: true,
    koFall: 0,
  };

  function setState(state, time) {
    fighter.state = state;
    fighter.stateT = time;
    if (state === STATE_LIGHT || state === STATE_HEAVY || state === STATE_SPECIAL) {
      fighter.attackHasHit = false;
      fighter.attackKind = state;
    }
  }

  function startAttack(kind) {
    const attack = ATTACKS[kind];
    if (kind === 'special' && fighter.meter < attack.meterCost) return false;
    if (kind === 'special') fighter.meter -= attack.meterCost;
    setState(ATTACK_STATE[kind], attack.startup + attack.active + attack.recovery);
    fighter.vx = 0;
    return true;
  }

  /** Take a hit: damage, stun and knockback. Returns true when the fighter is KO'd. */
  function takeHit(damage, push, stun, blocked) {
    if (fighter.state === STATE_KO) return false;
    if (blocked) {
      fighter.health = Math.max(0, fighter.health - damage);
      fighter.meter = Math.min(MAX_METER, fighter.meter + 4);
      if (fighter.health <= 0) {
        setState(STATE_KO, Infinity);
        fighter.koFall = 0;
        fighter.vx = -push * 0.7 * fighter.facing;
      } else {
        setState(STATE_BLOCK, Math.max(fighter.stateT, stun));
        fighter.vx = -push * 0.45 * fighter.facing;
      }
    } else {
      fighter.health = Math.max(0, fighter.health - damage);
      fighter.meter = Math.min(MAX_METER, fighter.meter + 6);
      if (fighter.health <= 0) {
        setState(STATE_KO, Infinity);
        fighter.koFall = 0;
        fighter.vx = -push * 0.7 * fighter.facing;
      } else {
        setState(STATE_HIT, stun);
        fighter.vx = -push * fighter.facing;
      }
    }
    return fighter.health <= 0;
  }

  function gainMeter(amount) {
    fighter.meter = Math.min(MAX_METER, fighter.meter + amount);
  }

  function resetForRound(x, facing) {
    fighter.x = x;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = facing;
    fighter.health = MAX_HEALTH;
    fighter.meter = 0;
    fighter.height = FIGHTER.standHeight;
    fighter.grounded = true;
    fighter.attackHasHit = false;
    fighter.attackKind = null;
    setState(STATE_INTRO, 0.9);
  }

  function winPose() {
    setState(STATE_WIN, Infinity);
    fighter.vx = 0;
    fighter.vy = 0;
  }

  /**
   * One fixed step. `input` is this fighter's keys this step, `toward` is +1 when the
   * opponent stands to the right, -1 when to the left. Returns 'special' on the step the
   * special's active window opens, so the world can spawn the projectile then.
   */
  function step(dt, input, toward) {
    if (fighter.state === STATE_KO) {
      fighter.koFall = Math.min(1, fighter.koFall + dt * 3);
      fighter.vx *= 0.9;
      fighter.x += fighter.vx * dt;
      fighter.x = Math.max(70, Math.min(FIELD.width - 70, fighter.x));
      return null;
    }
    if (fighter.state === STATE_WIN) {
      fighter.walkPhase += dt * 2;
      return null;
    }

    fighter.stateT -= dt;
    const busy =
      fighter.state === STATE_LIGHT || fighter.state === STATE_HEAVY || fighter.state === STATE_SPECIAL ||
      fighter.state === STATE_HIT || fighter.state === STATE_DASH || fighter.state === STATE_INTRO;
    const airborne = !fighter.grounded;

    // Face the opponent whenever free to act.
    if (!busy && !airborne) fighter.facing = toward;

    if (!busy) {
      if (input.down && fighter.grounded) {
        fighter.state = STATE_BLOCK;
        fighter.height = FIGHTER.crouchHeight;
        fighter.vx = 0;
      } else if (airborne) {
        fighter.state = STATE_JUMP;
      } else if (input.move !== 0) {
        fighter.state = STATE_WALK;
        fighter.vx = input.move * WALK_SPEED;
        fighter.walkPhase += dt * 10;
      } else {
        fighter.state = STATE_IDLE;
        fighter.vx = 0;
      }
      fighter.height = fighter.state === STATE_BLOCK ? FIGHTER.crouchHeight : FIGHTER.standHeight;
      if (fighter.grounded) {
        if (input.jump) {
          fighter.vy = -JUMP_SPEED;
          fighter.grounded = false;
          fighter.state = STATE_JUMP;
        } else if (input.dash) {
          setState(STATE_DASH, DASH_TIME);
          fighter.vx = (input.move !== 0 ? input.move : toward) * DASH_SPEED;
        } else if (input.light) startAttack('light');
        else if (input.heavy) startAttack('heavy');
        else if (input.special) startAttack('special');
      }
    } else if (fighter.state === STATE_INTRO && fighter.stateT <= 0) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
    } else if ((fighter.state === STATE_HIT || fighter.state === STATE_DASH) && fighter.stateT <= 0) {
      fighter.state = fighter.grounded ? STATE_IDLE : STATE_JUMP;
      fighter.stateT = 0;
      fighter.vx = 0;
    } else if (
      (fighter.state === STATE_LIGHT || fighter.state === STATE_HEAVY || fighter.state === STATE_SPECIAL) &&
      fighter.stateT <= 0
    ) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
      fighter.attackKind = null;
    }

    // Attack progress: the special's projectile leaves on the first active step.
    let event = null;
    if (fighter.state === STATE_SPECIAL && fighter.attackKind === 'special') {
      const attack = ATTACKS.special;
      const elapsed = attack.startup + attack.active + attack.recovery - fighter.stateT;
      if (!fighter.attackHasHit && elapsed >= attack.startup) {
        fighter.attackHasHit = true;
        event = 'special';
      }
    }

    // Gravity and ground.
    if (!fighter.grounded) {
      fighter.vy += GRAVITY * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.grounded = true;
        if (fighter.state === STATE_JUMP) fighter.state = STATE_IDLE;
      }
    }
    fighter.x += fighter.vx * dt;
    if (fighter.state === STATE_DASH) fighter.vx *= 0.92;
    fighter.x = Math.max(70, Math.min(FIELD.width - 70, fighter.x));
    return event;
  }

  /** The attack's reach box this step, or null when no attack is in its active window. */
  function activeAttack() {
    if (fighter.attackKind === null || fighter.attackHasHit) return null;
    const kind = fighter.attackKind;
    if (kind === 'special') return null; // the projectile carries the special's hit
    const attack = ATTACKS[kind];
    const elapsed = attack.startup + attack.active + attack.recovery - fighter.stateT;
    if (elapsed < attack.startup || elapsed >= attack.startup + attack.active) return null;
    return { kind, ...attack };
  }

  function markAttackHit() {
    fighter.attackHasHit = true;
  }

  fighter.setState = setState;
  fighter.startAttack = startAttack;
  fighter.takeHit = takeHit;
  fighter.gainMeter = gainMeter;
  fighter.resetForRound = resetForRound;
  fighter.winPose = winPose;
  fighter.step = step;
  fighter.activeAttack = activeAttack;
  fighter.markAttackHit = markAttackHit;
  return fighter;
}
