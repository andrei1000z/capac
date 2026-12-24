/* Mișcarea: fiecare carte și borcan e legat cu un arc de locul lui. Se poate întrerupe oricând fără să sară. */
const live = new Set(); let raf = 0, last = 0, pace = 1;
export const setPace = k => { pace = k; }; /* doar la probe */
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const KEYS = ['x', 'y', 'r', 's', 'o', 'f'], EPS = [.25, .25, .08, .0015, .01, .4], NEAR = [5, 5, 3, .03, .1, 8];

function loop(t) {
  const dt = Math.min(.034, (t - last) / 1000 || .016) * pace; last = t;
  for (const b of live) b.step(dt);
  raf = live.size ? requestAnimationFrame(loop) : 0;
}
const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };

export class Body {
  constructor(el, at = {}) { this.el = el; this.p = [0, 0, 0, 1, 1, 0]; this.v = [0, 0, 0, 0, 0, 0]; KEYS.forEach((k, i) => { if (at[k] !== undefined) this.p[i] = at[k]; }); this.t = [...this.p]; this.k = 230; this.c = 25; this.n = 0; this.draw(); }
  get x() { return this.p[0]; } get y() { return this.p[1]; } get s() { return this.p[3]; }
  draw() {
    const [x, y, r, s, o, f] = this.p, e = this.el.style;
    e.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(2)}deg)${f > .4 ? ` perspective(700px) rotateY(${f.toFixed(1)}deg)` : ''} scale(${Math.max(0, s).toFixed(4)})`;
    if (o !== this.o) { e.opacity = this.o = Math.max(0, Math.min(1, o)); }
    if ((f > 90) !== !!this.back) this.el.classList.toggle('turned', this.back = f > 90);
  }
  put(at) { this.end(); KEYS.forEach((k, i) => { if (at[k] !== undefined) { this.p[i] = this.t[i] = at[k]; this.v[i] = 0; } }); this.draw(); return this; }
  /* Pornește spre un loc nou; promisiunea se împlinește când a ajuns aproape. */
  to(at, { k = 230, c, wait = 0 } = {}) {
    const n = ++this.n; this.end();
    return new Promise(ok => {
      const go = () => {
        if (n !== this.n) return ok(false); KEYS.forEach((q, i) => { if (at[q] !== undefined) this.t[i] = at[q]; }); this.k = k; this.c = c ?? 1.72 * Math.sqrt(k); this.done = ok;
        if (document.hidden || reduce.matches) { this.p = [...this.t]; this.v.fill(0); this.draw(); this.end(true); return; }
        this.el.style.willChange = 'transform'; live.add(this); kick();
      };
      wait && !document.hidden ? setTimeout(go, wait / pace) : go();
    });
  }
  push(v) { KEYS.forEach((k, i) => { if (v[k]) this.v[i] += v[k]; }); if (reduce.matches || document.hidden) return; live.add(this); kick(); }
  end(ok = false) { const d = this.done; this.done = null; d?.(ok); }
  step(dt) {
    let rest = true, near = true; const n = Math.ceil(dt / .009), h = dt / n;
    for (let i = 0; i < 6; i++) {
      let p = this.p[i], v = this.v[i]; const t = this.t[i];
      if (p === t && !v) continue;
      for (let j = 0; j < n; j++) { v += (this.k * (t - p) - this.c * v) * h; p += v * h; }
      if (Math.abs(t - p) < EPS[i] && Math.abs(v) < EPS[i] * 12) { p = t; v = 0; } else { rest = false; if (Math.abs(t - p) > NEAR[i]) near = false; }
      this.p[i] = p; this.v[i] = v;
    }
    this.draw(); if (near) this.end(true);
    if (rest) { live.delete(this); this.el.style.willChange = ''; this.end(true); }
  }
  drop() { live.delete(this); this.n++; this.end(); this.el.remove(); }
}

export const sleep = ms => new Promise(r => document.hidden ? r() : setTimeout(r, (reduce.matches ? Math.min(ms, 250) : ms) / pace));
export const calm = () => reduce.matches;

/* Stropi, abur și confetti, pe o singură pânză. */
export class Fx {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.a = []; this.on = false; }
  size(w, h) { const d = Math.min(2, devicePixelRatio || 1); this.cv.width = w * d; this.cv.height = h * d; this.w = w; this.h = h; this.g.setTransform(d, 0, 0, d, 0, 0); }
  add(n, f) { if (reduce.matches || document.hidden) return; for (let i = 0; i < n; i++) this.a.push({ t: 0, r: Math.random() * 6.28, w: (Math.random() - .5) * 12, ...f(i) }); if (!this.on) { this.on = true; let l = performance.now(); const run = t => { const dt = Math.min(.034, (t - l) / 1000); l = t; this.draw(dt); if (this.a.length) requestAnimationFrame(run); else { this.on = false; this.g.clearRect(0, 0, this.w, this.h); } }; requestAnimationFrame(run); } }
  draw(dt) {
    const g = this.g; g.clearRect(0, 0, this.w, this.h); this.a = this.a.filter(p => (p.t += dt) < p.life && p.y < this.h + 40);
    for (const p of this.a) {
      p.vy += p.g * dt; p.vx *= 1 - p.d * dt; p.vy *= 1 - p.d * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; const q = p.t / p.life;
      g.globalAlpha = q > .7 ? (1 - q) / .3 : 1; g.fillStyle = p.c;
      if (p.k === 'o') { g.beginPath(); g.arc(p.x, p.y, p.z * (p.grow ? .5 + q * 1.6 : 1 - q * .5), 0, 6.283); g.fill(); }
      else { g.save(); g.translate(p.x, p.y); g.rotate(p.r); if (p.k === 't') { g.beginPath(); g.moveTo(-p.z, -p.z * .7); g.lineTo(p.z, -p.z * .3); g.lineTo(-p.z * .2, p.z); g.fill(); } else g.fillRect(-p.z / 2, -p.z / 4 * Math.abs(Math.cos(p.r * 2)), p.z, p.z / 2 * Math.abs(Math.cos(p.r * 2)) + 1); g.restore(); }
    }
    g.globalAlpha = 1;
  }
  boom(x, y, k = 1) {
    const jet = (c, z0, z1, v, kind = 'o') => () => { const a = Math.random() * 6.283, q = v * (.3 + Math.random() * .7) * k; return { x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 160 * k, g: 900, d: .8, life: .7 + Math.random() * .7, z: (z0 + Math.random() * (z1 - z0)) * k, c: c[Math.floor(Math.random() * c.length)], k: kind }; };
    this.add(16, () => { const a = Math.random() * 6.283, q = 90 + Math.random() * 260; return { x: x + Math.cos(a) * 30 * k, y: y + Math.sin(a) * 30 * k, vx: Math.cos(a) * q * k, vy: Math.sin(a) * q * k, g: -80, d: 3, life: .4 + Math.random() * .4, z: (9 + Math.random() * 9) * k, c: ['#ffc93c', '#f2851f', '#fff3cf'][Math.floor(Math.random() * 3)], k: 'o', grow: 1 }; });
    this.add(34, jet(['#3a7450', '#7dbb52', '#c3de8a', '#5b9a35'], 3, 9, 640)); this.add(18, jet(['#4b8b63', '#8fc3a0', '#dff0dc'], 6, 14, 760, 't'));
  }
  puff(x, y, c = '#fffbef', n = 10) { this.add(n, () => { const a = Math.random() * 6.283; return { x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 70 - 50, g: -40, d: 3, life: .35 + Math.random() * .3, z: 9, c, k: 'o', grow: 1 }; }); }
  confetti() { const c = ['#ea4b30', '#f7bd3a', '#5b9a35', '#6f9df0', '#8465d6', '#ff9cc4', '#f2851f']; this.add(calmCount(this.w), i => ({ x: Math.random() * this.w, y: -20 - Math.random() * this.h * .5, vx: (Math.random() - .5) * 90, vy: 120 + Math.random() * 160, g: 90, d: .4, life: 5, z: 9 + Math.random() * 6, c: c[i % c.length], k: 'r' })); }
}
const calmCount = w => w > 700 ? 150 : 90;
