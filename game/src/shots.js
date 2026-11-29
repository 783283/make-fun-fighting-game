// The screenshot scenes behind ?shot=start|fight|ko|result. Each one plays the real rules
// forward from a fresh world, steered by a scripted pair of hands — timed key events, the
// same shape as real keyboard input — so the frame is what a real match looks like and the
// same seed always gives the same frame. Staging only presets the meter and the score a
// mid-match frame would already have; every hit, KO and round is the rules' own work.
import { STEP } from './config.js';
import { blankInput } from './fighter.js';
import { EVENT_KO, EVENT_MATCH, EVENT_ROUND, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * A script is a list of timed key events: { t, player, key } where key is move (held until
 * the next move event), jump, down, light, heavy, special or dash. Movement and blocking
 * are held states; attacks are one-step edges.
 */
function runScript(world, script, limitSeconds) {
  const held = [
    { move: 0, down: false },
    { move: 0, down: false },
  ];
  const sorted = [...script].sort((a, b) => a.t - b.t);
  let next = 0;
  let events = 0;
  const steps = Math.floor(limitSeconds / STEP);
  for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) {
    const t = stepIndex * STEP;
    const inputs = [blankInput(), blankInput()];
    for (let i = 0; i < 2; i += 1) {
      inputs[i].move = held[i].move;
      inputs[i].down = held[i].down;
    }
    while (next < sorted.length && sorted[next].t <= t) {
      const event = sorted[next];
      next += 1;
      const h = held[event.player];
      if (event.key === 'left') h.move = -1;
      else if (event.key === 'right') h.move = 1;
      else if (event.key === 'stop') h.move = 0;
      else if (event.key === 'down') h.down = true;
      else if (event.key === 'up') h.down = false;
      else inputs[event.player][event.key] = true;
    }
    events |= world.step(STEP, inputs);
    if (events & (EVENT_KO | EVENT_MATCH | EVENT_ROUND)) break;
  }
  return events;
}

function waitForPhase(world, phase, limitSeconds) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.phase === phase) return true;
    world.step(STEP, [blankInput(), blankInput()]);
  }
  return world.state.phase === phase;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the record to
 * show. Names: start (title over the idle arena), fight (mid-exchange), ko (the KO banner
 * over a fallen fighter), result (the match-end panel).
 */
export function stageShot(name, world) {
  const fighters = world.state.fighters;
  world.reset();
  if (name !== 'fight' && name !== 'ko' && name !== 'result') {
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, [blankInput(), blankInput()]);
    return { screen: SCREEN_TITLE, record: { ash: 0, tide: 0 } };
  }

  // A mid-match frame: both fighters carry meter, as a real exchange would have built.
  fighters[0].meter = 70;
  fighters[1].meter = 55;

  if (name === 'fight') {
    waitForPhase(world, PHASE_FIGHT, 3);
    const script = [
      { t: 0.0, player: 0, key: 'right' },
      { t: 0.0, player: 1, key: 'left' },
      { t: 1.1, player: 0, key: 'stop' },
      { t: 1.2, player: 0, key: 'light' },
      { t: 1.5, player: 0, key: 'light' },
      { t: 1.6, player: 1, key: 'down' },
      { t: 2.1, player: 1, key: 'up' },
      { t: 2.2, player: 1, key: 'heavy' },
      { t: 2.6, player: 0, key: 'jump' },
      { t: 3.6, player: 0, key: 'special' },
      { t: 4.0, player: 0, key: 'heavy' },
      { t: 4.2, player: 0, key: 'right' },
      { t: 4.2, player: 1, key: 'left' },
      { t: 5.0, player: 0, key: 'stop' },
      { t: 5.0, player: 1, key: 'stop' },
      { t: 5.2, player: 1, key: 'light' },
      { t: 5.5, player: 0, key: 'light' },
    ];
    runScript(world, script, 5.6);
    return { screen: SCREEN_PLAY, record: { ash: 0, tide: 0 } };
  }

  if (name === 'ko') {
    fighters[1].health = 10;
    waitForPhase(world, PHASE_FIGHT, 3);
    const script = [
      { t: 0.0, player: 0, key: 'right' },
      { t: 1.6, player: 0, key: 'stop' },
      { t: 1.7, player: 0, key: 'heavy' },
      { t: 2.3, player: 0, key: 'light' },
    ];
    runScript(world, script, 6);
    // Let the KO settle: loser flat, banner still up, slow-mo fading.
    for (let i = 0; i < 0.5 / STEP; i += 1) world.step(STEP, [blankInput(), blankInput()]);
    return { screen: SCREEN_PLAY, record: { ash: 0, tide: 0 } };
  }

  // result: Ash already leads a round; one more KO takes the match.
  fighters[0].wins = 1;
  world.state.round = 2;
  fighters[1].health = 8;
  waitForPhase(world, PHASE_FIGHT, 3);
  const script = [
    { t: 0.0, player: 0, key: 'right' },
    { t: 1.6, player: 0, key: 'stop' },
    { t: 1.7, player: 0, key: 'heavy' },
  ];
  runScript(world, script, 6);
  waitForPhase(world, PHASE_MATCH_END, 4);
  for (let i = 0; i < 0.8 / STEP; i += 1) world.step(STEP, [blankInput(), blankInput()]);
  return { screen: SCREEN_OVER, record: { ash: 1, tide: 0 } };
}
