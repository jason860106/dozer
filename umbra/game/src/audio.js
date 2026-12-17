// audio.js — tiny WebAudio synth: no files, every sound is an oscillator envelope.
// The context is created on the first user gesture so autoplay policies stay happy.

let ctx = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function blip(freq, dur, type = 'sine', gain = 0.07, when = 0) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  unlock: ensure,
  start()   { blip(392, 0.12, 'triangle'); blip(587, 0.16, 'triangle', 0.07, 0.1); },
  spot()    { blip(880, 0.09, 'square', 0.05); blip(660, 0.12, 'square', 0.05, 0.08); },
  caught()  { blip(196, 0.3, 'sawtooth', 0.08); blip(147, 0.42, 'sawtooth', 0.08, 0.12); },
  clear()   { blip(523, 0.1, 'triangle'); blip(659, 0.1, 'triangle', 0.07, 0.09); blip(784, 0.18, 'triangle', 0.07, 0.18); },
  win()     { blip(523, 0.5, 'triangle', 0.06); blip(659, 0.5, 'triangle', 0.06, 0.02); blip(784, 0.5, 'triangle', 0.06, 0.04); blip(1047, 0.7, 'triangle', 0.05, 0.1); },
};