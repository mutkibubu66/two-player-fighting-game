// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, character
// select, fight, and match over (plus pause).
//
// ?shot=start|play|end stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { CHARACTERS, RECORD_KEY, STEP } from './config.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, blankInput } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createSounds } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const sounds = createSounds();

function readRecord() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? 'null');
    if (raw && Number.isInteger(raw.p1Wins) && Number.isInteger(raw.p2Wins)) return raw;
  } catch { /* storage off: no record */ }
  return { p1Wins: 0, p2Wins: 0 };
}

function saveRecord(record) {
  try { window.localStorage.setItem(RECORD_KEY, JSON.stringify(record)); } catch { /* private window */ }
}

let record = readRecord();
// Ghost health bars trail the real ones so damage reads clearly.
let ghosts = [100, 100];

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  ghosts = [world.fighters[0].hp, world.fighters[1].hp];
  const data = {
    picks: scene.picks ?? world.picks,
    locked: scene.locked ?? [false, false],
    ghosts, record,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, data, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let picks = [0, 1];
  let locked = [false, false];
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function startSelect() {
    picks = [0, 1];
    locked = [false, false];
    screen = SCREEN_SELECT;
    announce('Choose your fighter. Player 1 uses A and D, then F. Player 2 uses arrow keys, then comma.');
  }

  function startMatch() {
    world.resetMatch(picks[0], picks[1]);
    ghosts = [100, 100];
    screen = SCREEN_PLAY;
    sounds.bell();
    announce(`Round 1. ${CHARACTERS[picks[0]].name} versus ${CHARACTERS[picks[1]].name}. Fight!`);
  }

  function endMatch() {
    record = { p1Wins: record.p1Wins + (world.winner === 0 ? 1 : 0), p2Wins: record.p2Wins + (world.winner === 1 ? 1 : 0) };
    saveRecord(record);
    screen = SCREEN_OVER;
    sounds.win();
    announce(`${CHARACTERS[world.fighters[world.winner].charIndex].name} wins the match. Press Enter for a rematch.`);
  }

  function handleSelect(in1, in2) {
    // P1 browses with A/D, locks with F; P2 browses with arrows, locks with comma.
    // Browsing uses rising edges so a quick tap between two frames still counts.
    if (!locked[0]) {
      if (in1.leftPressed) { picks[0] = (picks[0] + 3) % 4; sounds.select(); }
      if (in1.rightPressed) { picks[0] = (picks[0] + 1) % 4; sounds.select(); }
      if (in1.punch) { locked[0] = true; sounds.select(); }
    }
    if (!locked[1]) {
      if (in2.leftPressed) { picks[1] = (picks[1] + 3) % 4; sounds.select(); }
      if (in2.rightPressed) { picks[1] = (picks[1] + 1) % 4; sounds.select(); }
      if (in2.punch) { locked[1] = true; sounds.select(); }
    }
    if (locked[0] && locked[1]) startMatch();
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sounds.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) { sounds.unlock(); sounds.select(); startSelect(); }
    } else if (screen === SCREEN_SELECT) {
      if (actions & ACTION_CONFIRM && locked[0] && locked[1]) startMatch();
      else handleSelect(input.player1(), input.player2());
    } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE) {
        paused = !paused;
        screen = paused ? SCREEN_PAUSED : SCREEN_PLAY;
        announce(paused ? 'Paused. Press P to resume.' : 'Fighting.');
      }
      if (!paused) {
        accumulator += dt;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.step(STEP,
            screen === SCREEN_PLAY ? input.player1() : blankInput(),
            screen === SCREEN_PLAY ? input.player2() : blankInput());
          if (events & EVENT_HIT) sounds.punch();
          if (events & EVENT_BLOCK) sounds.block();
          if (events & EVENT_KO) sounds.ko();
          if (world.phase === 'matchEnd' && screen === SCREEN_PLAY) endMatch();
        }
        // Ghost bars ease toward real health.
        for (let i = 0; i < 2; i++) {
          const hp = world.fighters[i].hp;
          ghosts[i] = ghosts[i] > hp ? Math.max(hp, ghosts[i] - dt * 30) : hp;
        }
      }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startMatch();
      else if (actions & ACTION_PAUSE) startSelect(); // Esc back to select
    }
    renderer.draw(world, screen, { picks, locked, ghosts, record }, world.time + (screen === SCREEN_TITLE || screen === SCREEN_SELECT ? performance.now() / 1000 : 0));
    requestAnimationFrame(frame);
  }

  announce('Clash of Sparks. Press Enter to choose your fighters.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
