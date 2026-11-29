// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The stage is a dusk arena — gradient sky, low sun, rooftop silhouettes, burning
// torches and a plank floor — and the fighters are drawn as vector characters, distinct in
// silhouette and colour: Ash, lean and crimson with a trailing headband, and Tide, broad
// and teal with a hood. Flat shapes and canvas text only; no images, no fonts to load.

import { FIELD, FIGHTERS, FONT, MAX_HEALTH, MAX_METER, PALETTE, ROUNDS_TO_WIN } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 880, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const timerLabel = cachedLabel('');
  const recordLabel = cachedLabel('Record  ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawStage(state, time) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    circle(980, 190, 64, PALETTE.sun);
    circle(980, 190, 46, '#ffcf6b');

    // Rooftop silhouettes, far and near.
    context.fillStyle = PALETTE.skylineFar;
    const far = [0, 90, 150, 60, 260, 120, 340, 70, 470, 110, 560, 60, 700, 130, 800, 80, 920, 120, 1010, 70, 1130, 110, 1280];
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let i = 0; i < far.length; i += 2) context.lineTo(far[i], FIELD.groundY - far[i + 1]);
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.skylineNear;
    const near = [0, 40, 120, 90, 210, 50, 330, 100, 430, 55, 560, 95, 660, 45, 790, 90, 900, 50, 1020, 95, 1140, 55, 1280];
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let i = 0; i < near.length; i += 2) context.lineTo(near[i], FIELD.groundY - near[i + 1]);
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();

    // Plank floor.
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, PALETTE.ground);
    rect(0, FIELD.groundY, FIELD.width, 6, PALETTE.groundTop);
    context.fillStyle = PALETTE.plank;
    for (let x = 0; x < FIELD.width; x += 96) context.fillRect(x, FIELD.groundY + 6, 2, FIELD.height - FIELD.groundY - 6);
    context.fillRect(0, FIELD.groundY + 52, FIELD.width, 2);

    // Torches at both ends, flames flickering with the seeded clock.
    drawTorch(96, time);
    drawTorch(FIELD.width - 96, time);
  }

  function drawTorch(x, time) {
    rect(x - 4, FIELD.groundY - 86, 8, 86, '#5a3a22');
    circle(x, FIELD.groundY - 88, 10, '#2c1c10');
    const flicker = Math.sin(time * 11 + x) * 3 + Math.sin(time * 23 + x * 2) * 2;
    context.fillStyle = PALETTE.torch;
    context.beginPath();
    context.moveTo(x - 9, FIELD.groundY - 88);
    context.quadraticCurveTo(x - 12, FIELD.groundY - 118 - flicker, x, FIELD.groundY - 128 - flicker);
    context.quadraticCurveTo(x + 12, FIELD.groundY - 118 - flicker, x + 9, FIELD.groundY - 88);
    context.closePath();
    context.fill();
    circle(x, FIELD.groundY - 100, 6, '#ffe14d');
  }

  function drawShadow(fighter) {
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(fighter.x, FIELD.groundY + 12, 44, 8, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** One fighter, drawn in local space: origin at the feet, +x forward, y up. */
  function drawFighter(fighter, time) {
    const def = fighter.def;
    const bob = Math.sin(time * 3 + fighter.index * 2.4) * 2;
    const walkSwing = Math.sin(fighter.walkPhase) * 10;
    context.save();
    context.translate(fighter.x, fighter.y);
    if (fighter.state === 'ko') context.rotate(-fighter.facing * fighter.koFall * 1.45);
    else if (fighter.state === 'hit') context.rotate(-fighter.facing * 0.22);
    else if (fighter.state === 'heavy') context.rotate(-fighter.facing * 0.12);
    context.scale(fighter.facing, 1);

    const crouch = fighter.state === 'crouch' || fighter.state === 'block';
    const squash = crouch ? 0.68 : 1;
    context.scale(1, squash);
    const hipY = -62 + bob * 0.4;
    const shoulderY = -118 + bob * 0.4;
    const headY = -132 + bob * 0.4;

    // Legs.
    context.strokeStyle = def.pants;
    context.lineWidth = 13;
    context.lineCap = 'round';
    let frontLeg = 0;
    let backLeg = 0;
    if (fighter.state === 'walk') {
      frontLeg = walkSwing;
      backLeg = -walkSwing;
    } else if (fighter.state === 'jump') {
      frontLeg = 14;
      backLeg = -10;
    } else if (fighter.state === 'heavy') {
      frontLeg = 34;
      backLeg = -8;
    } else if (crouch) {
      frontLeg = 12;
      backLeg = -12;
    }
    context.beginPath();
    context.moveTo(0, hipY);
    context.lineTo(frontLeg + 6, -4);
    context.moveTo(0, hipY);
    context.lineTo(backLeg - 6, -4);
    context.stroke();

    // Torso.
    context.fillStyle = def.body;
    context.beginPath();
    context.moveTo(-16, hipY);
    context.lineTo(-19, shoulderY);
    context.lineTo(19, shoulderY);
    context.lineTo(16, hipY);
    context.closePath();
    context.fill();
    // Belt and trim.
    rect(-17, hipY - 12, 34, 8, def.trim);
    rect(-19, shoulderY + 2, 38, 5, def.trim);

    // Head.
    circle(2, headY, 15, def.skin);
    if (fighter.index === 0) {
      // Ash: crimson headband, ends trailing behind.
      rect(-14, headY - 8, 32, 6, def.body);
      const wave = Math.sin(time * 6 + fighter.index) * 5;
      context.strokeStyle = def.body;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(-13, headY - 5);
      context.quadraticCurveTo(-30, headY - 2 + wave, -44, headY + 4 + wave);
      context.stroke();
    } else {
      // Tide: teal hood over the head, wider shoulders.
      context.fillStyle = def.body;
      context.beginPath();
      context.arc(2, headY - 2, 18, Math.PI * 0.95, Math.PI * 2.05);
      context.closePath();
      context.fill();
      rect(-24, shoulderY - 4, 48, 10, def.body);
    }
    // Eyes: determined, or crossed out when KO'd.
    if (fighter.state === 'ko') {
      context.strokeStyle = '#1c1210';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(6, headY - 4);
      context.lineTo(12, headY + 2);
      context.moveTo(12, headY - 4);
      context.lineTo(6, headY + 2);
      context.stroke();
    } else {
      circle(10, headY - 2, 2.2, '#1c1210');
    }

    // Arms by pose.
    context.strokeStyle = def.body;
    context.lineWidth = 11;
    if (fighter.state === 'light') {
      // Jab: front arm straight out.
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(52, shoulderY + 2);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(-2, shoulderY + 26);
      context.stroke();
      circle(54, shoulderY + 2, 7, def.skin);
    } else if (fighter.state === 'heavy') {
      // Roundhouse: front leg extended high, arms swung back for balance.
      context.strokeStyle = def.pants;
      context.beginPath();
      context.moveTo(0, hipY);
      context.lineTo(58, -34);
      context.stroke();
      circle(60, -34, 7, def.pants);
      context.strokeStyle = def.body;
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(-16, shoulderY + 22);
      context.stroke();
    } else if (fighter.state === 'special') {
      // Both palms forward, ember gathering between them.
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(44, shoulderY - 2);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(40, shoulderY + 14);
      context.stroke();
      const glow = 10 + Math.sin(time * 14) * 3;
      circle(50, shoulderY + 6, glow, PALETTE.sun);
      circle(50, shoulderY + 6, glow * 0.55, '#fff3c4');
    } else if (crouch) {
      // Guard: forearms crossed in front of the face.
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(26, shoulderY - 14);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(22, shoulderY - 6);
      context.stroke();
    } else if (fighter.state === 'hit') {
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(-14, shoulderY - 12);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(-20, shoulderY + 20);
      context.stroke();
    } else if (fighter.state === 'win') {
      // Victor's fist raised.
      const raise = Math.sin(time * 4) * 3;
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(26, shoulderY - 52 + raise);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(-16, shoulderY + 24);
      context.stroke();
      circle(26, shoulderY - 54 + raise, 7, def.skin);
    } else if (fighter.state === 'jump') {
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(22, shoulderY - 26);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(-20, shoulderY - 18);
      context.stroke();
    } else {
      // Guard stance: fists up, front fist forward.
      const guardBob = Math.sin(time * 3 + fighter.index * 2.4) * 2;
      context.beginPath();
      context.moveTo(8, shoulderY + 8);
      context.lineTo(24, shoulderY - 6 + guardBob);
      context.moveTo(-8, shoulderY + 8);
      context.lineTo(14, shoulderY + 16);
      context.stroke();
      circle(25, shoulderY - 7 + guardBob, 6, def.skin);
    }
    context.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const owner = state.fighters[p.owner];
      circle(p.x, p.y, 16, owner.def.accent);
      circle(p.x, p.y, 10, '#fff3c4');
      circle(p.x, p.y, 5, '#ffffff');
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 0) {
        context.strokeStyle = `rgba(255, 225, 77, ${alpha})`;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(p.x - p.size, p.y);
        context.lineTo(p.x + p.size, p.y);
        context.moveTo(p.x, p.y - p.size);
        context.lineTo(p.x, p.y + p.size);
        context.stroke();
      } else if (p.kind === 1) {
        context.fillStyle = `rgba(201, 177, 140, ${alpha * 0.8})`;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = `rgba(255, 154, 60, ${alpha})`;
        context.beginPath();
        context.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function healthBar(x, y, width, fighter, flip) {
    const ratio = Math.max(0, fighter.health / MAX_HEALTH);
    rect(x - 3, y - 3, width + 6, 26, '#0d0a14');
    rect(x, y, width, 20, PALETTE.healthBack);
    const fillWidth = Math.floor(width * ratio);
    const color = ratio < 0.25 ? PALETTE.healthLow : ratio < 0.55 ? PALETTE.healthMid : PALETTE.healthFull;
    if (flip) rect(x + width - fillWidth, y, fillWidth, 20, color);
    else rect(x, y, fillWidth, 20, color);
    // Damage ticks.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 1; i < 10; i += 1) context.fillRect(x + (width / 10) * i, y, 1, 20);
  }

  function meterBar(x, y, width, fighter, flip) {
    const ratio = Math.max(0, fighter.meter / MAX_METER);
    rect(x - 2, y - 2, width + 4, 12, '#0d0a14');
    rect(x, y, width, 8, '#12202e');
    const fillWidth = Math.floor(width * ratio);
    const color = ratio >= 1 ? PALETTE.meterFull : PALETTE.meter;
    if (flip) rect(x + width - fillWidth, y, fillWidth, 8, color);
    else rect(x, y, fillWidth, 8, color);
    if (ratio >= 1) text('MAX', flip ? x - 8 : x + width + 8, y + 9, 13, PALETTE.meterFull, flip ? 'right' : 'left', 'bold ');
  }

  function drawHud(state) {
    const a = state.fighters[0];
    const b = state.fighters[1];
    text(FIGHTERS[0].name, 24, 18, 26, FIGHTERS[0].trim, 'left', 'bold ');
    text(FIGHTERS[1].name, FIELD.width - 24, 18, 26, FIGHTERS[1].trim, 'right', 'bold ');
    healthBar(24, 28, 480, a, false);
    healthBar(FIELD.width - 24 - 480, 28, 480, b, true);
    meterBar(24, 58, 240, a, false);
    meterBar(FIELD.width - 24 - 240, 58, 240, b, true);
    // Round-win orbs.
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      circle(24 + i * 26, 88, 9, i < a.wins ? PALETTE.banner : '#3a2a20');
      circle(FIELD.width - 24 - i * 26, 88, 9, i < b.wins ? PALETTE.banner : '#3a2a20');
    }
    // Timer.
    circle(FIELD.width / 2, 52, 34, '#0d0a14');
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(FIELD.width / 2, 52, 34, 0, Math.PI * 2);
    context.stroke();
    text(timerLabel(Math.max(0, Math.ceil(state.timer))), FIELD.width / 2, 62, 32, PALETTE.timer, 'center', 'bold ');
    text(`ROUND ${state.round}`, FIELD.width / 2, 104, 18, PALETTE.muted, 'center');
  }

  function drawBanner(state) {
    if (state.bannerT <= 0 || !state.banner) return;
    const pop = 1 + Math.max(0, state.bannerT - 0.4) * 0.12;
    const size = state.banner === 'K.O.!' ? 110 : 72;
    context.save();
    context.translate(FIELD.width / 2, 300);
    context.scale(pop, pop);
    context.textAlign = 'center';
    context.font = `bold ${size}px ${FONT}`;
    context.lineWidth = 10;
    context.strokeStyle = 'rgba(13,10,20,0.85)';
    context.strokeText(state.banner, 0, 0);
    context.fillStyle = state.banner === 'K.O.!' ? PALETTE.ko : PALETTE.banner;
    context.fillText(state.banner, 0, 0);
    context.restore();
  }

  function drawControlsHint() {
    context.textBaseline = 'alphabetic';
    text('P1  A/D move · W jump · S block · F jab · G kick · H ember bolt · Q dash', 24, FIELD.height - 16, 15, PALETTE.muted, 'left');
    text('P2  ←/→ move · ↑ jump · ↓ block · , jab · . kick · / ember bolt · Shift dash', FIELD.width - 24, FIELD.height - 16, 15, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,10,20,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center', 'bold ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.banner, 'center');
  }

  const TITLE_LINES = [
    'Two fighters, one screen, no mercy.',
    'Ash, ember of the North Gate, vs Tide,',
    'warden of the Still Water.',
    'First to 2 rounds wins. 60 seconds a round.',
    'P1: A/D move · W jump · S block · F jab · G kick · H bolt · Q dash',
    'P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / bolt · Shift dash',
    'Click left / right half to jab. P pauses · M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The embers wait for you.'];

  /** Paint one frame: the stage, the fighters, the HUD, then a banner or a panel. */
  function draw(state, screen, record) {
    const time = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.sin(time * 91) * state.shake) / 2 : 0;
    const shakeY = state.shake > 0 ? (Math.cos(time * 113) * state.shake) / 2 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawStage(state, time);
    drawShadow(state.fighters[0]);
    drawShadow(state.fighters[1]);
    drawFighter(state.fighters[0], time);
    drawFighter(state.fighters[1], time);
    drawProjectiles(state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[7] = recordLabel(`Ash ${record.ash} — ${record.tide} Tide`);
      drawPanel('EMBER CLASH', TITLE_LINES, 'Press Space or click to fight');
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PLAY) {
      drawControlsHint();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
      return;
    }
    if (screen === SCREEN_OVER) {
      const winner = state.fighters[state.winner] || state.fighters[0];
      const loser = state.fighters[1 - state.winner] || state.fighters[1];
      const lines = [
        `${winner.def.name} takes the match, ${winner.wins} rounds to ${loser.wins}.`,
        `${winner.def.title}.`,
        recordLabel(`Ash ${record.ash} — ${record.tide} Tide`),
        '',
      ];
      drawPanel(`${winner.def.name.toUpperCase()} WINS`, lines, 'Press Space or click for a rematch');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
