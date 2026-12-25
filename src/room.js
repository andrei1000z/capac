/* Masa: cine e aici, cine ține cărțile, ce se întâmplă când cineva pleacă sau pică netul.
   Un singur telefon („gazda”) aplică regulile și trimite tuturor ce au voie să vadă. Dacă dispare, altul preia. */
import * as E from './engine.js';
import * as Bot from './bot.js';
import { channel, rid } from './net.js';

export const LETTERS = 'BCDFGHJKLMNPRSTVXZ'; /* fără vocale, ca să nu iasă vreun cuvânt aiurea */
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => LETTERS[x % LETTERS.length]).join('');
export const BOT_NAMES = ['Tanti Geta', 'Nea Costică', 'Tanti Lenuța', 'Moș Ion', 'Vecina Mimi', 'Nea Vasile', 'Domnul Popa', 'Tanti Coca'];
/* Cât durează pe ecran fiecare întâmplare, ca să nu se calce animațiile una pe alta. */
export const SHOW = { deal: 1500, take: 1050, bum: 1500, lid: 1000, hide: 750, dead: 1700, play: 620, nope: 650, go: 100, stop: 420, quake: 1250, peek: 450, gift: 900, steal: 950, asked: 550, fetch: 800, win: 300, turn: 0, more: 0 };
/* Răbdarea rețelei, în milisecunde. */
export const NET = { tick: 200, beat: 2500, hi: 4000, hiFast: 1500, again: 700, off: 13000, gone: 60000, lost: 8000, rank: 2500, alone: 9000, soon: 3200, late: 26000, nap: 4000, hush: 2600, echo: 6000, shy: 5000 };
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const clean = (s, n = 14) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);

export class Room {
  /* o: { code (sau null pentru singur), me: {id,name,lid}, made, isNew (masă nou-nouță), resume (același tab, după refresh), known (am mai jucat aici), bots, brokers, save(obj), load(), onView(view), onEmo(id,k), onLink(up), onErr(text) } */
  constructor(o) {
    Object.assign(this, o); this.role = null; this.ep = 0; this.v = 0; this.S = null; this.host = null; this.lastHost = Date.now(); this.peers = new Map(); this.sent = 0; this.pending = []; this.acks = {}; this.start0 = Date.now(); this.lastTick = Date.now(); this.closed = false; this.think = {}; this.blob = null; this.view = null;
  }

  async open() {
    this.timer = setInterval(() => this.tick(), NET.tick);
    if (!this.code) { this.become(1, this.fresh()); for (let k = 0; k < (this.bots || 3); k++) this.addBot(); return this; }
    this.ch = await channel(this.code, this.me.id, m => this.recv(m), up => { this.onLink?.(up); if (up) { this.upAt ||= Date.now(); this.hello(); } }, this.brokers);
    if (this.closed) { this.ch.close(); return this; }
    const old = this.load?.(), late = old && Date.now() - old.at > 6 * 36e5; if (this.ch.up) this.upAt ||= Date.now(); if (old?.S?.G?.phase === 'over') old.S.G = null;
    if (this.isNew) this.become(Math.floor(Date.now() / 1000), this.fresh());
    else if (old?.S && !late && (this.resume || old.S.G?.phase === 'play')) { this.ep = old.ep; this.v = old.v; this.become(old.ep, old.S, true); }
    else { /* întâi ascult dacă masa e deja deschisă; dacă nu, o deschid eu, cu scorul de data trecută */ this.role = 'guest'; this.stale = !!late; this.base = old?.S || null; if (old?.blob) { this.blob = old.blob; if (!late) { this.ep = old.ep; this.v = old.v; } } this.hello(); }
    return this;
  }
  fresh() { return { seats: [this.seat(this.me, { made: !!this.made })], G: null, num: 0, score: {} }; }
  seat(m, x = {}) { return { id: m.id, name: clean(m.name) || 'Musafir', lid: (m.lid | 0) % 8, on: true, wins: this.S?.score?.[m.id] || 0, ...x }; }
  close(bye = true) { if (bye && this.ch) this.ch.send({ t: 'bye' }); this.closed = true; clearInterval(this.timer); this.ch?.close(); }
  wake() { this.ch?.wake(); if (this.role === 'guest') this.hello(); }

  /* ---- gazda ---- */
  become(ep, S, quiet) {
    this.role = 'host'; this.host = this.me.id; this.ep = ep; this.S = S; this.clk = null; this.animEnd = Date.now(); this.think = {}; this.lastTick = Date.now(); this.hush = quiet ? Date.now() + NET.hush : 0;
    const mine = S.seats.find(s => s.id === this.me.id); if (mine) { mine.on = true; mine.left = false; } else S.seats.push(this.seat(this.me));
    for (const s of S.seats) if (!s.bot && s.id !== this.me.id && !this.peers.has(s.id)) this.peers.set(s.id, { at: Date.now() });
    if (!quiet) this.commit(); else this.show();
  }
  step(ep) { /* altcineva ține cărțile */ this.role = 'guest'; this.S = null; this.hush = 0; this.ep = ep; this.v = 0; this.acks = {}; this.lastHost = Date.now(); this.pending = []; this.hello(); this.replay(); }
  captain() { const on = this.S.seats.filter(s => !s.bot && s.on && !s.left); return (on.find(s => s.made) || on[0] || this.S.seats[0]).id; }
  /* Singur cu boții nu mă grăbește nimeni, în afară de „Ba nu!” și de borcanul stricat. */
  relaxed(G) { const w = G.wait, me = this.me.id; return !this.ch && !this.code && (!w ? G.turn === me : ['peek', 'pick', 'hide', 'gift'].includes(w.k) && w.who === me); }
  playing() { return this.S.G && this.S.G.phase === 'play'; }

  addBot() {
    const S = this.S; if (S.seats.length >= E.MAX_PLAYERS) return; const name = BOT_NAMES.find(n => !S.seats.some(s => s.name === n)) || 'Bot';
    const lid = [0, 1, 2, 3, 4, 5, 6, 7].find(k => !S.seats.some(s => s.lid === k)) ?? Math.floor(rnd() * 8);
    S.seats.push({ id: 'bot' + rid(5), name, lid, bot: true, on: true, wins: 0 }); this.commit();
  }

  /* O cerere, de la mine sau de la altul. */
  handle(id, m) {
    const S = this.S, cap = this.captain() === id;
    switch (m.a) {
      case 'start': {
        if (!cap || this.playing()) return 'Doar cine a făcut masa poate începe.';
        S.seats = S.seats.filter(s => s.bot || (s.on && !s.left)).slice(0, E.MAX_PLAYERS); if (S.seats.length < 2) { this.commit(); return 'Trebuie măcar doi jucători.'; }
        S.G = E.newGame(S.seats.map(s => s.id), rnd, ++S.num); this.shown = 0; this.commit(); return;
      }
      case 'lobby': if (!cap || this.playing()) return 'Doar cine a făcut masa.'; S.G = null; this.commit(); return;
      case 'bot': if (!cap || this.playing()) return 'Doar cine a făcut masa.'; this.addBot(); return;
      case 'kick': if (!cap || this.playing() || m.id === id) return 'Nu acum.'; { const s = S.seats.find(s => s.id === m.id); if (!s) return; if (!s.bot && s.on) { (S.bye ||= []).push(s.id); this.ch?.send({ t: 'x', to: s.id, err: 'Ai fost scos de la masă.', go: 1 }); } S.seats = S.seats.filter(q => q !== s); this.commit(); return; }
      case 'me': { const s = S.seats.find(s => s.id === id); if (s) { s.name = clean(m.name) || s.name; s.lid = (m.lid | 0) % 8; this.commit(); } return; }
    }
    if (!S.G) return 'Jocul n-a început.';
    const r = E.apply(S.G, id, m, rnd); if (!r.ok) return r.err; this.commit();
  }

  commit() {
    this.v++; const G = this.S.G, now = Date.now();
    if (G) {
      const last = this.shown || 0; let add = 0; for (const e of G.ev) if (e.s > last) add += SHOW[e.e] || 0; this.shown = G.seq;
      this.animEnd = Math.max(now, this.animEnd) + add;
      const c = E.clock(G); if (!this.clk || this.clk.id !== c.id) { const free = this.relaxed(G); this.clk = { id: c.id, ms: free ? 0 : c.ms, end: free ? Infinity : this.animEnd + c.ms }; this.think = {}; }
      if (G.phase === 'over' && G.winner && !G.scored) { G.scored = true; const s = this.S.seats.find(s => s.id === G.winner); if (s) { s.wins++; if (!s.bot) (this.S.score ||= {})[s.id] = s.wins; } }
    } else this.clk = null;
    this.save?.({ id: this.me.id, ep: this.ep, v: this.v, S: this.S, at: now }); this.show(); this.cast();
  }
  pub() {
    const { seats, G } = this.S;
    return { seats: seats.map(({ id, name, lid, bot, on, left, wins }) => ({ id, name, lid, bot: bot || undefined, on: on && !left, wins })), cap: this.captain(), g: G ? E.publicView(G) : null, left: this.clk?.ms ? Math.max(0, this.clk.end - Date.now()) : 0, ms: this.clk?.ms || 0 };
  }
  show() { this.put(this.pub(), this.S.G ? E.privateView(this.S.G, this.me.id) : null); }
  put(pub, prv) { this.view = { ...pub, me: this.me.id, code: this.code, mine: prv, at: Date.now(), v: this.v, ep: this.ep }; this.onView(this.view); }
  async cast() {
    if (!this.ch || this.hush) return; const S = this.S, v = this.v, ep = this.ep, pub = this.pub(), k = this.ch.k, prv = {}, acks = { ...this.acks };
    const jobs = S.seats.filter(s => !s.bot && s.id !== this.me.id).map(async s => { const p = S.G && E.privateView(S.G, s.id); if (p) prv[s.id] = await k.sealFor(s.id, p); });
    const bak = k.sealFor('#', S); await Promise.all(jobs); this.lastCast = Date.now();
    this.ch.send({ t: 's', ep, v, pub, prv, bak: await bak, acks });
  }

  /* ---- ceasul ---- */
  tick() {
    const now = Date.now(), gap = now - this.lastTick; this.lastTick = now; if (this.closed) return;
    if (this.role === 'host') {
      if (gap > NET.nap && this.ch) { /* telefonul a dormit: ascult întâi dacă a preluat altcineva */ this.hush = now + NET.hush; this.ch.wake(); }
      if (this.clk && (gap > NET.tick * 7 || (this.ch && !this.ch.up))) { this.clk.end += gap; this.animEnd += gap; }
      if (this.hush) { if (now < this.hush) return; if (this.ch && !this.ch.up) { this.hush = now + NET.tick * 4; return; } this.hush = 0; this.commit(); this.replay(); }
      if (this.ch && !this.ch.up) return; /* fără net: partida stă pe loc */
      this.hostTick(now);
    } else if (this.role === 'guest') this.guestTick(now);
  }
  hostTick(now) {
    const S = this.S; let dirty = false;
    if (this.ch) {
      for (const s of S.seats) if (!s.bot && s.id !== this.me.id) { const on = now - (this.peers.get(s.id)?.at || 0) < NET.off; if (on !== s.on) { s.on = on; dirty = true; } }
      if (!this.playing()) { const n = S.seats.length; S.seats = S.seats.filter(s => s.bot || s.id === this.me.id || (!s.left && (s.on || now - (this.peers.get(s.id)?.at || 0) < NET.gone))); if (S.seats.length !== n) dirty = true; }
      if (now - (this.lastBeat || 0) > NET.beat) { this.lastBeat = now; this.ch.send({ t: 'b', ep: this.ep, v: this.v }); }
    }
    if (dirty) this.commit();
    const G = S.G; if (!G || G.phase !== 'play' || !this.clk) return;
    if (now >= this.clk.end) { E.timeout(G, rnd, Bot.giftChoice); return this.commit(); }
    if (now < this.animEnd) return;
    const auto = id => { const s = S.seats.find(s => s.id === id); return !s || s.bot || s.left ? 1 : s.on ? 0 : 2; };
    const w = G.wait, who = !w ? [G.turn] : w.k === 'react' ? E.alive(G) : [w.who];
    for (const id of who) {
      const a = auto(id); if (!a) continue; const key = this.clk.id + id;
      if (!(key in this.think)) {
        let m = null, wait;
        if (w && w.k === 'react') { m = a === 1 ? Bot.reaction(G, id, rnd) : null; wait = 500 + rnd() * 1500; }
        else if (w) { m = Bot.chore(G, id, rnd); wait = w.k === 'hide' ? 1100 + rnd() * 1300 : w.k === 'peek' ? 1700 + rnd() * 900 : 700 + rnd() * 900; }
        else { if (this.mem?.id !== id + G.num + '.' + G.out.length || this.mem.turn !== this.turnNo(G)) this.mem = { id: id + G.num + '.' + G.out.length, turn: this.turnNo(G) }; m = Bot.turnMove(G, id, rnd, this.mem); wait = 750 + rnd() * 1000; }
        this.think[key] = { m, at: now + wait + (a === 2 ? NET.shy : 0) };
      }
      const t = this.think[key]; if (t.m && now >= t.at) { const m = t.m; t.m = null; if (E.apply(G, id, m, rnd).ok) return this.commit(); }
    }
  }
  turnNo(G) { for (let k = G.ev.length - 1; k >= 0; k--) if (G.ev[k].e === 'turn' || G.ev[k].e === 'more') return G.ev[k].s; return 0; }

  /* ---- musafirii ---- */
  hello() { if (this.ch && this.role === 'guest') { this.lastHi = Date.now(); this.ch.send({ t: 'hi', name: this.me.name, lid: this.me.lid, made: !!this.made, v: this.view ? this.v : -1, ep: this.ep }); } }
  guestTick(now) {
    const inside = this.view?.seats.some(s => s.id === this.me.id && s.on);
    if (now - (this.lastHi || 0) > (inside ? NET.hi : NET.hiFast)) this.hello();
    for (const p of this.pending) if (now - p.at > NET.again) { if (++p.n > 9) { this.pending = this.pending.filter(q => q !== p); this.onErr?.('Nu ajunge mesajul. Verifică netul.'); break; } p.at = now; this.ch.send({ t: 'm', n: p.id, m: p.m }); }
    /* nu răspunde nimeni: deschid eu masa; dacă o știu de data trecută, nu mai aștept mult */
    if (!this.view && this.ch.up && this.upAt && now - this.ch.echo < NET.echo) {
      const P = [...this.peers].filter(([, p]) => now - p.at < NET.alone), t = now - this.upAt;
      if (!P.length) { if (t > (this.known ? NET.soon : NET.alone)) return this.claim(); }
      /* am intrat deodată și nu ține nimeni masa: o ia cine a făcut-o, altfel cel cu id-ul mai mic */
      else if (t > NET.soon && now - this.lastHost > NET.soon && P.every(([, p]) => !(p.v >= 0))) { const his = P.some(([, p]) => p.made), mine = !!this.made; if ((mine !== his ? mine : P.every(([id]) => this.me.id < id)) || t > NET.soon * 2.4) return this.claim(); }
    }
    /* gazda a dispărut: preia primul din listă care e încă aici */
    const quiet = now - this.lastHost; if (quiet < NET.lost || !this.ch.up || now - this.ch.echo > NET.echo) return;
    const seats = this.view?.seats || [], live = seats.filter(s => !s.bot && s.id !== this.host && (s.id === this.me.id || now - (this.peers.get(s.id)?.at || 0) < NET.alone));
    const rank = live.findIndex(s => s.id === this.me.id);
    if (this.blob ? quiet > NET.lost + NET.rank * Math.max(0, rank) + (rank < 0 ? NET.alone : 0) : quiet > NET.late) this.claim();
  }
  async claim() {
    if (this.busy) return; this.busy = true; let S = null; try { if (this.blob) S = await this.ch.k.openFor('#', this.blob); } catch { }
    this.busy = false; S ||= this.base; if (this.role !== 'guest' || (this.view && Date.now() - this.lastHost < NET.lost * .9)) return;
    /* m-am întors la o masă goală: rămân scorul și boții, restul intră când intră */
    if (S && !this.view && (this.stale || S.G?.phase !== 'play')) { S.G = null; S.seats = S.seats.filter(s => s.id === this.me.id || (s.bot && !this.stale)); this.stale = false; }
    if (S) { const h = S.seats.find(s => s.id === this.host); if (h) { h.on = false; if (this.hostLeft) h.left = true; } } else S = this.fresh();
    this.pending = []; this.shown = S.G ? S.G.seq : 0; this.hostLeft = false; this.become(Math.max(this.ep + 1, Math.floor(Date.now() / 1000)), S);
  }

  async recv(m) {
    const now = Date.now(); if (this.closed) return; const known = this.peers.get(m.f) || {}; if (m.t !== 'bye') this.peers.set(m.f, { ...known, at: now, ...(m.t === 'hi' && { made: !!m.made, v: m.v }) });
    if (m.t === 'e') return this.onEmo?.(m.f, m.k);
    if (m.t === 'x') { if (m.to === this.me.id) m.go ? this.onGone?.(m.err) : this.onErr?.(m.err); return; }
    if (m.t === 'bye' && this.role === 'guest') { if (m.f === this.host) { this.hostLeft = true; this.lastHost = Math.min(this.lastHost, now - NET.lost * .95); } return; }
    if (m.t === 's' || m.t === 'b') {
      if (this.role === 'host') { if (m.ep > this.ep || (m.ep === this.ep && m.f < this.me.id)) this.step(m.ep); else { if (!this.hush) this.cast(); return; } }
      if (m.ep < this.ep) return; if (m.ep > this.ep) this.v = 0; this.ep = m.ep; this.host = m.f; this.lastHost = now; this.hostLeft = false;
      if (m.t === 'b') { if (m.v > this.v) this.hello(); return; }
      if (m.v < this.v || (m.v === this.v && this.view)) return; this.v = m.v; this.blob = m.bak; const ack = m.acks?.[this.me.id] || 0; this.pending = this.pending.filter(p => p.id > ack);
      let prv = null; if (m.prv[this.me.id]) try { prv = await this.ch.k.openFor(this.me.id, m.prv[this.me.id]); } catch { }
      if (this.v !== m.v || this.role !== 'guest') return;
      this.save?.({ id: this.me.id, ep: this.ep, v: this.v, blob: this.blob, at: now }); this.put(m.pub, prv); return;
    }
    if (this.role !== 'host') return;
    const S = this.S, s = S.seats.find(s => s.id === m.f);
    if (m.t === 'hi') {
      if (S.bye?.includes(m.f)) return this.ch.send({ t: 'x', to: m.f, err: 'Ai fost scos de la masă.', go: 1 });
      if (!s) { if (S.seats.length >= E.MAX_PLAYERS) { const b = !this.playing() && S.seats.findIndex(s => s.bot); if (b === false || b < 0) return this.ch.send({ t: 'x', to: m.f, err: 'Masa e plină.' }); S.seats.splice(b, 1); } S.seats.push(this.seat({ id: m.f, name: m.name, lid: this.freeLid(m.lid) }, { made: m.made })); return this.hush || this.commit(); }
      if (!s.on || s.left || (clean(m.name) && s.name !== clean(m.name))) { s.on = true; s.left = false; s.name = clean(m.name) || s.name; return this.hush || this.commit(); }
      if ((m.ep !== this.ep || m.v < this.v) && !this.hush && now - (this.lastCast || 0) > NET.tick) this.cast(); return;
    }
    if (m.t === 'bye' && s) { s.left = true; s.on = false; this.peers.set(m.f, { at: 0 }); if (!this.playing()) S.seats = S.seats.filter(q => q !== s); return this.hush || this.commit(); }
    if (m.t === 'm' && s && !this.hush) {
      if (m.n <= (this.acks[m.f] || 0)) return this.cast(); this.acks[m.f] = m.n; const err = this.handle(m.f, m.m); if (err) { this.ch.send({ t: 'x', to: m.f, err }); this.v++; this.cast(); }
      return;
    }
  }
  freeLid(k) { const used = this.S.seats.map(s => s.lid); return !used.includes(k) ? k : [0, 1, 2, 3, 4, 5, 6, 7].find(q => !used.includes(q)) ?? k; }

  /* ---- ce cheamă interfața ---- */
  act(m) {
    if (this.hush && this.role === 'host') { this.later = m; return; }
    if (this.role === 'host') { const err = this.handle(this.me.id, m); if (err) this.onErr?.(err); return; }
    const id = Math.max(Date.now(), this.sent + 1); this.sent = id; this.pending.push({ id, m, at: Date.now(), n: 0 }); this.ch?.send({ t: 'm', n: id, m });
  }
  /* ce am apăsat cât verificam cine ține masa */
  replay() { const m = this.later; this.later = null; if (m) this.act(m); }
  emo(k) { this.ch?.send({ t: 'e', k }); this.onEmo?.(this.me.id, k); }
}
