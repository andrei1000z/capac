/* Mii de partide între boți: verifică regulile și echilibrul. */
import * as E from '../src/engine.js'; import * as B from '../src/bot.js';
const seed = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const total = G => G.shelf.length + G.pile.length + Object.values(G.hands).flat().length;
function check(G, start, gone) {
  const live = E.alive(G), bad = E.badLeft(G) + (G.wait?.card ? 1 : 0);
  if (G.phase === 'play' && bad !== live.length - 1 && !(G.wait?.k === 'bum')) throw Error('borcane stricate ' + bad + ' la ' + live.length);
  const ids = [...G.shelf, ...G.pile, ...Object.values(G.hands).flat(), ...(G.wait?.card ? [G.wait.card] : [])].map(c => c.i); if (new Set(ids).size !== ids.length) throw Error('carte dublată');
  for (const p of live) { const v = E.privateView(G, p); if (v.me.length !== G.hands[p].length) throw Error('mâna'); }
  const pub = JSON.stringify(E.publicView(G)); if (pub.includes('"x":')) throw Error('scurgere');
}
const N = +process.argv[2] || 1500; const rows = [];
for (let n = 2; n <= 8; n++) {
  let turns = 0, secs = 0, plays = 0, bums = 0, nopes = 0, refuse = 0, max = 0, first = 0, handMax = 0, longest = 0, quake = 0; const acts = {};
  for (let g = 0; g < N; g++) {
    const rnd = seed(g * 97 + n), pids = Array.from({ length: n }, (_, i) => 'p' + i), G = E.newGame(pids, rnd); const start = G.turn; let steps = 0, sec = 0, lastSeq = 0, mem = {}, tid = -1;
    while (G.phase === 'play') {
      if (++steps > 4000) throw Error('nu se termină');
      const w = G.wait; let r;
      if (!w) { if (G.tid !== tid && G.ev.at(-1).e === 'turn') mem = {}; tid = G.tid; const m = B.turnMove(G, G.turn, rnd, mem); r = E.apply(G, G.turn, m, rnd); if (!r.ok) throw Error('mișcare greșită ' + JSON.stringify(m) + r.err); sec += 1.6; }
      else if (w.k === 'react') { let did = false; for (const p of E.shuffle(E.alive(G), rnd)) { const m = B.reaction(G, p, rnd); if (m) { r = E.apply(G, p, m, rnd); if (!r.ok) throw Error('reacție ' + JSON.stringify(m) + r.err); did = true; sec += 1.5; break; } } if (!did) { E.timeout(G, rnd); sec += 3.4; } }
      else { let did = false; for (const p of E.alive(G)) { const m = B.chore(G, p, rnd); if (m) { r = E.apply(G, p, m, rnd); if (!r.ok) throw Error('treabă ' + JSON.stringify(m) + r.err); did = true; sec += 1.3; break; } } if (!did) { E.timeout(G, rnd); sec += 2.5; } }
      for (const e of G.ev) if (e.s > lastSeq) { lastSeq = e.s; if (e.e === 'turn') turns++; if (e.e === 'play') { plays++; acts[e.act] = (acts[e.act] || 0) + 1; } if (e.e === 'bum') bums++; if (e.e === 'nope') nopes++; if (e.e === 'refuse') refuse++; }
      check(G); handMax = Math.max(handMax, ...Object.values(G.hands).map(h => h.length));
    }
    if (G.winner === start) first++; secs += sec; longest = Math.max(longest, sec);
  }
  rows.push({ jucători: n, ture: (turns / N).toFixed(1), minute: (secs / N / 60).toFixed(1), 'cea mai lungă': (longest / 60).toFixed(1), cărți: (plays / N).toFixed(1), stricate: (bums / N).toFixed(1), 'ba nu': (nopes / N).toFixed(1), refuz: (refuse / N).toFixed(2), 'primul câștigă': (first / N * 100).toFixed(0) + '% din ' + (100 / n).toFixed(0), 'mână max': handMax });
  if (n === 4) console.log(Object.fromEntries(Object.entries(acts).map(([k, v]) => [k, (v / N).toFixed(1)])));
}
console.table(rows);
