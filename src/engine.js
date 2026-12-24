/* Regulile jocului. Fără DOM, fără ceas, fără rețea: primește o mișcare, schimbă starea, notează ce s-a întâmplat. */

export const VEG = ['costel', 'gogu', 'nuti', 'marcel'];
export const ACTIONS = ['satul', 'maiia', 'lanterna', 'cutremur', 'ziua', 'banu'];
export const NAMEABLE = ['capac', ...ACTIONS, ...VEG];
export const MAX_PLAYERS = 8;
export const HAND = 5;

export const TIME = {
  react: 3400,   // cât ai la dispoziție să spui „Ba nu!”
  gift: 14000,
  peek: 16000,
  pick: 9000,
  lid: 9000,     // să pui capacul
  boom: 2300,    // n-ai capac: câteva clipe până sare
  hide: 22000,
  turn: 45000
};

const isVeg = t => VEG.includes(t);

/* Câte cărți din fiecare, după numărul de jucători. */
export function recipe(n) {
  const shelf = 9 + 5 * n, bad = n - 1, lids = n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const rest = shelf - bad - lids + HAND * n;
  const share = { satul: .115, maiia: .1, lanterna: .125, cutremur: .07, ziua: .055, banu: .12 };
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

export function newGame(pids, rnd, num = 1) {
  const { deck, lids, bad } = recipe(pids.length);
  let id = 0; const mk = t => ({ i: ++id, t });
  const pool = []; for (const t in deck) for (let k = 0; k < deck[t]; k++) pool.push(mk(t));
  shuffle(pool, rnd);
  const G = {
    num, phase: 'play', seats: [...pids], hands: {}, out: [], shelf: [], pile: [],
    turn: null, wait: null, wid: 0, tid: 0, know: {}, labels: {}, winner: null, seq: 0, ev: []
  };
  for (const p of pids) { G.hands[p] = [mk('capac'), ...pool.splice(0, HAND)]; G.know[p] = {}; }
  for (let k = 0; k < lids; k++) pool.push(mk('capac'));
  for (let k = 0; k < bad; k++) pool.push(mk('bum'));
  G.shelf = shuffle(pool, rnd);
  G.turn = pids[Math.floor(rnd() * pids.length)];
  note(G, { e: 'deal' }); G.tid++; note(G, { e: 'turn', p: G.turn });
  return G;
}

export const alive = G => G.seats.filter(p => !G.out.includes(p));
export const isAlive = (G, p) => G.seats.includes(p) && !G.out.includes(p);
export const badLeft = G => G.shelf.reduce((n, c) => n + (c.t === 'bum'), 0);
const has = (G, p, t) => G.hands[p].some(c => c.t === t);
const endIndex = (G, side) => side === 'L' ? 0 : G.shelf.length - 1;

function note(G, e, x) {
  const o = { s: ++G.seq, ...e }; if (x) o.x = x;
  G.ev.push(o); if (G.ev.length > 36) G.ev.shift();
}
function setWait(G, w) { G.wait = w ? { id: ++G.wid, ...w } : null; if (!w) G.tid++; }
function spend(G, p, t) { const h = G.hands[p], k = h.findIndex(c => c.t === t); const c = h.splice(k, 1)[0]; return c; }

function nextTurn(G) {
  const live = alive(G);
  if (live.length === 1) { G.phase = 'over'; G.winner = live[0]; G.wait = null; note(G, { e: 'win', p: live[0] }); return; }
  let k = G.seats.indexOf(G.turn);
  do k = (k + 1) % G.seats.length; while (G.out.includes(G.seats[k]));
  G.turn = G.seats[k]; setWait(G, null); note(G, { e: 'turn', p: G.turn });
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
  satul: [], maiia: ['target', 'side'], lanterna: ['side'], cutremur: [], ziua: [],
  doi: ['target'], trei: ['target', 'name'], patru: ['fetch']
};

export const fetchable = G => [...new Set(G.pile.map(c => c.t))].filter(t => t !== 'bum' && t !== 'capac');

const no = err => ({ ok: false, err });
const YES = { ok: true };

/* O mișcare făcută de un jucător. */
export function apply(G, p, m, rnd) {
  if (G.phase !== 'play' || !isAlive(G, p)) return no('nu acum');
  const w = G.wait, mine = G.turn === p;

  switch (m.a) {
    case 'take': {
      if (w || !mine) return no('nu e rândul tău');
      if (m.side !== 'L' && m.side !== 'R') return no('capăt');
      open(G, p, m.side); return YES;
    }
    case 'play': {
      if (w || !mine) return no('nu e rândul tău');
      const ids = [...new Set(m.ids || [])], cards = ids.map(i => G.hands[p].find(c => c.i === i));
      if (!cards.length || cards.some(c => !c)) return no('nu ai cartea');
      const types = cards.map(c => c.t), act = meaning(types); if (!act) return no('nu merg împreună');
      const need = NEEDS[act], w2 = { k: 'react', by: p, act, types, nopes: 0, last: p, ms: TIME.react };
      if (need.includes('target')) {
        if (m.target === p || !isAlive(G, m.target)) return no('alege pe cineva');
        if (act !== 'maiia' && !G.hands[m.target].length) return no('n-are nicio carte');
        w2.target = m.target;
      }
      if (need.includes('side')) { if (m.side !== 'L' && m.side !== 'R') return no('alege un capăt'); w2.side = m.side; }
      if (need.includes('name')) { if (!NAMEABLE.includes(m.name)) return no('alege o carte'); w2.name = m.name; }
      if (need.includes('fetch')) { if (!fetchable(G).includes(m.name)) return no('alege o carte'); w2.name = m.name; }
      G.hands[p] = G.hands[p].filter(c => !ids.includes(c.i)); G.pile.push(...cards);
      note(G, { e: 'play', p, t: types, act, to: w2.target, side: w2.side, name: w2.name });
      setWait(G, w2); return YES;
    }
    case 'nope': {
      if (!w || w.k !== 'react') return no('prea târziu');
      if (w.last === p) return no('e cartea ta');
      if (!has(G, p, 'banu')) return no('n-ai „Ba nu!”');
      G.pile.push(spend(G, p, 'banu')); w.refuse ? w.refuse.nopes++ : w.nopes++; w.last = p;
      note(G, { e: 'nope', p, on: outcome(w) }); setWait(G, { ...w, ms: TIME.react }); return YES;
    }
    case 'refuse': {
      if (!w || w.k !== 'react' || w.act !== 'maiia' || w.target !== p) return no('nu acum');
      if (outcome(w) !== 'go') return no('nu mai e nevoie');
      if (!has(G, p, 'satul')) return no('n-ai „Sunt sătul!”');
      G.pile.push(spend(G, p, 'satul')); note(G, { e: 'refuse', p });
      setWait(G, { ...w, refuse: { nopes: 0 }, last: p, ms: TIME.react }); return YES;
    }
    case 'gift': {
      if (!w || w.k !== 'gifts' || !w.from.includes(p)) return no('nu acum');
      const k = G.hands[p].findIndex(c => c.i === m.id); if (k < 0) return no('nu ai cartea');
      const c = G.hands[p].splice(k, 1)[0]; G.hands[w.to].push(c); w.from = w.from.filter(q => q !== p);
      note(G, { e: 'gift', p, to: w.to }, { [p]: c, [w.to]: c });
      if (!w.from.length) setWait(G, null);
      return YES;
    }
    case 'pick': {
      if (!w || w.k !== 'pick' || w.who !== p) return no('nu acum');
      steal(G, p, w.target, Math.max(0, Math.min(G.hands[w.target].length - 1, m.at | 0))); setWait(G, null); return YES;
    }
    case 'label': {
      if (!w || w.k !== 'peek' || w.who !== p) return no('nu acum');
      if (m.k) {
        const id = w.ids[m.at]; if (!id || !['bun', 'stricat'].includes(m.k)) return no('etichetă');
        for (const q in G.labels) if (G.labels[q].by === p) delete G.labels[q];
        G.labels[id] = { by: p, k: m.k }; note(G, { e: 'label', p, at: m.at, side: w.side, k: m.k });
      }
      setWait(G, null); return YES;
    }
    case 'lid': {
      if (!w || w.k !== 'bum' || w.who !== p) return no('nu acum');
      if (!has(G, p, 'capac')) return no('n-ai capac');
      spend(G, p, 'capac'); note(G, { e: 'lid', p }); setWait(G, { k: 'hide', who: p, card: w.card, ms: TIME.hide }); return YES;
    }
    case 'hide': {
      if (!w || w.k !== 'hide' || w.who !== p) return no('nu acum');
      const at = Math.max(0, Math.min(G.shelf.length, m.at | 0));
      G.shelf.splice(at, 0, w.card); G.labels = {};
      for (const q of G.seats) if (q !== p) G.know[q] = {};
      G.know[p][w.card.i] = 'bum'; note(G, { e: 'hide', p }, { [p]: at }); nextTurn(G); return YES;
    }
  }
  return no('?');
}

/* 'go' merge, 'stop' anulată, 'full' refuzată cu „Sunt sătul!”. */
export function outcome(w) {
  if (w.refuse) return w.refuse.nopes % 2 ? 'go' : 'full';
  return w.nopes % 2 ? 'stop' : 'go';
}

/* Cineva desface un borcan de la un capăt. */
function open(G, p, side, pushed) {
  const c = G.shelf.splice(endIndex(G, side), 1)[0]; delete G.labels[c.i]; for (const q of G.seats) delete G.know[q][c.i];
  if (c.t === 'bum') {
    const lid = has(G, p, 'capac'); note(G, { e: 'bum', p, side, pushed });
    setWait(G, { k: 'bum', who: p, card: c, ms: lid ? TIME.lid : TIME.boom }); return;
  }
  G.hands[p].push(c); note(G, { e: 'take', p, side, pushed }, { [p]: c }); nextTurn(G);
}

function steal(G, p, from, k) {
  const c = G.hands[from].splice(k, 1)[0]; if (!c) return;
  G.hands[p].push(c); note(G, { e: 'steal', p, from }, { [p]: c, [from]: c });
}

/* A trecut timpul: cartea jucată își face efectul, iar cine n-a ales nimic primește o alegere la întâmplare. */
export function timeout(G, rnd, choose) {
  if (G.phase !== 'play') return;
  const w = G.wait, any = n => Math.floor(rnd() * n);
  if (!w) return apply(G, G.turn, { a: 'take', side: rnd() < .5 ? 'L' : 'R' }, rnd);
  switch (w.k) {
    case 'react': return settle(G, w, rnd);
    case 'gifts': for (const p of [...w.from]) apply(G, p, { a: 'gift', id: choose ? choose(G, p) : G.hands[p][any(G.hands[p].length)].i }, rnd); return;
    case 'pick': return apply(G, w.who, { a: 'pick', at: any(G.hands[w.target].length) }, rnd);
    case 'peek': return apply(G, w.who, { a: 'label' }, rnd);
    case 'hide': return apply(G, w.who, { a: 'hide', at: any(G.shelf.length + 1) }, rnd);
    case 'bum': {
      if (has(G, w.who, 'capac')) return apply(G, w.who, { a: 'lid' }, rnd);
      G.hands[w.who] = []; G.out.push(w.who); note(G, { e: 'dead', p: w.who }); nextTurn(G); return;
    }
  }
}

function settle(G, w, rnd) {
  const how = outcome(w), p = w.by; note(G, { e: how, p, act: w.act, to: w.target });
  if (how === 'stop') return setWait(G, null);
  if (how === 'full') return nextTurn(G);
  switch (w.act) {
    case 'satul': return nextTurn(G);
    case 'maiia': return open(G, w.target, w.side, p);
    case 'cutremur': shuffle(G.shelf, rnd); G.labels = {}; for (const q of G.seats) G.know[q] = {}; note(G, { e: 'quake', p }); return setWait(G, null);
    case 'lanterna': {
      const n = Math.min(3, G.shelf.length), look = w.side === 'L' ? G.shelf.slice(0, n) : G.shelf.slice(-n).reverse();
      for (const c of look) G.know[p][c.i] = c.t;
      note(G, { e: 'peek', p, side: w.side, n }, { [p]: look.map(c => c.t) });
      return setWait(G, { k: 'peek', who: p, side: w.side, ids: look.map(c => c.i), types: look.map(c => c.t), ms: TIME.peek });
    }
    case 'ziua': {
      const from = alive(G).filter(q => q !== p && G.hands[q].length); note(G, { e: 'party', p });
      return setWait(G, from.length ? { k: 'gifts', to: p, from, ms: TIME.gift } : null);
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
  const w = G.wait, idx = {}; G.shelf.forEach((c, i) => { idx[c.i] = i; });
  return {
    num: G.num, phase: G.phase, seats: G.seats, out: G.out, turn: G.turn, winner: G.winner,
    count: Object.fromEntries(G.seats.map(p => [p, G.hands[p].length])),
    shelf: G.shelf.length, bad: badLeft(G) + (w && w.card ? 1 : 0),
    labels: Object.entries(G.labels).filter(([i]) => i in idx).map(([i, l]) => [idx[i], l.by, l.k]),
    pile: G.pile.map(c => c.t),
    wait: w && { id: w.id, k: w.k, ms: w.ms, by: w.by, who: w.who, act: w.act, types: w.k === 'peek' ? undefined : w.types, target: w.target, side: w.side, name: w.name, last: w.last, how: w.k === 'react' ? outcome(w) : undefined, to: w.to, from: w.from, n: w.k === 'peek' ? w.ids.length : undefined },
    tid: G.tid, ev: G.ev.map(({ x, ...e }) => e)
  };
}
/* Ce vede doar un jucător. */
export function privateView(G, p) {
  if (!G.hands[p]) return null;
  const seen = []; G.shelf.forEach((c, i) => { const t = G.know[p][c.i]; if (t) seen.push([i, t]); });
  const x = {}; for (const e of G.ev) if (e.x && p in e.x) x[e.s] = e.x[p];
  return { me: G.hands[p], seen, x, peek: G.wait && G.wait.k === 'peek' && G.wait.who === p ? G.wait.types : undefined };
}
