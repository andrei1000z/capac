/* Regulile jocului. Fără DOM, fără ceas, fără rețea: primește o mișcare, schimbă starea, notează ce s-a întâmplat. */

export const VEG = ['costel', 'gogu', 'nuti', 'marcel'];
export const ACTIONS = ['satul', 'maiia', 'lanterna', 'cutremur', 'ziua', 'banu'];
export const NAMEABLE = ['capac', ...ACTIONS, ...VEG];
export const MAX_PLAYERS = 8;
export const HAND = 6; /* plus un capac */

export const TIME = {
  react: 3800,   // cât ai la dispoziție să spui „Ba nu!”
  gift: 15000,
  peek: 14000,
  pick: 9000,
  lid: 9000,     // să pui capacul
  boom: 2300,    // n-ai capac: câteva clipe până sare
  hide: 22000,
  turn: 45000
};

const isVeg = t => VEG.includes(t);

/* Câte cărți din fiecare, după numărul de jucători. */
export function recipe(n) {
  const left = 16 + 5 * n, bad = n - 1, lids = n <= 4 ? 2 : n <= 6 ? 3 : 4; /* left = cât rămâne în teanc după împărțit */
  const rest = left - bad - lids + HAND * n;
  const share = { satul: .105, maiia: .1, lanterna: .12, cutremur: .085, ziua: .075, banu: .115 };
  const deck = {}; let used = 0;
  for (const t in share) { deck[t] = Math.max(2, Math.round(rest * share[t])); used += deck[t]; }
  const veg = rest - used;
  VEG.forEach((t, i) => { deck[t] = Math.floor(veg / 4) + (i < veg % 4 ? 1 : 0); });
  return { deck, lids, bad };
}

export function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* deck[0] e cartea de deasupra. due = câte ture mai are de făcut cel care e la rând. */
export function newGame(pids, rnd, num = 1) {
  const { deck, lids, bad } = recipe(pids.length);
  let id = 0; const mk = t => ({ i: ++id, t });
  const pool = []; for (const t in deck) for (let k = 0; k < deck[t]; k++) pool.push(mk(t));
  shuffle(pool, rnd);
  const G = {
    num, phase: 'play', seats: [...pids], hands: {}, out: [], deck: [], pile: [],
    turn: null, due: 1, pushed: false, wait: null, wid: 0, tid: 0, know: {}, winner: null, seq: 0, ev: []
  };
  for (const p of pids) { G.hands[p] = [mk('capac'), ...pool.splice(0, HAND)]; G.know[p] = {}; }
  for (let k = 0; k < lids; k++) pool.push(mk('capac'));
  for (let k = 0; k < bad; k++) pool.push(mk('bum'));
  G.deck = shuffle(pool, rnd);
  G.turn = pids[Math.floor(rnd() * pids.length)];
  note(G, { e: 'deal' }); G.tid++; note(G, { e: 'turn', p: G.turn, due: 1 });
  return G;
}

export const alive = G => G.seats.filter(p => !G.out.includes(p));
export const isAlive = (G, p) => G.seats.includes(p) && !G.out.includes(p);
export const badLeft = G => G.deck.reduce((n, c) => n + (c.t === 'bum'), 0);
const has = (G, p, t) => G.hands[p].some(c => c.t === t);

function note(G, e, x) {
  const o = { s: ++G.seq, ...e }; if (x) o.x = x;
  G.ev.push(o); if (G.ev.length > 16) G.ev.shift();
}
function setWait(G, w) { G.wait = w ? { id: ++G.wid, ...w } : null; if (!w) G.tid++; }
function spend(G, p, t) { const h = G.hands[p], k = h.findIndex(c => c.t === t); return h.splice(k, 1)[0]; }

/* Cine urmează după cineva. */
export function after(G, p) { let k = G.seats.indexOf(p); do k = (k + 1) % G.seats.length; while (G.out.includes(G.seats[k])); return G.seats[k]; }

function nextTurn(G, due = 1, pushed = false) {
  const live = alive(G);
  if (live.length === 1) { G.phase = 'over'; G.winner = live[0]; G.wait = null; note(G, { e: 'win', p: live[0] }); return; }
  G.turn = after(G, G.turn); G.due = due; G.pushed = pushed; setWait(G, null); note(G, { e: 'turn', p: G.turn, due });
}
/* S-a terminat o tură. Dacă mai are de făcut, rămâne la rând. */
function oneDone(G) {
  if (--G.due > 0) { setWait(G, null); note(G, { e: 'more', p: G.turn, due: G.due }); } else nextTurn(G);
}

/* Ce înseamnă cărțile alese: o acțiune, o pereche, trei la fel, patru diferite sau nimic. */
export function meaning(types) {
  if (types.length === 1) return ACTIONS.includes(types[0]) && types[0] !== 'banu' ? types[0] : null;
  if (!types.every(isVeg)) return null;
  const kinds = new Set(types).size;
  if (kinds === 1 && types.length === 2) return 'doi';
  if (kinds === 1 && types.length === 3) return 'trei';
  if (kinds === 4 && types.length === 4) return 'patru';
  return null;
}
export const NEEDS = {
  satul: [], maiia: [], lanterna: [], cutremur: [], ziua: ['target'],
  doi: ['target'], trei: ['target', 'name'], patru: ['fetch']
};

export const fetchable = G => [...new Set(G.pile.map(c => c.t))].filter(t => t !== 'bum' && t !== 'capac');

const no = err => ({ ok: false, err });
const YES = { ok: true };

/* O mișcare făcută de un jucător. */
export function apply(G, p, m, rnd) {
  if (G.phase !== 'play' || !isAlive(G, p)) return no('Nu acum.');
  const w = G.wait, mine = G.turn === p;

  switch (m.a) {
    case 'take': if (w || !mine) return no('Nu e rândul tău.'); draw(G, p); return YES;
    case 'play': {
      if (w || !mine) return no('Nu e rândul tău.');
      const ids = [...new Set(m.ids || [])], cards = ids.map(i => G.hands[p].find(c => c.i === i));
      if (!cards.length || cards.some(c => !c)) return no('Nu mai ai cartea asta.');
      const types = cards.map(c => c.t), act = meaning(types); if (!act) return no('Cărțile astea nu merg împreună.');
      const need = NEEDS[act], w2 = { k: 'react', by: p, act, types, nopes: 0, last: p, ms: TIME.react };
      if (need.includes('target')) {
        if (m.target === p || !isAlive(G, m.target)) return no('Alege pe cineva.');
        if (!G.hands[m.target].length) return no('N-are nicio carte.');
        w2.target = m.target;
      }
      if (act === 'maiia') w2.target = after(G, p);
      if (need.includes('name')) { if (!NAMEABLE.includes(m.name)) return no('Alege o carte.'); w2.name = m.name; }
      if (need.includes('fetch')) { if (!fetchable(G).includes(m.name)) return no('Alege o carte.'); w2.name = m.name; }
      G.hands[p] = G.hands[p].filter(c => !ids.includes(c.i)); G.pile.push(...cards);
      note(G, { e: 'play', p, t: types, act, to: w2.target, name: w2.name });
      setWait(G, w2); return YES;
    }
    case 'nope': {
      if (!w || w.k !== 'react') return no('Prea târziu.');
      if (w.last === p) return no('E cartea ta.');
      if (!has(G, p, 'banu')) return no('N-ai „Ba nu!”.');
      G.pile.push(spend(G, p, 'banu')); w.nopes++; w.last = p;
      note(G, { e: 'nope', p, on: outcome(w) }); setWait(G, { ...w, ms: TIME.react }); return YES;
    }
    case 'gift': {
      if (!w || w.k !== 'gift' || w.who !== p) return no('Nu acum.');
      const k = G.hands[p].findIndex(c => c.i === m.id); if (k < 0) return no('Nu mai ai cartea asta.');
      const c = G.hands[p].splice(k, 1)[0]; G.hands[w.to].push(c);
      note(G, { e: 'gift', p, to: w.to }, { [p]: c, [w.to]: c }); setWait(G, null); return YES;
    }
    case 'pick': {
      if (!w || w.k !== 'pick' || w.who !== p) return no('Nu acum.');
      steal(G, p, w.target, Math.max(0, Math.min(G.hands[w.target].length - 1, m.at | 0))); setWait(G, null); return YES;
    }
    case 'seen': if (!w || w.k !== 'peek' || w.who !== p) return no('Nu acum.'); setWait(G, null); return YES;
    case 'lid': {
      if (!w || w.k !== 'bum' || w.who !== p) return no('Nu acum.');
      if (!has(G, p, 'capac')) return no('N-ai capac.');
      spend(G, p, 'capac'); note(G, { e: 'lid', p }); setWait(G, { k: 'hide', who: p, card: w.card, ms: TIME.hide }); return YES;
    }
    case 'hide': {
      if (!w || w.k !== 'hide' || w.who !== p) return no('Nu acum.');
      const at = Math.max(0, Math.min(G.deck.length, m.at | 0));
      G.deck.splice(at, 0, w.card); for (const q of G.seats) if (q !== p) G.know[q] = {};
      G.know[p][w.card.i] = 'bum'; note(G, { e: 'hide', p }, { [p]: at }); oneDone(G); return YES;
    }
  }
  return no('Nu acum.');
}

/* 'go' merge, 'stop' e anulată. */
export const outcome = w => w.nopes % 2 ? 'stop' : 'go';

/* Cineva trage cartea de deasupra. */
function draw(G, p) {
  const c = G.deck.shift(); for (const q of G.seats) delete G.know[q][c.i];
  if (c.t === 'bum') { note(G, { e: 'bum', p }); setWait(G, { k: 'bum', who: p, card: c, ms: has(G, p, 'capac') ? TIME.lid : TIME.boom }); return; }
  G.hands[p].push(c); note(G, { e: 'take', p }, { [p]: c }); oneDone(G);
}

function steal(G, p, from, k) {
  const c = G.hands[from].splice(k, 1)[0]; if (!c) return;
  G.hands[p].push(c); note(G, { e: 'steal', p, from }, { [p]: c, [from]: c });
}

/* A trecut timpul: cartea jucată își face efectul, iar cine n-a ales nimic primește o alegere la întâmplare. */
export function timeout(G, rnd, choose) {
  if (G.phase !== 'play') return;
  const w = G.wait, any = n => Math.floor(rnd() * n);
  if (!w) return apply(G, G.turn, { a: 'take' }, rnd);
  switch (w.k) {
    case 'react': return settle(G, w, rnd);
    case 'gift': return apply(G, w.who, { a: 'gift', id: choose ? choose(G, w.who) : G.hands[w.who][any(G.hands[w.who].length)].i }, rnd);
    case 'pick': return apply(G, w.who, { a: 'pick', at: any(G.hands[w.target].length) }, rnd);
    case 'peek': return apply(G, w.who, { a: 'seen' }, rnd);
    case 'hide': return apply(G, w.who, { a: 'hide', at: any(G.deck.length + 1) }, rnd);
    case 'bum': {
      if (has(G, w.who, 'capac')) return apply(G, w.who, { a: 'lid' }, rnd);
      G.hands[w.who] = []; G.out.push(w.who); note(G, { e: 'dead', p: w.who }); nextTurn(G); return;
    }
  }
}

function settle(G, w, rnd) {
  const how = outcome(w), p = w.by; note(G, { e: how, p, act: w.act, to: w.target });
  if (how === 'stop') return setWait(G, null);
  switch (w.act) {
    case 'satul': return oneDone(G);
    case 'maiia': return nextTurn(G, 2 + (G.pushed ? G.due : 0), true);
    case 'cutremur': shuffle(G.deck, rnd); for (const q of G.seats) G.know[q] = {}; note(G, { e: 'quake', p }); return setWait(G, null);
    case 'lanterna': {
      const look = G.deck.slice(0, 3); for (const c of look) G.know[p][c.i] = c.t;
      note(G, { e: 'peek', p, n: look.length }); return setWait(G, { k: 'peek', who: p, types: look.map(c => c.t), ms: TIME.peek });
    }
    case 'ziua': {
      if (!isAlive(G, w.target) || !G.hands[w.target].length) return setWait(G, null);
      return setWait(G, { k: 'gift', to: p, who: w.target, ms: TIME.gift });
    }
    case 'doi': {
      if (!isAlive(G, w.target) || !G.hands[w.target].length) return setWait(G, null);
      shuffle(G.hands[w.target], rnd); return setWait(G, { k: 'pick', who: p, target: w.target, ms: TIME.pick });
    }
    case 'trei': {
      const k = G.hands[w.target].findIndex(c => c.t === w.name); note(G, { e: 'asked', p, from: w.target, t: w.name, ok: k >= 0 });
      if (k >= 0) steal(G, p, w.target, k);
      return setWait(G, null);
    }
    case 'patru': {
      const k = G.pile.map(c => c.t).lastIndexOf(w.name);
      if (k >= 0) { const c = G.pile.splice(k, 1)[0]; G.hands[p].push(c); note(G, { e: 'fetch', p, t: c.t }, { [p]: c }); }
      return setWait(G, null);
    }
  }
}

/* Cât mai așteptăm acum și pentru ce. */
export const clock = G => G.wait ? { id: 'w' + G.wait.id, ms: G.wait.ms } : { id: 't' + G.tid, ms: TIME.turn };

/* Ce vede toată lumea. */
export function publicView(G) {
  const w = G.wait;
  return {
    num: G.num, phase: G.phase, seats: G.seats, out: G.out, turn: G.turn, due: G.due, winner: G.winner,
    count: Object.fromEntries(G.seats.map(p => [p, G.hands[p].length])),
    deck: G.deck.length, bad: badLeft(G) + (w && w.card ? 1 : 0), pile: G.pile.map(c => c.t),
    wait: w && { id: w.id, k: w.k, ms: w.ms, by: w.by, who: w.who, act: w.act, types: w.k === 'peek' ? undefined : w.types, target: w.target, name: w.name, last: w.last, how: w.k === 'react' ? outcome(w) : undefined, to: w.to },
    tid: G.tid, ev: G.ev.map(({ x, ...e }) => e)
  };
}
/* Ce vede doar un jucător. seen = cărțile din teanc pe care le știe: [poziția de sus, tipul]. */
export function privateView(G, p) {
  if (!G.hands[p]) return null;
  const seen = []; G.deck.forEach((c, i) => { const t = G.know[p][c.i]; if (t) seen.push([i, t]); });
  const x = {}; for (const e of G.ev) if (e.x && p in e.x) x[e.s] = e.x[p];
  return { me: G.hands[p], seen, x, peek: G.wait && G.wait.k === 'peek' && G.wait.who === p ? G.wait.types : undefined };
}
