// Synthesised sound effects — no audio files, everything is WebAudio oscillators
// and filtered noise, so the game stays a set of static files with no network.
export function createSounds() {
  let ctx = null;
  let muted = false;

  function ac() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ac(); if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }

  function noise(dur, vol, freq) {
    if (muted) return;
    const c = ac(); if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }

  return {
    unlock() { ac(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    punch() { noise(0.09, 0.5, 900); tone(160, 0.1, 'sine', 0.5, 60); },
    kick() { noise(0.13, 0.55, 600); tone(110, 0.14, 'sine', 0.6, 45); },
    special() { tone(220, 0.3, 'sawtooth', 0.25, 880); noise(0.25, 0.4, 2400); },
    block() { tone(1200, 0.06, 'square', 0.12); tone(1800, 0.05, 'square', 0.08); },
    jump() { tone(300, 0.12, 'sine', 0.15, 520); },
    ko() { noise(0.6, 0.7, 400); tone(70, 0.6, 'sine', 0.7, 30); },
    bell() { tone(880, 0.5, 'sine', 0.3); tone(1318, 0.7, 'sine', 0.2); },
    select() { tone(660, 0.07, 'square', 0.12); tone(990, 0.09, 'square', 0.12); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.25), i * 110)); },
  };
}
