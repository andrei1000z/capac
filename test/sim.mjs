/* Mii de partide între boți: verifică regulile și echilibrul. */
import * as E from '../src/engine.js'; import * as B from '../src/bot.js';
const seed = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function check(G) {
  const live = E.alive(G), bad = E.badLeft(G) + (G.wait?.card ? 1 : 0);
  if (G.phase === 'play' && bad !== live.length - 1) throw Error('bombe ' + bad + ' la ' + live.length);
  if (G.phase === 'play' && G.due < 1) throw Error('ture ' + G.due);
  const ids = [...G.deck, ...G.pile, ...Object.values(G.hands).flat(), ...(G.wait?.card ? [G.wait.card] : [])].map(c => c.i); if (new Set(ids).size !== ids.length) throw Error('carte dublată');
  for (const p of live) if (E.privateView(G, p).me.length !== G.hands[p].length) throw Error('mâna');
  const pub = JSON.stringify(E.publicView(G)); if (pub.includes('"x":')) throw Error('scurgere');
}
/* atacul: două ture; atacul peste atac adună ce a rămas */
{
  const rnd = seed(5), G = E.newGame(['a', 'b', 'c'], rnd), mk = (i, t) => ({ i, t }); G.turn = 'a'; G.due = 1; G.pushed = false; G.deck = Array.from({ length: 12 }, (_, k) => mk(500 + k, 'costel')); G.deck.push(mk(600, 'bum'), mk(601, 'bum'));
  G.hands.a = [mk(700, 'maiia')]; G.hands.b = [mk(701, 'maiia'), mk(702, 'banu')]; G.hands.c = [mk(703, 'satul')]; const go = (p, m) => { const r = E.apply(G, p, m, rnd); if (!r.ok) throw Error(p + ' ' + r.err); };
  go('a', { a: 'play', ids: [700] }); E.timeout(G, rnd); if (G.turn !== 'b' || G.due !== 2) throw Error('atac 1'); go('b', { a: 'take' }); if (G.turn !== 'b' || G.due !== 1) throw Error('a doua tură');
  go('b', { a: 'play', ids: [701] }); E.timeout(G, rnd); if (G.turn !== 'c' || G.due !== 3) throw Error('atac adunat ' + G.due); go('c', { a: 'play', ids: [703] }); go('b', { a: 'nope' }); E.timeout(G, rnd); if (G.turn !== 'c' || G.due !== 3) throw Error('ba nu');
  go('c', { a: 'take' }); go('c', { a: 'take' }); go('c', { a: 'take' }); if (G.turn !== 'a' || G.due !== 1) throw Error('s-a terminat atacul'); console.log('atac, sărit peste, „Ba nu!”: ok');
}
const N = +process.argv[2] || 1500; const rows = [];
for (let n = 2; n <= 8; n++) {
  let draws = 0, secs = 0, plays = 0, bums = 0, nopes = 0, first = 0, handMax = 0, longest = 0, dueMax = 0;
  for (let g = 0; g < N; g++) {
    const rnd = seed(g * 97 + n), pids = Array.from({ length: n }, (_, i) => 'p' + i), G = E.newGame(pids, rnd), start = G.turn; let steps = 0, sec = 0, lastSeq = 0, mem = {}, turnNo = 0;
    while (G.phase === 'play') {
      if (++steps > 4000) throw Error('nu se termină');
      const w = G.wait; let r;
      if (!w) { const t = G.ev.findLast(e => e.e === 'turn' || e.e === 'more')?.s; if (t !== turnNo) { mem = {}; turnNo = t; } const m = B.turnMove(G, G.turn, rnd, mem); r = E.apply(G, G.turn, m, rnd); if (!r.ok) throw Error('mișcare greșită ' + JSON.stringify(m) + r.err); sec += 1.8; }
      else if (w.k === 'react') { let did = false; for (const p of E.shuffle(E.alive(G), rnd)) { const m = B.reaction(G, p, rnd); if (m) { r = E.apply(G, p, m, rnd); if (!r.ok) throw Error('reacție ' + r.err); did = true; sec += 1.5; break; } } if (!did) { E.timeout(G, rnd); sec += 3.8; } }
      else { let did = false; for (const p of E.alive(G)) { const m = B.chore(G, p, rnd); if (m) { r = E.apply(G, p, m, rnd); if (!r.ok) throw Error('treabă ' + JSON.stringify(m) + r.err); did = true; sec += 1.5; break; } } if (!did) { E.timeout(G, rnd); sec += 2.5; } }
      for (const e of G.ev) if (e.s > lastSeq) { lastSeq = e.s; if (e.e === 'take' || e.e === 'bum') draws++; if (e.e === 'play') plays++; if (e.e === 'bum') bums++; if (e.e === 'nope') nopes++; dueMax = Math.max(dueMax, e.due || 0); }
      check(G); handMax = Math.max(handMax, ...Object.values(G.hands).map(h => h.length));
    }
    if (G.winner === start) first++; secs += sec; longest = Math.max(longest, sec);
  }
  const f = x => (x / N).toFixed(1); rows.push({ jucători: n, teanc: 16 + 5 * n, trase: f(draws), jucate: f(plays), bombe: f(bums), 'ba nu': f(nopes), minute: f(secs / 60), 'cea mai lungă': (longest / 60).toFixed(1), 'primul câștigă': (first / N * 100).toFixed(0) + '% din ' + (100 / n).toFixed(0), 'mână max': handMax, 'ture max': dueMax });
}
console.table(rows);
