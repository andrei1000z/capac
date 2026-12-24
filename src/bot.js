/* Boții. Folosesc doar ce știe și un om de pe scaunul lor: mâna lor, ce au văzut cu lanterna, etichetele și ce e la vedere. */
import { VEG, alive, badLeft, fetchable, outcome } from './engine.js';

const WORTH = { capac: 100, banu: 40, satul: 45, maiia: 42, lanterna: 26, ziua: 18, cutremur: 16 };

const countOf = (hand, t) => hand.reduce((n, c) => n + (c.t === t), 0);
const worth = (hand, c) => WORTH[c.t] ?? [0, 5, 14, 20, 20][Math.min(4, countOf(hand, c.t))];

/* Cât de probabil e ca borcanul din capătul ăsta să fie stricat, din ce știe botul. */
export function risk(G, p, side) {
  const c = side === 'L' ? G.shelf[0] : G.shelf[G.shelf.length - 1]; if (!c) return 0;
  const know = G.know[p]; if (know[c.i]) return know[c.i] === 'bum' ? 1 : 0;
  let unknown = 0, knownBad = 0; for (const j of G.shelf) { if (!know[j.i]) unknown++; else if (know[j.i] === 'bum') knownBad++; }
  let r = Math.max(0, badLeft(G) - knownBad) / Math.max(1, unknown);
  const l = G.labels[c.i]; if (l && l.by !== p) r = l.k === 'stricat' ? r + (1 - r) * .4 : r * .6;
  return r;
}

const pickFrom = (a, rnd) => a[Math.floor(rnd() * a.length)];

function richest(G, p, rnd) {
  const o = alive(G).filter(q => q !== p && G.hands[q].length); if (!o.length) return null;
  const m = Math.max(...o.map(q => G.hands[q].length + rnd() * 1.5)); return o.find(q => G.hands[q].length + 1.5 >= m) || o[0];
}

export function giftChoice(G, p) {
  const h = G.hands[p]; return [...h].sort((a, b) => worth(h, a) - worth(h, b))[0].i;
}

/* Rândul botului: întoarce o mișcare. */
export function turnMove(G, p, rnd, mem = {}) {
  const h = G.hands[p], one = t => h.find(c => c.t === t), others = alive(G).filter(q => q !== p);
  const L = risk(G, p, 'L'), R = risk(G, p, 'R'), best = Math.abs(L - R) < 1e-9 ? (rnd() < .5 ? 'L' : 'R') : L < R ? 'L' : 'R', r = Math.min(L, R), worst = best === 'L' ? 'R' : 'L';
  const lid = !!one('capac'), fear = lid ? .34 : .13, play = (c, x) => ({ a: 'play', ids: c.map(k => k.i), ...x });
  const known = s => { const c = s === 'L' ? G.shelf[0] : G.shelf[G.shelf.length - 1]; return !!G.know[p][c.i]; };
  mem.n = (mem.n || 0) + 1; const calm = mem.n <= 3;

  /* știe unde e un borcan stricat: îl dă altcuiva */
  for (const s of ['L', 'R']) if (one('maiia') && risk(G, p, s) === 1 && rnd() < .85) return play([one('maiia')], { target: pickFrom(others, rnd), side: s });

  if (calm) {
    const three = VEG.find(t => countOf(h, t) >= 3), two = VEG.find(t => countOf(h, t) >= 2), rich = richest(G, p, rnd);
    if (three && rich && rnd() < .6) return play(h.filter(c => c.t === three).slice(0, 3), { target: rich, name: lid ? pickFrom(['capac', 'satul', 'maiia', 'banu'], rnd) : 'capac' });
    if (VEG.every(t => one(t)) && fetchable(G).some(t => WORTH[t] > 30) && rnd() < .5) return play(VEG.map(one), { name: fetchable(G).sort((a, b) => (WORTH[b] || 0) - (WORTH[a] || 0))[0] });
    if (two && rich && rnd() < (lid ? .35 : .65)) return play(h.filter(c => c.t === two).slice(0, 2), { target: rich });
    if (one('ziua') && others.some(q => G.hands[q].length) && rnd() < .5) return play([one('ziua')]);
  }
  if (r > fear) {
    if (one('lanterna') && !known(best) && r < .95) return play([one('lanterna')], { side: best });
    if (one('satul') && rnd() < .8) return play([one('satul')]);
    if (one('maiia')) return play([one('maiia')], { target: pickFrom(others, rnd), side: worst });
    if (one('cutremur') && (r > .5 || known(best))) return play([one('cutremur')]);
    if (one('satul')) return play([one('satul')]);
  } else if (one('lanterna') && !known('L') && !known('R') && rnd() < .12) return play([one('lanterna')], { side: best });
  return { a: 'take', side: best };
}

/* Altcineva a jucat o carte. Botul se bagă sau nu; hotărăște o dată la fiecare carte. */
export function reaction(G, p, rnd) {
  const w = G.wait; if (!w || w.k !== 'react' || w.last === p) return null;
  const h = G.hands[p], one = t => h.some(c => c.t === t), how = outcome(w), hit = w.target === p;
  if (w.act === 'maiia' && hit && how === 'go') {
    const r = risk(G, p, w.side); if (r > .1 && one('satul') && rnd() < .8) return { a: 'refuse' };
    if (r > .1 && one('banu') && rnd() < .7) return { a: 'nope' };
    return null;
  }
  if (!one('banu')) return null;
  if (w.by === p) return how !== 'go' && rnd() < .5 ? { a: 'nope' } : null;
  if (how !== 'go') return hit && how === 'full' ? null : null;
  if (hit && (w.act === 'doi' || w.act === 'trei')) return rnd() < .55 ? { a: 'nope' } : null;
  if (w.act === 'ziua') return rnd() < .22 ? { a: 'nope' } : null;
  if (w.act === 'patru') return rnd() < .2 ? { a: 'nope' } : null;
  if (w.act === 'satul') return rnd() < .08 ? { a: 'nope' } : null;
  return null;
}

/* Ce mai are de ales: capac, loc pe raft, cadou, etichetă. */
export function chore(G, p, rnd) {
  const w = G.wait; if (!w) return null;
  if (w.k === 'bum' && w.who === p) return G.hands[p].some(c => c.t === 'capac') ? { a: 'lid' } : null;
  if (w.k === 'pick' && w.who === p) return { a: 'pick', at: Math.floor(rnd() * G.hands[w.target].length) };
  if (w.k === 'gifts' && w.from.includes(p)) return { a: 'gift', id: giftChoice(G, p) };
  if (w.k === 'hide' && w.who === p) {
    const n = G.shelf.length, q = rnd(); return { a: 'hide', at: q < .3 ? 0 : q < .6 ? n : q < .7 ? Math.min(n, 1) : q < .8 ? Math.max(0, n - 1) : Math.floor(rnd() * (n + 1)) };
  }
  if (w.k === 'peek' && w.who === p) {
    if (rnd() < .45) return { a: 'label' };
    const at = Math.floor(rnd() * w.ids.length), bad = w.types[at] === 'bum', lie = rnd() < .35; return { a: 'label', at, k: bad !== lie ? 'stricat' : 'bun' };
  }
  return null;
}
