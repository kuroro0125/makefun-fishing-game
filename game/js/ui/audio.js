// Tiny WebAudio sound effects, lazily created, with a mute toggle.
let ctx = null, master = null, muted = false;
function ac() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.32; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.32; }
export function isMuted() { return muted; }
function tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, vol = 0.4, freq = 900, delay = 0) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}
export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.35); },
  cast() { noise(0.45, 0.3, 1400); tone(320, 0.4, 'sine', 0.12, 720); },
  plip() { tone(520, 0.16, 'sine', 0.5, 180); noise(0.12, 0.18, 700); },
  bite() { tone(980, 0.12, 'square', 0.22); tone(1320, 0.16, 'square', 0.22, null, 0.1); },
  reelTick() { tone(1500 + Math.random() * 500, 0.03, 'square', 0.07); },
  splash() { noise(0.35, 0.5, 600); noise(0.2, 0.3, 1100, 0.05); },
  coin() { tone(1245, 0.1, 'triangle', 0.4); tone(1865, 0.22, 'triangle', 0.4, null, 0.08); },
  snap() { noise(0.1, 0.6, 2600); tone(220, 0.3, 'sawtooth', 0.2, 70, 0.03); },
  bell() { tone(880, 1.1, 'sine', 0.35); tone(1318, 0.8, 'sine', 0.14); },
  // Harbor bell toll on its 14s cycle; silent until audio is unlocked by a gesture.
  toll() {
    if (!ctx || muted || ctx.state !== 'running') return;
    tone(659, 1.6, 'sine', 0.34); tone(988, 1.1, 'sine', 0.15);
    tone(1318, 0.7, 'sine', 0.08); tone(330, 1.8, 'sine', 0.12);
  },
  perfectToll() {
    this.toll();
    [880, 1108, 1318, 1760].forEach((f, i) => tone(f, 0.4, 'triangle', 0.3, null, 0.05 + i * 0.09));
  },
  catchJingle(rarity) {
    const base = { common: 523, uncommon: 587, rare: 659, epic: 784, legendary: 880 }[rarity] || 523;
    [0, 4, 7, 12].forEach((semi, i) =>
      tone(base * Math.pow(2, semi / 12), 0.34, 'triangle', 0.42, null, i * 0.11));
    if (rarity === 'epic' || rarity === 'legendary') {
      [16, 19, 24].forEach((semi, i) =>
        tone(base * Math.pow(2, semi / 12), 0.5, 'triangle', 0.4, null, 0.46 + i * 0.13));
      this.bell();
    }
  },
};
