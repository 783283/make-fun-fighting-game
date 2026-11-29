// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and match over. A KO
// slows the world to a third of its speed while the banner is up.
//
// ?seed=N fixes the random stream. ?shot=start|fight|ko|result (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_ROUND, EVENT_SPECIAL, EVENT_TIMEOUT, PHASE_MATCH_END } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readRecord() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? 'null');
    if (parsed && Number.isInteger(parsed.ash) && Number.isInteger(parsed.tide)) return parsed;
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
  return { ash: 0, tide: 0 };
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // See readRecord.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.record);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();

  // The driver and the play-test read this; it is the whole match in one object.
  function publishDebug() {
    const s = world.state;
    window.__fight = {
      screen,
      phase: s.phase,
      round: s.round,
      timer: Math.max(0, Math.ceil(s.timer)),
      banner: s.banner,
      p1hp: s.fighters[0].health,
      p2hp: s.fighters[1].health,
      p1meter: s.fighters[0].meter,
      p2meter: s.fighters[1].meter,
      p1wins: s.fighters[0].wins,
      p2wins: s.fighters[1].wins,
      p1state: s.fighters[0].state,
      p2state: s.fighters[1].state,
      p1x: Math.round(s.fighters[0].x),
      p2x: Math.round(s.fighters[1].x),
      winner: s.winner,
      projectiles: s.projectiles.filter((p) => p.active).length,
    };
  }

  // Screen readers (and anyone watching the page's text) hear the screen changes and KOs.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Fight! Ash versus Tide. First to 2 rounds.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const winner = world.state.winner;
    if (winner === 0) record.ash += 1;
    else if (winner === 1) record.tide += 1;
    saveRecord(record);
    const name = winner === 0 ? 'Ash' : 'Tide';
    announce(`${name} wins the match. Record Ash ${record.ash}, Tide ${record.tide}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.hit(false);
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_ROUND) audio.bell();
    if (events & EVENT_TIMEOUT) audio.bell();
    if (events & EVENT_KO) audio.ko();
    // The match-end panel waits for the winner banner to play out (see frame()).
    if (events & EVENT_KO) announce('K.O.!');
    else if (events & EVENT_TIMEOUT) announce('Time up.');
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const timeScale = world.state.slowmo > 0 ? 0.35 : 1;
    const events = world.step(STEP * timeScale, input.takeInputs());
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The arena lives behind the title: torches flicker, fighters breathe.
      world.state.elapsed += Math.min(accumulator, MAX_FRAME);
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (world.state.phase === PHASE_MATCH_END && world.state.phaseT <= 0 && screen === SCREEN_PLAY) {
        endMatch();
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, record);
    publishDebug();
  }

  // Leaving the tab pauses a running match rather than letting a round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one screen. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
