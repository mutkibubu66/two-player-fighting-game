// The fight itself: two fighters, rounds, timer, hits, blocks, meter and KO.
// Pure rules, no drawing and no input here — main.js feeds it input each step
// and render.js paints whatever state it holds.
import { CHARACTERS, FIELD, GRAVITY, MAX_HP, MAX_METER, MOVES, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;

const BODY_HALF = 34; // half-width of a fighter's body for push-apart
const FLOOR = FIELD.groundY;

function makeFighter(charIndex, x, facing) {
  const c = CHARACTERS[charIndex];
  return {
    charIndex, x, y: FLOOR, vx: 0, vy: 0, facing,
    hp: MAX_HP, meter: 0, wins: 0,
    state: 'idle', // idle | walk | jump | attack | block | hit | ko | down
    stateT: 0, attack: null, attackT: 0, hasHit: false,
    blocking: false, onGround: true, flash: 0, walkPhase: 0,
  };
}

export function createWorld() {
  const world = {
    fighters: [makeFighter(0, 420, 1), makeFighter(1, 860, -1)],
    picks: [0, 1],
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    banner: '',
    winner: -1,
    particles: [],
    floats: [],
    shake: 0,
    slowmo: 0,
    time: 0,

    resetMatch(p1, p2) {
      this.picks = [p1, p2];
      this.fighters[0].wins = 0;
      this.fighters[1].wins = 0;
      this.round = 1;
      this.winner = -1;
      this.startRound();
    },

    startRound() {
      this.fighters[0] = makeFighter(this.picks[0], 420, 1);
      this.fighters[1] = makeFighter(this.picks[1], 860, -1);
      this.fighters[0].wins = this._wins0 ?? 0;
      this.fighters[1].wins = this._wins1 ?? 0;
      this.timer = ROUND_TIME;
      this.phase = 'intro';
      this.phaseT = 0;
      this.banner = `ROUND ${this.round}`;
      this.particles = [];
      this.floats = [];
      this.shake = 0;
      this.slowmo = 0;
    },

    // Save wins across rounds without carrying hp/meter.
    _syncWins() {
      this._wins0 = this.fighters[0].wins;
      this._wins1 = this.fighters[1].wins;
    },

    reset() {
      this._wins0 = 0;
      this._wins1 = 0;
      this.resetMatch(0, 3);
    },

    step(dt, in1, in2) {
      this.time += dt;
      const scale = this.slowmo > 0 ? 0.25 : 1;
      this.slowmo = Math.max(0, this.slowmo - dt);
      const sdt = dt * scale;
      this.phaseT += dt;

      if (this.phase === 'intro') {
        if (this.phaseT > 0.9 && this.banner !== 'FIGHT!') this.banner = 'FIGHT!';
        if (this.phaseT > 1.6) { this.phase = 'fight'; this.banner = ''; }
      } else if (this.phase === 'fight') {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.timer = 0;
          this.endRound(this.fighters[0].hp === this.fighters[1].hp ? -1
            : this.fighters[0].hp > this.fighters[1].hp ? 0 : 1, 'TIME UP');
          return 0;
        }
      } else if (this.phase === 'roundEnd') {
        this.updateFx(sdt);
        if (this.phaseT > 2.4) {
          if (this.winner >= 0) { this.phase = 'matchEnd'; this.phaseT = 0; }
          else { this.round += 1; this._syncWins(); this.startRound(); return EVENT_ROUND; }
        }
        return 0;
      } else if (this.phase === 'matchEnd') {
        this.updateFx(sdt);
        return 0;
      }

      const inputs = this.phase === 'intro' ? [blankInput(), blankInput()] : [in1, in2];
      let events = 0;
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        const foe = this.fighters[1 - i];
        f.facing = f.x < foe.x ? 1 : -1;
        events |= this.stepFighter(f, foe, inputs[i], sdt);
      }
      this.separate();
      events |= this.resolveHits();
      this.updateFx(sdt);
      this.shake = Math.max(0, this.shake - dt * 30);
      return events;
    },

    stepFighter(f, foe, input, dt) {
      const c = CHARACTERS[f.charIndex];
      f.flash = Math.max(0, f.flash - dt * 4);
      f.stateT += dt;
      if (f.state === 'ko' || f.state === 'down') {
        // A knocked-out fighter still falls to the floor, then stays down.
        f.flash = Math.max(0, f.flash - dt * 4);
        f.vy += GRAVITY * dt;
        f.y += f.vy * dt;
        if (f.y >= FLOOR) { f.y = FLOOR; f.vy = 0; f.state = 'down'; }
        return 0;
      }
      if (f.state === 'hit') {
        if (f.stateT >= f.stunT) { f.state = 'idle'; f.stateT = 0; }
      } else if (f.state === 'attack') {
        f.attackT += dt;
        const mv = MOVES[f.attack];
        if (f.attack === 'special' && f.attackT < mv.startup) f.vx = f.facing * mv.dash;
        else if (f.onGround) f.vx = 0;
        if (f.attackT >= mv.startup + mv.active + mv.recover) {
          f.state = 'idle'; f.stateT = 0; f.attack = null;
        }
      } else {
        // Grounded, actionable.
        f.blocking = !!input.block && f.onGround;
        f.state = f.blocking ? 'block' : 'idle';
        if (input.jump && f.onGround) {
          f.vy = -c.jump; f.onGround = false; f.state = 'jump';
          this.dust(f.x, FLOOR, 6);
        } else if (input.left || input.right) {
          const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
          if (!f.blocking) {
            f.vx = dir * c.speed * (f.onGround ? 1 : 0.7);
            f.state = 'walk';
            f.walkPhase += dt * 10;
            if (f.onGround && Math.random() < dt * 3) this.dust(f.x, FLOOR, 1);
          } else f.vx = 0;
        } else f.vx = 0;
        if (f.onGround && !f.blocking) {
          if (input.punch) this.startAttack(f, 'punch');
          else if (input.kick) this.startAttack(f, 'kick');
          else if (input.special && f.meter >= MOVES.special.cost) this.startAttack(f, 'special');
        }
      }
      // Integrate.
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y >= FLOOR) { f.y = FLOOR; f.vy = 0; if (!f.onGround) { f.onGround = true; this.dust(f.x, FLOOR, 5); if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; } } }
      f.x = Math.max(60, Math.min(FIELD.width - 60, f.x));
      return 0;
    },

    startAttack(f, kind) {
      const mv = MOVES[kind];
      f.state = 'attack'; f.stateT = 0; f.attack = kind; f.attackT = 0; f.hasHit = false;
      if (kind === 'special') f.meter -= mv.cost;
      f.vx = 0;
    },

    separate() {
      const [a, b] = this.fighters;
      const min = BODY_HALF * 2 - 6;
      const overlap = min - Math.abs(a.x - b.x);
      if (overlap > 0 && a.y > FLOOR - 200 && b.y > FLOOR - 200) {
        const push = overlap / 2;
        const dir = a.x < b.x ? 1 : -1;
        a.x = Math.max(60, a.x - dir * push);
        b.x = Math.min(FIELD.width - 60, b.x + dir * push);
      }
    },

    resolveHits() {
      let events = 0;
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        const foe = this.fighters[1 - i];
        if (f.state !== 'attack' || f.hasHit) continue;
        const mv = MOVES[f.attack];
        if (f.attackT < mv.startup || f.attackT > mv.startup + mv.active) continue;
        const c = CHARACTERS[f.charIndex];
        const reach = mv.range * c.reach;
        const gap = Math.abs(foe.x - f.x);
        const inFront = Math.sign(foe.x - f.x) === f.facing || gap < 30;
        const heightOk = Math.abs(foe.y - f.y) < 150;
        if (!inFront || !heightOk || gap > reach + BODY_HALF) continue;
        f.hasHit = true;
        const dmg = Math.round(mv.dmg * c.power);
        if (foe.blocking && foe.onGround) {
          foe.hp = Math.max(1, foe.hp - 1); // chip damage, never KOs
          foe.vx = f.facing * 160;
          foe.meter = Math.min(MAX_METER, foe.meter + 4);
          this.sparks((f.x + foe.x) / 2, foe.y - 110, '#9fd8ff', 6);
          this.floats.push({ x: foe.x, y: foe.y - 170, text: 'BLOCK', color: '#9fd8ff', t: 0 });
          events |= EVENT_BLOCK;
        } else {
          foe.hp = Math.max(0, foe.hp - dmg);
          foe.meter = Math.min(MAX_METER, foe.meter + 6);
          f.meter = Math.min(MAX_METER, f.meter + mv.meter);
          foe.state = 'hit'; foe.stateT = 0; foe.stunT = mv.stun;
          foe.vx = f.facing * mv.knock;
          foe.vy = f.attack === 'special' ? -260 : foe.vy;
          if (f.attack === 'special') foe.onGround = false;
          foe.flash = 1;
          const hx = foe.x - f.facing * 20;
          this.sparks(hx, foe.y - 110, f.attack === 'special' ? '#ffd23c' : '#ff8a5c', f.attack === 'special' ? 22 : 12);
          this.floats.push({ x: foe.x, y: foe.y - 175, text: `-${dmg}`, color: '#ffffff', t: 0 });
          this.shake = f.attack === 'special' ? 14 : 7;
          if (f.attack === 'special') this.slowmo = 0.18;
          events |= EVENT_HIT;
          if (foe.hp <= 0) {
            foe.state = 'ko'; foe.stateT = 0; foe.vy = -520; foe.onGround = false;
            this.slowmo = 0.7;
            this.shake = 18;
            this.endRound(i, 'K.O.!');
            events |= EVENT_KO;
          }
        }
      }
      return events;
    },

    endRound(winnerIndex, banner) {
      this._syncWins();
      if (winnerIndex >= 0) this.fighters[winnerIndex].wins += 1;
      this._syncWins();
      this.phase = 'roundEnd';
      this.phaseT = 0;
      this.banner = banner;
      if (winnerIndex >= 0 && this.fighters[winnerIndex].wins >= ROUNDS_TO_WIN) {
        this.winner = winnerIndex;
      }
    },

    updateFx(dt) {
      for (const p of this.particles) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const fl of this.floats) { fl.y -= 40 * dt; fl.t += dt; }
      this.floats = this.floats.filter((fl) => fl.t < 0.9);
    },

    sparks(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 120 + Math.random() * 320;
        this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 0.35 + Math.random() * 0.25, color, size: 2 + Math.random() * 4 });
      }
    },

    dust(x, y, n) {
      for (let i = 0; i < n; i++) {
        this.particles.push({ x: x + (Math.random() - 0.5) * 40, y: y - 4, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 60, life: 0.4, color: '#8a739e', size: 3 + Math.random() * 3 });
      }
    },
  };
  return world;
}

/** A blank input (no keys) — the shape main.js and shots.js both feed in. */
export function blankInput() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}
