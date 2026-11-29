// Two players, one keyboard. Held keys steer; one-shot presses (punches, kicks,
// specials, jumps, confirms, pause) are queued as edge flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
import { blankInput } from './world.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

// P1: A/D move, W jump, S block, F punch, G kick, H special.
// P2: arrows move/jump/block, Comma punch, Period kick, Slash special.
const P1 = {
  left: new Set(['KeyA']), right: new Set(['KeyD']),
  jump: new Set(['KeyW']), block: new Set(['KeyS']),
  punch: new Set(['KeyF']), kick: new Set(['KeyG']), special: new Set(['KeyH']),
};
const P2 = {
  left: new Set(['ArrowLeft']), right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']), block: new Set(['ArrowDown']),
  punch: new Set(['Comma']), kick: new Set(['Period']), special: new Set(['Slash']),
};
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput() {
  const held1 = { left: false, right: false, jump: false, block: false };
  const held2 = { left: false, right: false, jump: false, block: false };
  const edge1 = { punch: false, kick: false, special: false, jump: false, left: false, right: false };
  const edge2 = { punch: false, kick: false, special: false, jump: false, left: false, right: false };
  let actions = 0;

  // Returns true when the code belongs to this player's map.
  function apply(map, held, edge, code, down, repeat) {
    if (map.left.has(code)) { held.left = down; if (down && !repeat) edge.left = true; }
    else if (map.right.has(code)) { held.right = down; if (down && !repeat) edge.right = true; }
    else if (map.jump.has(code)) { held.jump = down; if (down && !repeat) edge.jump = true; }
    else if (map.block.has(code)) held.block = down;
    else if (map.punch.has(code)) { if (down && !repeat) edge.punch = true; }
    else if (map.kick.has(code)) { if (down && !repeat) edge.kick = true; }
    else if (map.special.has(code)) { if (down && !repeat) edge.special = true; }
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (apply(P1, held1, edge1, code, true, event.repeat)) { event.preventDefault(); return; }
    if (apply(P2, held2, edge2, code, true, event.repeat)) { event.preventDefault(); return; }
    if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; event.preventDefault(); }
    else if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; }
  });
  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (apply(P1, held1, edge1, code, false, false)) return;
    apply(P2, held2, edge2, code, false, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    for (const h of [held1, held2]) { h.left = h.right = h.jump = h.block = false; }
  });

  function take(held, edge) {
    const input = blankInput();
    input.left = held.left; input.right = held.right;
    input.jump = held.jump || edge.jump; input.block = held.block;
    input.punch = edge.punch; input.kick = edge.kick; input.special = edge.special;
    // Rising edges for menu browsing: a quick tap between two frames still counts.
    input.leftPressed = edge.left; input.rightPressed = edge.right;
    edge.punch = edge.kick = edge.special = edge.jump = false;
    edge.left = edge.right = false;
    return input;
  }

  return {
    player1() { return take(held1, edge1); },
    player2() { return take(held2, edge2); },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
