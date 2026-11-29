// Every pixel of CLASH OF SPARKS: the dusk dojo, the fighters, the HUD and the
// screens. All art is drawn with canvas primitives — no image files, no network.
import { CHARACTERS, FIELD, FONT, MAX_HP, MAX_METER, PALETTE, ROUND_TIME } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const W = FIELD.width;
const H = FIELD.height;
const GY = FIELD.groundY;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const s = Math.min(canvas.width / W, canvas.height / H);
    ctx.setTransform(s, 0, 0, s, (canvas.width - W * s) / 2, (canvas.height - H * s) / 2);
  }

  function background(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, GY);
    sky.addColorStop(0, PALETTE.skyTop); sky.addColorStop(0.55, PALETTE.skyMid); sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, GY + 120);
    // Low sun with a slow pulse.
    const pulse = 1 + Math.sin(t * 0.8) * 0.03;
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(640, 470, 86 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,179,71,0.18)';
    ctx.beginPath(); ctx.arc(640, 470, 130 * pulse, 0, Math.PI * 2); ctx.fill();
    // Mountain ridges.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(0, 470); ctx.lineTo(180, 380); ctx.lineTo(360, 480);
    ctx.lineTo(560, 400); ctx.lineTo(760, 490); ctx.lineTo(980, 390); ctx.lineTo(1150, 480); ctx.lineTo(1280, 430);
    ctx.lineTo(1280, GY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(0, 540); ctx.lineTo(240, 470); ctx.lineTo(480, 550);
    ctx.lineTo(720, 480); ctx.lineTo(980, 560); ctx.lineTo(1280, 500); ctx.lineTo(1280, GY); ctx.closePath(); ctx.fill();
    // Torii gate silhouette behind the arena.
    ctx.fillStyle = '#1c1226';
    ctx.fillRect(560, 300, 160, 16); ctx.fillRect(576, 322, 128, 10);
    ctx.fillRect(588, 332, 14, 280); ctx.fillRect(678, 332, 14, 280);
    ctx.fillRect(600, 420, 80, 10);
    // Paper lanterns swaying gently.
    for (const [lx, hue] of [[150, '#ff7a4d'], [1130, '#ff7a4d']]) {
      const sway = Math.sin(t * 1.1 + lx) * 6;
      ctx.strokeStyle = '#241a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 120); ctx.lineTo(lx + sway, 170); ctx.stroke();
      ctx.fillStyle = hue;
      ctx.beginPath(); ctx.ellipse(lx + sway, 205, 26, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,0.85)';
      ctx.beginPath(); ctx.ellipse(lx + sway, 205, 16, 24, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Floor.
    const fl = ctx.createLinearGradient(0, GY, 0, H);
    fl.addColorStop(0, '#2e2138'); fl.addColorStop(1, '#191222');
    ctx.fillStyle = fl; ctx.fillRect(0, GY, W, H - GY);
    ctx.fillStyle = PALETTE.floorLine; ctx.fillRect(0, GY, W, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 12; i++) ctx.fillRect(60 + i * 105, GY + 26 + (i % 3) * 18, 60, 3);
  }

  function shadow(f) {
    const h = Math.max(0, GY - f.y);
    const s = Math.max(0.4, 1 - h / 500);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * s})`;
    ctx.beginPath(); ctx.ellipse(f.x, GY + 8, 46 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawFighter(f, t) {
    const c = CHARACTERS[f.charIndex];
    const dir = f.facing;
    const bob = f.state === 'idle' ? Math.sin(t * 4 + f.x) * 3 : 0;
    const air = GY - f.y; // height above ground
    const hipY = f.y - 78 + bob - (f.state === 'jump' ? 6 : 0);
    const headY = hipY - 52;
    const lean = f.state === 'hit' ? -14 * dir : f.state === 'attack' && f.attack === 'kick' ? 10 * dir : 0;
    const flash = f.flash > 0.3;

    ctx.save();
    if (f.state === 'ko' || f.state === 'down') {
      // Lying flat, face up. (No hit-flash here: the loser stays their own colour.)
      ctx.translate(f.x, GY + 6);
      ctx.rotate(dir * 0.06);
      ctx.fillStyle = c.color;
      rr(ctx, -70, -16, 140, 32, 14); ctx.fill();
      ctx.fillStyle = c.skin;
      ctx.beginPath(); ctx.arc(-78, -4, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.accent; ctx.fillRect(-86, -16, 18, 6);
      ctx.restore();
      return;
    }
    ctx.translate(f.x, 0);
    if (f.state === 'hit') ctx.translate(-dir * 8, 0);
    // Legs.
    const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    const lift = f.state === 'jump' ? -14 : 0;
    limb(ctx, 0, hipY, -14 + step, f.y + lift, 13, c.dark);
    limb(ctx, 0, hipY, 14 - step, f.y + lift, 13, c.dark);
    // Torso (gi top) leaning into the pose.
    limb(ctx, 0, hipY, lean, headY + 18, 26, flash ? '#ffffff' : c.color);
    // Belt.
    ctx.fillStyle = c.dark;
    ctx.fillRect(-16, hipY - 6, 32, 8);
    // Head.
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    ctx.beginPath(); ctx.arc(lean, headY, 17, 0, Math.PI * 2); ctx.fill();
    // Headband + tails.
    ctx.fillStyle = c.accent;
    ctx.fillRect(lean - 17, headY - 12, 34, 6);
    const tail = Math.sin(t * 5 + f.x) * 4;
    ctx.beginPath(); ctx.moveTo(lean - dir * 14, headY - 10); ctx.lineTo(lean - dir * 34, headY - 16 + tail); ctx.lineTo(lean - dir * 30, headY - 4 + tail); ctx.closePath(); ctx.fill();
    // Eyes (one visible, looking toward the foe).
    ctx.fillStyle = '#1a1033';
    ctx.beginPath(); ctx.arc(lean + dir * 7, headY - 2, 2.6, 0, Math.PI * 2); ctx.fill();
    // Arms by state.
    const shoulderY = headY + 22;
    const guardX = dir * 26;
    if (f.state === 'attack' && f.attack === 'punch') {
      const ext = f.attackT < MOVES_STARTUP(f) ? 0.4 : 1;
      limb(ctx, 0, shoulderY, dir * (30 + 52 * ext), shoulderY + 4, 12, c.skin);
      limb(ctx, 0, shoulderY + 8, dir * 18, shoulderY + 22, 11, flash ? '#ffffff' : c.color);
    } else if (f.state === 'attack' && f.attack === 'kick') {
      limb(ctx, 0, shoulderY, guardX * 0.7, shoulderY + 14, 11, flash ? '#ffffff' : c.color);
      const ext = f.attackT < MOVES_STARTUP(f) ? 0.3 : 1;
      limb(ctx, 0, hipY, dir * (34 + 62 * ext), hipY - 26, 13, c.dark);
    } else if (f.state === 'attack' && f.attack === 'special') {
      ctx.save();
      ctx.shadowColor = c.accent; ctx.shadowBlur = 24;
      limb(ctx, 0, shoulderY, dir * 78, shoulderY - 6, 13, c.skin);
      limb(ctx, 0, shoulderY + 10, dir * 70, shoulderY + 16, 12, c.skin);
      ctx.restore();
    } else if (f.state === 'block') {
      limb(ctx, 0, shoulderY, guardX, shoulderY - 6, 12, c.skin);
      limb(ctx, 0, shoulderY + 10, guardX, shoulderY + 18, 11, c.skin);
    } else {
      const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 8 : Math.sin(t * 4 + f.x) * 3;
      limb(ctx, 0, shoulderY, guardX * 0.8, shoulderY + 16 + swing, 11, flash ? '#ffffff' : c.color);
      limb(ctx, 0, shoulderY + 8, guardX * 0.6, shoulderY + 24 - swing, 10, flash ? '#ffffff' : c.color);
    }
    // Special glow.
    if (f.state === 'attack' && f.attack === 'special') {
      ctx.fillStyle = 'rgba(255,210,60,0.25)';
      ctx.beginPath(); ctx.arc(dir * 40, shoulderY, 46, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function MOVES_STARTUP(f) {
    return f.attack === 'punch' ? 0.07 : f.attack === 'kick' ? 0.13 : 0.18;
  }

  function healthBar(x, y, w, hp, ghost, alignRight, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, 26, 6); ctx.fill();
    const frac = Math.max(0, hp / MAX_HP);
    const gfrac = Math.max(0, ghost / MAX_HP);
    // Ghost (recent damage) drains slowly behind the real bar.
    ctx.fillStyle = '#e8e8e8';
    if (alignRight) { const gw = w * gfrac; rr(ctx, x + w - gw, y, gw, 20, 4); ctx.fill(); }
    else { rr(ctx, x, y, w * gfrac, 20, 4); ctx.fill(); }
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, color); grad.addColorStop(1, '#ffd23c');
    ctx.fillStyle = grad;
    const bw = w * frac;
    if (alignRight) { rr(ctx, x + w - bw, y, bw, 20, 4); ctx.fill(); }
    else { rr(ctx, x, y, bw, 20, 4); ctx.fill(); }
  }

  function meterBar(x, y, w, meter, alignRight, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 2, y - 2, w + 4, 12, 5); ctx.fill();
    const frac = Math.max(0, meter / MAX_METER);
    ctx.fillStyle = meter >= 50 ? '#7df9ff' : color;
    const bw = w * frac;
    if (alignRight) { rr(ctx, x + w - bw, y, bw, 8, 3); ctx.fill(); }
    else { rr(ctx, x, y, bw, 8, 3); ctx.fill(); }
  }

  function pips(x, y, wins, color) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath(); ctx.arc(x + i * 22, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < wins ? color : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function drawHUD(world, ghosts) {
    const [a, b] = world.fighters;
    ctx.textBaseline = 'alphabetic';
    // Names.
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.p1; ctx.textAlign = 'left';
    ctx.fillText(`P1 · ${CHARACTERS[a.charIndex].name}`, 40, 44);
    ctx.fillStyle = PALETTE.p2; ctx.textAlign = 'right';
    ctx.fillText(`${CHARACTERS[b.charIndex].name} · P2`, W - 40, 44);
    // Health bars.
    healthBar(40, 56, 480, a.hp, ghosts[0], false, '#ff5a3c');
    healthBar(W - 520, 56, 480, b.hp, ghosts[1], true, '#4fc3f7');
    // Round pips (beside the meters, clear of them).
    pips(280, 100, a.wins, '#ffd23c');
    pips(W - 324, 100, b.wins, '#ffd23c');
    // Timer.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(W / 2, 66, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(world.timer)), W / 2, 77);
    // Meters.
    meterBar(40, 96, 220, a.meter, false, '#ff5a3c');
    meterBar(W - 260, 96, 220, b.meter, true, '#4fc3f7');
    ctx.font = `600 13px ${FONT}`; ctx.fillStyle = PALETTE.muted; ctx.textAlign = 'left';
    ctx.fillText(a.meter >= 50 ? 'SPECIAL READY (H)' : 'METER', 40, 124);
    ctx.textAlign = 'right';
    ctx.fillText(b.meter >= 50 ? 'SPECIAL READY ( / )' : 'METER', W - 40, 124);
    // Round label.
    ctx.font = `700 15px ${FONT}`; ctx.fillStyle = PALETTE.muted; ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${world.round}`, W / 2, 118);
  }

  function banner(text, sub, color) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,6,18,0.55)';
    ctx.fillRect(0, 250, W, 150);
    ctx.fillStyle = color || '#ffd23c';
    ctx.font = `900 92px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18;
    ctx.fillText(text, W / 2, 340);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText(sub, W / 2, 384);
    }
    ctx.restore();
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2.5);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const fl of world.floats) {
      ctx.globalAlpha = Math.max(0, 1 - fl.t);
      ctx.font = `800 26px ${FONT}`;
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(16,11,26,0.88)';
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawTitle(t, record) {
    background(t);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23c';
    ctx.font = `900 96px ${FONT}`;
    ctx.shadowColor = 'rgba(255,90,60,0.7)'; ctx.shadowBlur = 30;
    ctx.fillText('CLASH OF', W / 2, 220);
    ctx.fillText('SPARKS', W / 2, 320);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText('A two-player fighting game — one keyboard, four fighters, best of three.', W / 2, 372);
    const blink = 0.55 + Math.sin(t * 4) * 0.45;
    ctx.globalAlpha = blink;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press ENTER or click to choose your fighters', W / 2, 460);
    ctx.globalAlpha = 1;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P1 — A / D move · W jump · S block · F punch · G kick · H special', W / 2, 520);
    ctx.fillText('P2 — ← / → move · ↑ jump · ↓ block · , punch · . kick · / special', W / 2, 550);
    ctx.fillText('P pause · M mute', W / 2, 580);
    if (record && (record.p1Wins + record.p2Wins) > 0) {
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText(`Match record — P1 ${record.p1Wins} : ${record.p2Wins} P2`, W / 2, 626);
    }
  }

  function charCard(x, y, w, h, ci, cursor, label) {
    const c = CHARACTERS[ci];
    panel(x, y, w, h);
    if (cursor) { ctx.strokeStyle = c.color; ctx.lineWidth = 4; rr(ctx, x - 2, y - 2, w + 4, h + 4, 16); ctx.stroke(); }
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 78, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 72, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.accent; ctx.fillRect(x + w / 2 - 26, y + 54, 52, 8);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = `900 30px ${FONT}`;
    ctx.fillText(c.name, x + w / 2, y + 158);
    ctx.fillStyle = c.accent; ctx.font = `600 18px ${FONT}`;
    ctx.fillText(c.title, x + w / 2, y + 186);
    ctx.fillStyle = PALETTE.muted; ctx.font = `500 16px ${FONT}`;
    ctx.fillText(c.blurb, x + w / 2, y + 212);
    const bar = (yy, label2, frac) => {
      ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.muted; ctx.font = `600 13px ${FONT}`;
      ctx.fillText(label2, x + 24, yy);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; rr(ctx, x + 86, yy - 10, w - 110, 10, 5); ctx.fill();
      ctx.fillStyle = c.color; rr(ctx, x + 86, yy - 10, (w - 110) * frac, 10, 5); ctx.fill();
    };
    bar(y + 242, 'SPEED', c.speed / 430);
    bar(y + 264, 'POWER', c.power / 1.4);
    bar(y + 286, 'REACH', c.reach / 1.3);
    ctx.font = `800 18px ${FONT}`; ctx.fillStyle = cursor ? c.color : PALETTE.muted;
    ctx.fillText(label, x + w / 2, y + h - 18);
  }

  function drawSelect(picks, locked, t) {
    background(t);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = `900 54px ${FONT}`;
    ctx.fillText('CHOOSE YOUR FIGHTER', W / 2, 110);
    ctx.fillStyle = PALETTE.muted; ctx.font = `600 20px ${FONT}`;
    ctx.fillText('P1: A / D to browse, F to lock in      ·      P2: ← / → to browse, , to lock in', W / 2, 148);
    const cw = 270, ch = 330, gap = 24;
    const x0 = (W - (cw * 4 + gap * 3)) / 2;
    for (let i = 0; i < 4; i++) {
      const label = (locked[0] && picks[0] === i ? 'P1 LOCKED  ' : picks[0] === i ? '◀ P1 ▶  ' : '')
        + (locked[1] && picks[1] === i ? 'P2 LOCKED' : picks[1] === i ? '◀ P2 ▶' : '');
      charCard(x0 + i * (cw + gap), 190, cw, ch, i, picks[0] === i || picks[1] === i, label.trim() || '—');
    }
    ctx.fillStyle = PALETTE.text; ctx.font = `700 22px ${FONT}`;
    const ready = locked[0] && locked[1];
    ctx.globalAlpha = ready ? 0.6 + Math.sin(t * 5) * 0.4 : 0.45;
    ctx.fillText(ready ? 'Both locked in — FIGHT!' : 'Both players must lock in to start', W / 2, 580);
    ctx.globalAlpha = 1;
  }

  function drawMatchEnd(world, record) {
    background(world.time);
    const w = world.fighters[world.winner];
    const c = CHARACTERS[w.charIndex];
    ctx.textAlign = 'center';
    ctx.fillStyle = c.color;
    ctx.font = `900 84px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20;
    ctx.fillText(`${c.name} WINS!`, W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text; ctx.font = `600 28px ${FONT}`;
    ctx.fillText(`Player ${world.winner + 1} takes the match ${w.wins}–${world.fighters[1 - world.winner].wins}`, W / 2, 310);
    if (record) {
      ctx.fillStyle = PALETTE.muted; ctx.font = `600 22px ${FONT}`;
      ctx.fillText(`Match record — P1 ${record.p1Wins} : ${record.p2Wins} P2`, W / 2, 356);
    }
    const blink = 0.55 + Math.sin(world.time * 4) * 0.45;
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#fff'; ctx.font = `800 28px ${FONT}`;
    ctx.fillText('Press ENTER for a rematch', W / 2, 440);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.muted; ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Or press ESC to pick new fighters', W / 2, 480);
  }

  return {
    fit,
    draw(world, screen, data, t) {
      fit();
      ctx.save();
      if (world.shake > 0) ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      if (screen === SCREEN_TITLE) { drawTitle(t, data.record); }
      else if (screen === SCREEN_SELECT) { drawSelect(data.picks, data.locked, t); }
      else if (screen === SCREEN_OVER) { drawMatchEnd(world, data.record); }
      else {
        background(t);
        for (const f of world.fighters) shadow(f);
        // Draw the fighter further back first.
        const order = [...world.fighters].sort((a, b) => a.y - b.y);
        for (const f of order) drawFighter(f, t);
        drawParticles(world);
        drawHUD(world, data.ghosts);
        if (world.phase === 'intro' && world.banner) banner(world.banner, world.round === 1 ? 'First to 2 rounds' : '', '#ffffff');
        else if (world.phase === 'roundEnd' && world.banner) {
          const sub = world.winner >= 0
            ? `${CHARACTERS[world.fighters[world.winner].charIndex].name} takes the match`
            : world.fighters[0].wins >= 1 || world.fighters[1].wins >= 1
              ? `Rounds — P1 ${world.fighters[0].wins} : ${world.fighters[1].wins} P2`
              : '';
          banner(world.banner, sub, world.banner === 'K.O.!' ? '#ff5a3c' : '#ffd23c');
        }
        if (screen === SCREEN_PAUSED) {
          ctx.fillStyle = 'rgba(10,6,18,0.65)'; ctx.fillRect(0, 0, W, H);
          banner('PAUSED', 'Press P to resume', '#ffffff');
        }
      }
      ctx.restore();
    },
  };
}
