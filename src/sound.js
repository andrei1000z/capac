/* Sunete făcute pe loc, fără fișiere. */
let ctx, out, noise, on = true;
try { on = localStorage.getItem('capac:sunet') !== '0'; } catch { }
function wake() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = .55; out.connect(g).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state !== 'running') ctx.resume().catch(() => { });
}
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (on) wake(); }, { passive: true });
const ready = () => on && ctx && ctx.state === 'running' && !document.hidden;
function tone(f0, f1, dur, vol = .3, type = 'sine', at = 0) { if (!ready()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
function hiss(f, q, dur, vol = .3, type = 'bandpass', f1, at = 0) { if (!ready()) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, dur + .05); }
const buzz = p => { try { if (on) navigator.vibrate?.(p); } catch { } };
export const sfx = {
  get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('capac:sunet', on ? '1' : '0'); } catch { } if (on) { wake(); setTimeout(() => sfx.pop(), 60); } return on; },
  tap() { tone(520, 420, .05, .1); }, card() { hiss(2600, .8, .13, .22, 'bandpass', 900); }, slap() { hiss(1500, .7, .08, .35, 'bandpass', 500); tone(170, 90, .09, .25); },
  pop() { tone(280, 720, .09, .32); hiss(3200, 1, .05, .12); }, glass(k = 1) { tone(2100 * k, 2080 * k, .22, .07, 'triangle'); tone(3300 * k, 3270 * k, .16, .04); },
  lid() { hiss(2400, 1.2, .09, .5); tone(1250, 1180, .3, .16, 'triangle'); tone(240, 90, .14, .5); buzz(45); },
  rattle() { for (let i = 0; i < 5; i++) { tone(1900 + Math.random() * 700, 1800, .06, .05, 'triangle', i * .06); } },
  boom() { hiss(900, .4, .9, 1, 'lowpass', 60); tone(130, 28, .8, 1); hiss(4200, .6, .3, .3); for (let i = 0; i < 6; i++) tone(2600 + Math.random() * 1800, 2300, .18, .05, 'triangle', .08 + i * .05); buzz([90, 40, 180]); },
  quake() { hiss(140, .6, 1, .8, 'lowpass', 70); for (let i = 0; i < 9; i++) tone(1700 + Math.random() * 1300, 1600, .08, .05, 'triangle', i * .09); buzz([30, 40, 30, 40, 60]); },
  nope() { tone(230, 150, .16, .5, 'square'); tone(170, 95, .24, .5, 'square', .13); buzz(60); }, turn() { tone(660, 660, .12, .16, 'triangle'); tone(990, 990, .22, .16, 'triangle', .1); buzz(25); },
  bad() { tone(420, 390, .14, .3, 'sawtooth'); tone(300, 200, .4, .3, 'sawtooth', .13); buzz([40, 50, 40, 50, 40]); }, tick(k = 0) { tone(900 + k * 60, 800 + k * 60, .035, .12, 'square'); },
  gift() { tone(784, 784, .1, .14, 'triangle'); tone(1047, 1047, .16, .14, 'triangle', .08); }, light() { hiss(5000, 2, .05, .2); tone(1800, 1800, .03, .08, 'square'); }, sad() { [392, 370, 349, 294].forEach((f, i) => tone(f, f * .985, .26, .16, 'triangle', i * .17)); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .22, .2, 'triangle', i * .11)); buzz([40, 60, 40, 60, 120]); }
};
