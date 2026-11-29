// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world with scripted inputs, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
//   shot=start  character select, P1 locked on EMBER, P2 browsing FROST
//   shot=play   mid-fight: both fighters trading blows, health bars part-drained
//   shot=end    the KO: P2 down, K.O. banner, EMBER ahead on rounds
import { STEP } from './config.js';
import { blankInput } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SELECT } from './render.js';

/** A simple deterministic fight policy: close the gap, then trade blows. */
function policy(world, me, stepIndex, aggressive) {
  const input = blankInput();
  const f = world.fighters[me];
  const foe = world.fighters[1 - me];
  const gap = Math.abs(foe.x - f.x);
  const dir = foe.x > f.x ? 1 : -1;
  if (f.state === 'hit' || f.state === 'attack') return input;
  if (gap > 95) {
    if (dir > 0) input.right = true; else input.left = true;
    if (aggressive && stepIndex % 90 === 0) input.jump = true;
  } else {
    // In range: trade blows, P2 guards most of the time.
    if (!aggressive && stepIndex % 10 < 7) { input.block = true; return input; }
    if (stepIndex % 2 === 1) return input; // pace the attacks: a beat between blows
    if (stepIndex % 6 === 0) input.punch = true;
    else if (stepIndex % 6 === 2) input.kick = true;
    else if (f.meter >= 50) input.special = true;
    else input.punch = true;
  }
  return input;
}

function stepN(world, seconds, p1Aggressive, p2Aggressive) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    const in1 = policy(world, 0, i, p1Aggressive);
    const in2 = policy(world, 1, i, p2Aggressive);
    world.step(STEP, in1, in2);
    if (world.phase === 'roundEnd' || world.phase === 'matchEnd') break;
  }
}

/**
 * Set `world` to the named scene and return what the renderer needs to draw it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.resetMatch(0, 3);
    // Skip the intro banner so the frame is pure fighting.
    world.phase = 'fight'; world.phaseT = 0; world.banner = '';
    stepN(world, 5, true, false);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.resetMatch(0, 3);
    world.phase = 'fight'; world.phaseT = 0; world.banner = '';
    // Fight until the KO lands (or 40 simulated seconds, whichever first).
    let guard = 0;
    while (world.phase !== 'roundEnd' && guard < Math.round(40 / STEP)) {
      const i = guard;
      world.step(STEP, policy(world, 0, i, true), policy(world, 1, i, false));
      guard += 1;
    }
    if (world.phase !== 'roundEnd') {
      // The scripted bout stalled: finish it through the same hit path.
      world.fighters[1].hp = 4;
      world.fighters[1].blocking = false;
      world.fighters[0].state = 'idle';
      const hit = blankInput(); hit.kick = true;
      for (let i = 0; i < 120 && world.phase !== 'roundEnd'; i++) world.step(STEP, hit, blankInput());
    }
    return { screen: SCREEN_PLAY };
  }
  // start (default): the character select, P1 locked, P2 browsing.
  return { screen: SCREEN_SELECT, picks: [0, 3], locked: [true, false] };
}
