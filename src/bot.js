/* Boții. Folosesc doar ce știe și un om de pe scaunul lor: mâna lor, ce au văzut cu lanterna și ce e la vedere. */
import { VEG, alive, after, badLeft, fetchable, outcome } from './engine.js';

const WORTH = { capac: 100, banu: 40, satul: 45, maiia: 44, lanterna: 28, ziua: 18, cutremur: 20 };
const countOf = (hand, t) => hand.reduce((n, c) => n + (c.t === t), 0);
const worth = (hand, c) => WORTH[c.t] ?? [0, 5, 14, 20, 20][Math.min(4, countOf(hand, c.t))];
const pickFrom = (a, rnd) => a[Math.floor(rnd() * a.length)];

/* Cât de probabil e ca următoarea carte să fie bomba, din ce știe botul. */
export function risk(G, p) {
  const c = G.deck[0], know = G.know[p]; if (!c) return 0; if (know[c.i]) return know[c.i] === 'bum' ? 1 : 0;
  let unknown = 0, knownBad = 0; for (const j of G.deck) { if (!know[j.i]) unknown++; else if (know[j.i] === 'bum') knownBad++; }
  return Math.max(0, badLeft(G) - knownBad) / Math.max(1, unknown);
}

function richest(G, p, rnd) {
  const o = alive(G).filter(q => q !== p && G.hands[q].length); if (!o.length) return null;
  return o.map(q => [G.hands[q].length + rnd() * 1.5, q]).sort((a, b) => b[0] - a[0])[0][1];
}

export function giftChoice(G, p) { const h = G.hands[p]; return [...h].sort((a, b) => worth(h, a) - worth(h, b))[0].i; }

/* Rândul botului: întoarce o mișcare. */
export function turnMove(G, p, rnd, mem = {}) {
  const h = G.hands[p], one = t => h.find(c => c.t === t), r = risk(G, p), known = !!G.know[p][G.deck[0].i];
  const lid = !!one('capac'), fear = lid ? .3 : .11, play = (c, x) => ({ a: 'play', ids: c.map(k => k.i), ...x });
  mem.n = (mem.n || 0) + 1; const calm = mem.n <= 3, rich = richest(G, p, rnd);

  if (calm && (r < 1 || rnd() < .4)) {
    const three = VEG.find(t => countOf(h, t) >= 3), two = VEG.find(t => countOf(h, t) >= 2);
    if (three && rich && rnd() < .55) return play(h.filter(c => c.t === three).slice(0, 3), { target: rich, name: lid ? pickFrom(['capac', 'satul', 'maiia', 'banu'], rnd) : 'capac' });
    if (VEG.every(t => one(t)) && fetchable(G).some(t => WORTH[t] > 30) && rnd() < .5) return play(VEG.map(one), { name: fetchable(G).sort((a, b) => (WORTH[b] || 0) - (WORTH[a] || 0))[0] });
    if (two && rich && rnd() < (lid ? .35 : .65)) return play(h.filter(c => c.t === two).slice(0, 2), { target: rich });
    if (one('ziua') && rich && rnd() < .45) return play([one('ziua')], { target: rich });
  }
  /* are mai multe ture de făcut: le dă mai departe dacă poate */
  if (G.due > 1 && one('maiia') && (r > .05 || rnd() < .5)) return play([one('maiia')]);
  if (r > fear) {
    if (one('lanterna') && !known) return play([one('lanterna')]);
    if (one('maiia') && (r === 1 || rnd() < .55)) return play([one('maiia')]);
    if (one('satul')) return play([one('satul')]);
    if (one('maiia')) return play([one('maiia')]);
    if (one('cutremur') && (known || r > .45)) return play([one('cutremur')]);
  } else if (one('lanterna') && !known && rnd() < .1) return play([one('lanterna')]);
  return { a: 'take' };
}

/* Altcineva a jucat o carte. Botul se bagă sau nu; hotărăște o dată la fiecare carte. */
export function reaction(G, p, rnd) {
  const w = G.wait; if (!w || w.k !== 'react' || w.last === p || !G.hands[p].some(c => c.t === 'banu')) return null;
  const how = outcome(w), hit = w.target === p, yes = q => rnd() < q ? { a: 'nope' } : null;
  if (w.by === p) return how === 'stop' ? yes(.5) : null;
  if (how !== 'go') return null;
  const trap = risk(G, p) === 1; /* știe că urmează bomba și celălalt vrea să scape */
  if (trap && ['satul', 'maiia', 'cutremur'].includes(w.act) && after(G, w.by) === p) return yes(.85);
  if (hit) return yes({ maiia: .45, doi: .5, trei: .55, ziua: .3 }[w.act] || 0);
  return yes({ patru: .18, satul: .05, lanterna: .04 }[w.act] || 0);
}

/* Ce mai are de ales: capac, loc în teanc, cadou, cartea altuia. */
export function chore(G, p, rnd) {
  const w = G.wait; if (!w || w.who !== p) return null;
  if (w.k === 'bum') return G.hands[p].some(c => c.t === 'capac') ? { a: 'lid' } : null;
  if (w.k === 'pick') return { a: 'pick', at: Math.floor(rnd() * G.hands[w.target].length) };
  if (w.k === 'gift') return { a: 'gift', id: giftChoice(G, p) };
  if (w.k === 'peek') return { a: 'seen' };
  if (w.k === 'hide') { const n = G.deck.length, q = rnd(), own = G.due > 1; return { a: 'hide', at: Math.min(n, own ? 2 + Math.floor(rnd() * n) : q < .4 ? 0 : q < .55 ? 1 : q < .63 ? 2 : Math.floor(rnd() * (n + 1))) }; }
  return null;
}
