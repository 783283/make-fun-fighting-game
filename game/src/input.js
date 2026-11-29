// Keyboard and pointer input for two players on one screen, plus the one-shot presses
// (start, pause, rematch) the loop takes once. Held keys give each fighter a move
// direction and a block; attack, jump and dash keys are edges, queued as one-shot flags
// so a press between two frames is never lost and never counted twice.
//
// Player 1 — A/D move, W jump, S block, F light, G heavy, H special, Q dash.
// Player 2 — ←/→ move, ↑ jump, ↓ block, , light, . heavy, / special, Right Shift dash.
// Mouse — click the left half for Player 1's light attack, the right half for Player 2's;
// a click also confirms on the title and result screens. P or Escape pauses.

import { blankInput } from './fighter.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const P1_LEFT = 'KeyA';
const P1_RIGHT = 'KeyD';
const P1_JUMP = 'KeyW';
const P1_DOWN = 'KeyS';
const P1_LIGHT = 'KeyF';
const P1_HEAVY = 'KeyG';
const P1_SPECIAL = 'KeyH';
const P1_DASH = 'KeyQ';

const P2_LEFT = 'ArrowLeft';
const P2_RIGHT = 'ArrowRight';
const P2_JUMP = 'ArrowUp';
const P2_DOWN = 'ArrowDown';
const P2_LIGHT = 'Comma';
const P2_HEAVY = 'Period';
const P2_SPECIAL = 'Slash';
const P2_DASH = 'ShiftRight';

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  const held = new Set();
  const edges = [blankInput(), blankInput()];
  let actions = 0;

  function press(index, field) {
    edges[index][field] = true;
  }

  function keyIndex(code) {
    switch (code) {
      case P1_LEFT:
      case P1_RIGHT:
      case P1_JUMP:
      case P1_DOWN:
      case P1_LIGHT:
      case P1_HEAVY:
      case P1_SPECIAL:
      case P1_DASH:
        return 0;
      case P2_LEFT:
      case P2_RIGHT:
      case P2_JUMP:
      case P2_DOWN:
      case P2_LIGHT:
      case P2_HEAVY:
      case P2_SPECIAL:
      case P2_DASH:
        return 1;
      default:
        return -1;
    }
  }

  window.addEventListener('keydown', (event) => {
    const index = keyIndex(event.code);
    if (index >= 0) {
      if (!event.repeat) {
        held.add(event.code);
        if (event.code === P1_JUMP || event.code === P2_JUMP) press(index, 'jump');
        else if (event.code === P1_LIGHT || event.code === P2_LIGHT) press(index, 'light');
        else if (event.code === P1_HEAVY || event.code === P2_HEAVY) press(index, 'heavy');
        else if (event.code === P1_SPECIAL || event.code === P2_SPECIAL) press(index, 'special');
        else if (event.code === P1_DASH || event.code === P2_DASH) press(index, 'dash');
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / Math.max(1, rect.width);
    press(x < 0.5 ? 0 : 1, 'light');
    actions |= ACTION_CONFIRM;
  });

  function readHeld(index, left, right, down) {
    const move = (held.has(right) ? 1 : 0) - (held.has(left) ? 1 : 0);
    return { move, down: held.has(down) };
  }

  return {
    /** The two fighters' inputs this frame: held movement/block plus one-shot edges. */
    takeInputs() {
      const inputs = [blankInput(), blankInput()];
      const h0 = readHeld(0, P1_LEFT, P1_RIGHT, P1_DOWN);
      const h1 = readHeld(1, P2_LEFT, P2_RIGHT, P2_DOWN);
      inputs[0].move = h0.move;
      inputs[0].down = h0.down;
      inputs[1].move = h1.move;
      inputs[1].down = h1.down;
      for (let i = 0; i < 2; i += 1) {
        inputs[i].jump = edges[i].jump;
        inputs[i].light = edges[i].light;
        inputs[i].heavy = edges[i].heavy;
        inputs[i].special = edges[i].special;
        inputs[i].dash = edges[i].dash;
        edges[i] = blankInput();
      }
      return inputs;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
