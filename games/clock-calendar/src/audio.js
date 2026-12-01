// Gentle synthesized SFX (WebAudio) + soft looping background music with persistent mute toggle.
let ctx = null;
let lastTick = 0;
let muted = false;
let bgAudio = null;
let bgUrl = null;
let unlocked = false;

export function initBgMusic(url, volume = 0.22) {
  if (!url || bgUrl === url) return;
  bgUrl = url;
  try {
    if (bgAudio) {
      bgAudio.pause();
      bgAudio = null;
    }
    bgAudio = new Audio(url);
    bgAudio.preload = 'auto';
    bgAudio.loop = true;
    bgAudio.volume = volume;
    if (unlocked && !muted) {
      bgAudio.play().catch(() => {});
    }
  } catch (_) {
    bgAudio = null;
  }
}

export function stopBgMusic() {
  try { bgAudio?.pause(); } catch (_) {}
}

export function setAudioMuted(nextMuted) {
  muted = Boolean(nextMuted);
  try {
    if (bgAudio) {
      if (muted) bgAudio.pause();
      else if (unlocked) bgAudio.play().catch(() => {});
    }
  } catch (_) {}
}

export function isAudioMuted() {
  return muted;
}

export function unlockAudio() {
  unlocked = true;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
  try {
    if (bgAudio && !muted && bgAudio.paused) {
      bgAudio.play().catch(() => {});
    }
  } catch (_) {}
}

function tone(freq, dur, { type = 'sine', vol = 0.15, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  tick() {
    const now = performance.now();
    if (now - lastTick < 45) return;
    lastTick = now;
    tone(1800, 0.03, { type: 'square', vol: 0.04 });
  },
  snap() { tone(900, 0.06, { type: 'triangle', vol: 0.12 }); },
  pop() { tone(420, 0.08, { type: 'sine', vol: 0.16, slide: 460 }); },
  press() { tone(500, 0.12, { type: 'triangle', vol: 0.15, slide: 300 }); },
  ding() { [880, 1108, 1318].forEach((f, i) => tone(f, 0.35, { vol: 0.12, delay: i * 0.09 })); },
  whistle() {
    tone(660, 0.22, { type: 'triangle', vol: 0.16 });
    tone(880, 0.24, { type: 'triangle', vol: 0.14 });
    tone(660, 0.32, { type: 'triangle', vol: 0.15, delay: 0.28 });
    tone(880, 0.34, { type: 'triangle', vol: 0.13, delay: 0.28 });
  },
  risingChime(step = 0) {
    const notes = [659, 784, 988, 1175];
    tone(notes[step % notes.length], 0.28, { type: 'sine', vol: 0.14 });
  },
  tiny() { tone(1400, 0.15, { type: 'sine', vol: 0.12, slide: 900 }); },
  boop() { tone(250, 0.22, { type: 'triangle', vol: 0.11, slide: -80 }); },
  boing() { tone(240, 0.24, { type: 'triangle', vol: 0.11, slide: -70 }); },
  oven() { tone(120, 1.2, { type: 'sawtooth', vol: 0.03 }); },
};
