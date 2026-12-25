/* Masa de joc: desenează starea, animă ce se întâmplă, ascultă degetul. */
import { Body, Fx, sleep, calm } from './motion.js';
import { colors, lidSvg, icon } from './art.js';
import { NAME, TITLE, WHAT, GIVE, COMBO, COMBO_BTN, TELL, PLAY, EMO, num } from './text.js';
import { VEG, NEEDS, NAMEABLE } from './engine.js';
import { sfx } from './sound.js';

export const h = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };
const clamp = (a, v, b) => Math.max(a, Math.min(b, v)), use = (id, vb = '0 0 120 130', c = '') => `<svg class="${c}" viewBox="${vb}" aria-hidden="true"><use href="#${id}"${id.startsWith('c-') ? ' width="200" height="280"' : ''}/></svg>`;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* „Tanti Geta” → G, „Andrei” → A */
export const initial = n => ([...String(n).replace(/^(Tanti|Nea|Moș|Vecina|Domnul) (?=.)/, '')][0] || '?').toUpperCase();
const ORDER = ['capac', 'banu', 'satul', 'maiia', 'lanterna', 'cutremur', 'ziua', ...VEG];
const rand = (a, b) => a + Math.random() * (b - a);

export function cardEl(t, tag = 'div') { const el = h(`<${tag} class="card"><div class="face"></div><div class="rear">${use('lid-0', '0 0 60 60')}</div></${tag}>`); if (t) face(el, t); return el; }
export function face(el, t) { const f = el.firstChild, [bg, fg] = colors(t); f.style.background = bg; f.style.color = fg; f.innerHTML = use('c-' + t, '0 0 200 280') + `<b>${TITLE[t]}</b>`; el.dataset.t = t; }
const bombEl = () => h(`<div class="big"><div class="wob">${use('b-body')}${use('b-rau', undefined, 'rau')}${use('b-prins', undefined, 'prins')}<svg class="scan" viewBox="-22 -22 44 44"><use href="#b-scan" x="-22" y="-22" width="44" height="44"/></svg></div>${use('b-oala', '0 0 140 86', 'oala')}</div>`);

export class Table {
  constructor(root, o) {
    Object.assign(this, o); this.root = root; this.view = null; this.next = null; this.seq = 0; this.gnum = 0; this.cards = new Map(); this.pile = []; this.sel = null; this.optIdx = 0; this.away = new Set(); this.m = { count: {}, deck: 0, bad: 0, out: [], turn: null, due: 1 };
    root.innerHTML = `<div class="whos"></div><div class="slot"></div><div class="layer"><div class="deck"></div></div><p class="left"></p><div class="knows"></div><div class="stagebox"></div>
      <div class="say"><i class="fuse"></i><p aria-live="polite"></p><div class="btns"></div></div><button class="trage">Trage o carte</button><div class="emos" hidden>${EMO.map(e => `<button>${e}</button>`).join('')}</div><button class="emo" aria-label="Trimite o reacție">${icon('smile')}</button><canvas class="fx"></canvas>`;
    const $ = q => root.querySelector(q); this.$ = $; this.whos = $('.whos'); this.layer = $('.layer'); this.deckEl = $('.deck'); this.box = $('.stagebox'); this.txt = $('.say p'); this.btns = $('.btns'); this.fuseEl = $('.fuse'); this.fx = new Fx($('.fx')); this.trage = $('.trage'); this.trage.onclick = () => this.drawCard();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(root); this.pointer(); root.onscroll = () => { root.scrollTop = root.scrollLeft = 0; };
    $('.emo').onclick = () => { $('.emos').hidden = !$('.emos').hidden; sfx.tap(); }; $('.emos').onclick = e => { if (e.target.tagName !== 'BUTTON') return; $('.emos').hidden = true; if (Date.now() - (this.lastEmo || 0) < 900) return; this.lastEmo = Date.now(); this.emo(e.target.textContent); };
    this.size();
  }
  destroy() { this.dead = true; this.ro.disconnect(); clearInterval(this.nudge); clearTimeout(this.lateT); this.root.innerHTML = ''; }

  /* ---- măsuri ---- */
  size() {
    const W = this.W = this.root.clientWidth, H = this.H = this.root.clientHeight, wide = this.wide = W > 720; if (!W) return;
    this.cw = Math.round(wide ? clamp(80, H * .138, 124) : clamp(70, Math.min(W * .212, H * .115), 104)); const ch = this.ch = this.cw * 1.4;
    this.sayH = wide ? 108 : H < 680 ? 92 : 104; this.selY = H - ch * .55 - (wide ? 16 : 10); this.handY = H - ch * (wide ? .5 : .4); this.infoY = Math.round(this.selY - ch * .55 - 6 - this.sayH);
    const k = this.oppCount || 1, ring = this.ring = !wide && k > 4; this.lidS = wide ? 60 : ring ? 44 : k === 1 ? 60 : k > 3 ? 48 : 52; this.topY = k === 1 || W > 900 ? 12 : 46; this.fw = ring ? 0 : Math.round(this.lidS * (k > 3 && !wide ? .5 : .56)); this.oppH = this.lidS + (ring ? 26 : this.fw * 1.4 * .72 + 8);
    const a = this.topY + this.oppH, b = this.infoY; this.stageH = b - a; this.ss = clamp(.7, (this.stageH - 62) / ch, wide ? 1.4 : Math.min(1.42, (W - (ring ? 196 : 90)) / 2 / this.cw)); this.root.classList.toggle('ring', ring); this.cx = W / 2; this.cy = a + (this.stageH - 40) / 2; this.dx = this.cw * this.ss * .5 + (wide ? 18 : 11); this.midY = a + this.stageH / 2; this.bw = Math.round(clamp(84, this.stageH * .56, 190));
    const st = this.root.style; for (const [n, v] of Object.entries({ cw: this.cw, ls: this.lidS, bw: this.bw, fw: this.fw, info: this.infoY, sayh: this.sayH, stt: a, sth: this.stageH, dkx: this.cx - this.dx, plx: this.cx + this.dx, dkb: this.cy + ch * this.ss / 2, dkt: this.cy - ch * this.ss / 2, dkw: this.cw * this.ss })) st.setProperty('--' + n, v + 'px');
  }
  resize() { if (this.root.clientWidth === this.W && this.root.clientHeight === this.H) return; this.size(); this.fx.size(this.W, this.H); if (!this.view) return; this.seats(); this.layDeck(true); this.layHand(true); this.layPile(true); this.bad?.body.put({ x: this.cx, y: this.midY }); if (this.peeked) this.layPeek(true); if (this.picks) this.layPicks(true); if (this.spread) this.caretTo(this.caret, true); }

  /* ---- starea care vine de la gazdă ---- */
  update(v) { this.next = v; this.run(); }
  async run() {
    if (this.running || this.dead) return; this.running = true;
    while (this.next && this.next !== this.view && !this.dead) {
      const v = this.next, g = v.g, prev = this.view; this.view = v; this.me = v.me;
      if (g.num !== this.gnum) { this.gnum = g.num; this.seq = 0; this.clear(); }
      const ev = g.ev.filter(e => e.s > this.seq), last = g.ev.length ? g.ev[g.ev.length - 1].s : 0, fresh = !this.seq, deal = ev.some(e => e.e === 'deal') && ev.length < 5;
      if (!prev || fresh || prev.seats.length !== v.seats.length) this.seats();
      if ((fresh && !deal) || (ev.length && !fresh && ev[0].s > this.seq + 1) || ev.length > 10 || document.hidden) { this.seq = last; this.sync(true); continue; }
      for (const e of ev) { if (this.dead) return; this.seq = e.s; try { await this.show(e); } catch (x) { console.error(x); } }
      if (!this.dead) this.sync();
    }
    this.running = false; if (!this.dead) this.guide();
  }
  clear() { for (const c of this.cards.values()) c.body.drop(); this.cards.clear(); for (const c of this.pile) c.body.drop(); this.pile = []; this.layPile(); this.top?.body.drop(); this.top = null; this.dropBad(); this.closePeek(); this.closePicks(); this.closeSpread(); this.sel = null; this.draft = null; this.early?.c.body.drop(); this.early = null; this.sent = null; this.away.clear(); this.mode = null; this.box.innerHTML = ''; this.root.querySelector('.final')?.remove(); this.m = { count: {}, deck: 0, bad: 0, out: [], turn: null, due: 1 }; }
  priv(s) { return this.view.mine?.x?.[s]; }
  who(p) { return this.view.seats.find(s => s.id === p) || { id: p, name: '?', lid: 0 }; }
  amIn() { return !!this.view.g.seats.includes(this.me) && !this.m.out.includes(this.me); }

  /* ---- jucătorii: capacul lor și cărțile ținute în evantai ---- */
  seats() {
    const g = this.view.g, all = g.seats, k = all.indexOf(this.me), opp = k < 0 ? [...all] : [...all.slice(k + 1), ...all.slice(0, k)]; this.opp = opp; this.oppCount = opp.length; this.size(); this.fx.size(this.W, this.H);
    const n = opp.length, W = Math.min(this.W, this.wide ? 1000 : 9999), x0 = (this.W - W) / 2; this.spots = {};
    /* mulți pe un telefon: stau în jurul mesei, de la stânga mea, pe sus, până la dreapta mea */
    const sideN = this.ring ? (n > 6 ? 2 : 1) : 0, topN = n - 2 * sideN, stepY = Math.min(78, Math.max(66, (this.stageH - 10) / 2));
    this.whos.innerHTML = ''; this.whos.style.setProperty('--nm', (n === 1 ? 240 : Math.floor(W / topN) - 4) + 'px'); opp.forEach((p, i) => {
      const s = this.who(p), k = i - sideN, up = k < 0 ? -k : k >= topN ? k - topN + 1 : 0, x = up ? (k < 0 ? 39 : this.W - 39) : x0 + W * (k + .5) / topN, y = this.topY + this.lidS / 2 + up * stepY;
      const el = h(`<button class="who" data-p="${p}" style="left:${x}px;top:${y}px"><span class="hold"></span><span class="lid">${lidSvg(s.lid)}<b>${esc(initial(s.name))}</b></span><span class="ct"></span><span class="nm"><span><i>${esc(s.name)}</i><em></em></span></span></button>`);
      el.onclick = () => this.tapWho(p); this.whos.append(el); this.spots[p] = { x, y, el };
    });
    this.spots[this.me] = { x: this.W / 2, y: this.H - 30, el: null }; this.marks();
  }
  marks() {
    const v = this.view, m = this.m; for (const p of this.opp || []) {
      const el = this.spots[p].el, s = this.who(p), out = m.out.includes(p), n = out ? 0 : m.count[p] ?? 0, can = this.mode === 'target' && this.targets().includes(p), now = m.turn === p && !out; el.className = 'who' + (now ? ' now' : '') + (out ? ' out' : '') + (can ? ' can' : '') + (!s.on && !out ? ' off' : '');
      el.querySelector('.ct').textContent = out ? '' : n; el.querySelector('.nm i').textContent = s.name; el.querySelector('.nm em').textContent = now && m.due > 1 ? `, ${m.due} ture` : ''; el.setAttribute('aria-label', `${s.name}, ${s.on || s.bot ? '' : 'fără net, '}${out ? 'a ieșit' : num(n, 'o carte', 'cărți')}`);
      const box = el.firstChild, k = this.fw ? Math.min(n, 14) : 0; while (box.children.length > k) box.lastChild.remove(); while (box.children.length < k) box.append(document.createElement('i')); const T = Math.min(128, 19 * k); [...box.children].forEach((c, i) => c.style.setProperty('--a', (k > 1 ? T / 2 - T * i / (k - 1) : 0).toFixed(1) + 'deg'));
    }
    this.root.classList.toggle('mine', m.turn === this.me && v.g.phase === 'play');
  }
  bump(p) { const el = this.spots[p]?.el; el?.querySelector('.lid').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' }); }
  bubble(p, t, big) { const s = this.spots?.[p]; if (!s) return; const b = h(`<div class="bub ${big ? 'emoji' : ''}">${esc(t)}</div>`); b.style.left = clamp(50, s.x, this.W - 50) + 'px'; b.style.top = (s.el ? s.y + (big ? 4 : this.lidS * .5) : this.infoY + 6) + 'px'; this.root.append(b); setTimeout(() => b.remove(), big ? 1900 : 1600); }

  /* ---- teancul ---- */
  get dk() { const L = this.thick(); return { x: this.cx - this.dx - (L - 1) * .9 * this.ss, y: this.cy - (L - 1) * 1.7 * this.ss, r: 0, s: this.ss, f: 180, o: 1 }; }
  thick() { return clamp(1, Math.ceil(this.m.deck / 3), 10); }
  layDeck(now) {
    const n = this.m.deck, L = n ? this.thick() - 1 : 0, D = this.deckEl; D.style.transform = `translate(${this.cx - this.dx}px,${this.cy}px) scale(${this.ss})`; while (D.children.length > L) D.lastChild.remove(); while (D.children.length < L) D.append(h('<i class="card"><span class="rear"></span></i>')); [...D.children].forEach((c, i) => { c.style.transform = `translate(${-i * .9}px,${-i * 1.7}px)`; });
    if (n && !this.top) { const el = cardEl(); el.classList.add('top'); this.top = { el, body: new Body(el, this.dk) }; this.layer.append(el); } else if (!n && this.top) { this.top.body.drop(); this.top = null; } else if (this.top && this.P?.mode !== 'deck') now ? this.top.body.put(this.dk) : this.top.body.to(this.dk, { k: 300 });
    this.$('.left').textContent = n ? `${num(n, 'O carte', 'cărți')}, ${num(Math.max(1, m1(this)), 'o bombă', 'bombe')}` : '';
  }
  /* ce știu despre următoarele cărți: primele trei, plus bombele ascunse de mine */
  knows() {
    const L = (this.view.mine?.seen || []).filter(([i, t]) => i < 3 || t === 'bum').slice(0, 4), box = this.$('.knows'), key = L.join('|'); if (key === this.kn) return; this.kn = key;
    box.innerHTML = L.map(([i, t]) => `<span class="${t === 'bum' ? 'rau' : ''}"><b>${i + 1}</b><i style="background:${colors(t)[0]}">${use('c-' + t, '22 96 156 156')}</i></span>`).join(''); box.setAttribute('aria-label', L.map(([i, t]) => `a ${i + 1}-a carte: ${NAME[t]}`).join(', '));
  }
  /* Ia cartea de deasupra și o aduce în față, cu spatele la noi. */
  lift() { const c = this.top || { el: cardEl(), body: null }; if (!c.body) { c.body = new Body(c.el, this.dk); this.layer.append(c.el); } this.top = null; c.el.classList.remove('top'); c.el.style.zIndex = 420; this.m.deck = Math.max(0, this.m.deck - 1); this.layDeck(); return c; }
  async front(c, slow) { this.dim(true); sfx.card(); await c.body.to({ x: this.cx, y: this.midY, s: this.fs(), r: 0, f: 180, o: 1 }, { k: slow ? 150 : 190, c: 22 }); c.el.classList.add('hum'); }
  fs() { return clamp(1.1, (this.stageH - 26) / this.ch, this.wide ? 1.7 : 1.85); }
  dim(on) { this.root.classList.toggle('dim', !!on); }
  dropBad() { this.bad?.body.drop(); this.bad = null; }
  bomb(at) { const el = bombEl(), body = new Body(el, at); this.layer.append(el); return { el, body, wob: el.firstElementChild }; }

  /* ---- mâna mea ---- */
  hand() { return [...this.cards.values()].filter(c => !this.away.has(c.i)).sort((a, b) => ORDER.indexOf(a.t) - ORDER.indexOf(b.t) || a.i - b.i); }
  addCard(c, at) { let k = this.cards.get(c.i); if (k) return k; const el = cardEl(c.t), body = new Body(el, at || { x: this.W / 2, y: this.H + this.ch, s: 1 }); this.layer.append(el); k = { ...c, el, body }; this.cards.set(c.i, k); this.focusable(k); return k; }
  /* cartea se poate alege și din tastatură sau cu cititorul de ecran */
  focusable(c) { const e = c.el; e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', `${NAME[c.t].replace(/!?$/, x => x || '.')} ${WHAT[c.t]}`); const f = () => this.cards.has(c.i) && this.select(this.sel === c.i ? null : c.i); e.onclick = ev => { if (ev.detail === 0) f(); }; e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); f(); } }; }
  layHand(now, wait = 0) {
    const L = this.hand(), n = L.length; if (!n) return; const cw = this.cw, ch = this.ch, up = this.awake(), gaps = L.map((c, i) => i && c.t === L[i - 1].t ? .4 : 1), sum = gaps.slice(1).reduce((a, b) => a + b, 0), room = Math.min(this.W - cw - 18, 780), u = sum ? Math.min(cw * .84, room / sum) : 0; let x = this.W / 2 - u * sum / 2;
    const si = L.findIndex(c => c.i === this.sel), grp = new Set(this.group().map(c => c.i));
    L.forEach((c, i) => {
      if (i) x += u * gaps[i]; const q = (x - this.W / 2) / Math.max(1, this.W / 2), sel = i === si, push = si >= 0 && !sel ? Math.sign(i - si) * Math.max(0, cw * .62 - u * .5) * Math.exp(-(Math.abs(i - si) - 1) * .7) : 0;
      let y = this.handY + q * q * ch * (this.wide ? .1 : .15) + (up ? 0 : ch * .13), r = q * (this.wide ? 7 : 12), s = 1; if (sel) { y = this.selY; r *= .15; s = 1.1; } else if (grp.has(c.i) || this.hot?.has(c.t)) y -= ch * .13; else if (this.hov === c.i) y -= ch * .07;
      c.hx = x; c.el.style.zIndex = sel ? 290 : 200 + i; if (this.drag?.ids.has(c.i)) return; const at = { x: clamp(cw * .5 + 2, x + push, this.W - cw * .5 - 2), y, r, s, f: 0, o: 1 }; c.tx = at.x; now ? c.body.put(at) : c.body.to(at, { k: 300, wait: wait * i });
    });
  }
  awake() { const g = this.view.g, w = g.wait; return this.amIn() && g.phase === 'play' && (this.m.turn === this.me || (w && (w.who === this.me || (w.k === 'react' && w.last !== this.me && this.has('banu'))))); }
  has(t) { return this.hand().some(c => c.t === t); }
  /* Ce pot juca pornind de la cartea aleasă. */
  options(c) {
    if (!c) return []; const H = this.hand(), same = H.filter(k => k.t === c.t), can = this.view.g.seats.some(p => p !== this.me && !this.m.out.includes(p) && this.m.count[p]); if (!VEG.includes(c.t)) return NEEDS[c.t] && (c.t !== 'ziua' || can) ? [{ act: c.t, cards: [c] }] : [];
    const o = [], rest = same.filter(k => k !== c); if (rest.length > 1 && can) o.push({ act: 'trei', cards: [c, ...rest.slice(0, 2)] }); if (rest.length && can) o.push({ act: 'doi', cards: [c, rest[0]] });
    if (VEG.every(t => H.some(k => k.t === t)) && this.fetchable().length) o.push({ act: 'patru', cards: VEG.map(t => t === c.t ? c : H.find(k => k.t === t)) }); return o;
  }
  fetchable() { return ORDER.filter(t => t !== 'capac' && this.view.g.pile.includes(t)); }
  group() { const c = this.cards.get(this.sel); if (!c || !this.canAct()) return []; const o = this.options(c); return o[Math.min(this.optIdx, o.length - 1)]?.cards || []; }
  canAct() { const g = this.view?.g; return !!g && this.amIn() && g.phase === 'play' && g.turn === this.me && this.m.turn === this.me && !g.wait && !this.running && !this.draft && !this.early && !this.sent; }
  select(id) { if (this.sel === id) return; this.sel = id; this.optIdx = 0; if (id) sfx.tap(); this.layHand(); this.guide(); }

  /* ---- cărțile jucate ---- */
  layPile(now) { this.root.classList.toggle('liber', !this.pile.length); this.pile.forEach((c, i) => { const top = c.run === this.runNo, at = { x: this.cx + this.dx + c.dx * this.cw * (top ? 1 : .4), y: this.cy + c.dy, r: c.r, s: this.ss * (top && c.many ? .86 : 1), f: 0, o: 1 }; c.el.style.zIndex = 100 + i; now ? c.body.put(at) : c.body.to(at, { k: 260 }); }); while (this.pile.length > 9) this.pile.shift().body.drop(); }
  toPile(cards, same) { if (!same) this.runNo = (this.runNo || 0) + 1; const n = cards.length; cards.forEach((c, i) => { c.el.classList.add('played'); c.el.removeAttribute('tabindex'); c.el.removeAttribute('role'); c.run = this.runNo; c.many = n > 1; c.dx = same ? rand(-.1, .16) : (i - (n - 1) / 2) * (n > 3 ? .3 : .38); c.dy = same ? rand(-8, 8) : Math.abs(i - (n - 1) / 2) * 5; c.r = same ? rand(-14, 14) : (i - (n - 1) / 2) * 7 + rand(-3, 3); this.pile.push(c); }); this.dim(false); this.layPile(); }

  /* ---- ce se întâmplă, pe rând ---- */
  tell(e, map = TELL) { const f = map[map === PLAY ? e.act : e.e]; if (!f) return; const other = e.to ?? e.from, t = f({ e, n: this.who(e.p).name, me: e.p === this.me, t: other ? this.who(other).name : '', to: other === this.me, card: this.priv(e.s) }); if (t) this.speak(t); }
  fromHim(p, t) { const at = this.spots[p] || { x: this.cx, y: 0 }, el = cardEl(t), body = new Body(el, { x: at.x, y: at.y + this.lidS * .4, s: .32, f: 180, r: rand(-20, 20) }); this.layer.append(el); return { t, el, body }; }
  async show(e) {
    const mine = e.p === this.me, at = this.spots[e.p] || { x: this.cx, y: 0 }, m = this.m; if (e.e !== 'turn' && e.e !== 'more' && e.e !== 'go') { this.fuse(0); this.buttons(); }
    switch (e.e) {
      case 'deal': return this.deal();
      case 'turn': case 'more': m.turn = e.p; m.due = e.due; this.marks(); this.sel = this.cards.has(this.sel) ? this.sel : null; this.dim(false); if (mine) sfx.turn(); this.tell(e); this.layHand(); if (!mine && e.due > 1) await sleep(260); return;
      case 'play': {
        this.tell(e, PLAY); let L; if (mine) L = this.takeOut(e.t); else { this.bump(e.p); m.count[e.p] -= e.t.length; this.marks(); L = e.t.map(t => this.fromHim(e.p, t)); }
        sfx.card(); this.toPile(L); if (e.to && this.spots[e.to]?.el) this.point(e.to); await sleep(480); sfx.slap(); return;
      }
      case 'nope': { this.tell(e); let L; if (mine) L = this.takeOut(['banu']); else { this.bump(e.p); m.count[e.p]--; this.marks(); L = [this.fromHim(e.p, 'banu')]; } this.toPile(L, true); await sleep(330); sfx.nope(); L[0].body.push({ s: 3, r: rand(-160, 160) }); this.jolt(5); await sleep(260); return; }
      case 'go': return;
      case 'stop': this.tell(e); for (const c of this.pile) if (c.run === this.runNo && c.t !== 'banu') c.el.classList.add('void'); await sleep(420); return;
      case 'take': return this.take(e, mine, at);
      case 'bum': return this.boomCard(e, mine);
      case 'lid': return this.lidOn(e, mine, at);
      case 'hide': return this.hidden(e, mine);
      case 'dead': return this.explode(e, mine, at);
      case 'quake': return this.quake();
      case 'peek': { this.tell(e); sfx.light(); if (mine) return; const beam = h('<div class="beam"></div>'); this.root.append(beam); setTimeout(() => beam.remove(), 1500); await sleep(420); return; }
      case 'gift': case 'steal': return this.pass(e, e.e === 'gift' ? e.p : e.from, e.e === 'gift' ? e.to : e.p);
      case 'asked': this.tell(e); this.bubble(e.from, e.ok ? 'Poftim…' : 'N-am!'); if (!e.ok) sfx.sad(); await sleep(520); return;
      case 'fetch': {
        this.tell(e); let k = this.pile.map(c => c.t).lastIndexOf(e.t), c = k >= 0 ? this.pile.splice(k, 1)[0] : null; if (!c) { const el = cardEl(e.t); this.layer.append(el); c = { t: e.t, el, body: new Body(el, { x: this.cx + this.dx, y: this.cy, s: .6 }) }; } c.el.style.zIndex = 320; c.el.classList.remove('void', 'played'); await c.body.to({ x: this.cx, y: this.cy - 12, s: this.ss * 1.12, r: 0 }); await sleep(200);
        if (mine) { const id = this.priv(e.s), k = { ...id, el: c.el, body: c.body }; this.cards.set(id.i, k); this.focusable(k); this.layHand(); } else { await c.body.to({ x: at.x, y: at.y, s: .2, f: 180, o: 0 }); c.body.drop(); m.count[e.p]++; this.marks(); this.bump(e.p); } return;
      }
      case 'win': return;
    }
  }
  point(b) { this.spots[b]?.el?.querySelector('.lid').animate([{ boxShadow: '0 0 0 0 var(--rosie)' }, { boxShadow: '0 0 0 7px var(--rosie)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 900, delay: 220 }); }
  jolt(k = 8) { if (calm()) return; const f = []; for (let i = 0; i < 9; i++) f.push({ transform: `translate(${rand(-k, k) * (1 - i / 9)}px,${rand(-k, k) * (1 - i / 9)}px)` }); this.root.animate([...f, { transform: 'none' }], { duration: 380 }); }

  takeOut(types) { /* cărțile mele care pleacă din mână */
    const stay = new Set((this.view.mine?.me || []).map(c => c.i)), L = []; for (const t of types) { const pool = [...this.cards.values()].filter(c => c.t === t && !L.includes(c)), c = pool.find(c => this.away.has(c.i)) || pool.find(c => !stay.has(c.i)); if (c) L.push(c); else { const el = cardEl(t); this.layer.append(el); L.push({ t, i: -1, el, body: new Body(el, { x: this.W / 2, y: this.H + this.ch * .5 }) }); } }
    for (const c of L) { this.cards.delete(c.i); this.away.delete(c.i); if (this.sel === c.i) this.sel = null; } this.sent = null; this.draft = null; this.mode = null; this.box.innerHTML = ''; this.layHand(); return L;
  }
  async deal() {
    const g = this.view.g, me = this.view.mine?.me || []; this.m = { count: Object.fromEntries(g.seats.map(p => [p, 0])), deck: g.deck, bad: g.bad, out: [], turn: null, due: 1 }; this.marks(); this.speak(''); this.layDeck(true); this.knows();
    const d = this.dk; this.deckEl.animate([{ translate: '0 -40px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,1.2,.4,1)' }); this.top?.body.put({ ...d, y: d.y - 40, o: 0 }); this.top?.body.to(d, { k: 260 }); sfx.slap(); await sleep(330);
    const each = 7, gap = 62; me.forEach(c => { const k = this.addCard(c, { ...d, s: this.ss * .9, o: 0 }); k.el.style.zIndex = 210; }); const L = this.hand(); this.layHand(false, gap); L.forEach((c, i) => setTimeout(() => sfx.card(), i * gap));
    this.opp.forEach((p, o) => { for (let k = 0; k < each; k++) setTimeout(() => { if (this.dead) return; const el = cardEl(), body = new Body(el, { ...d, s: this.ss * .8 }); this.layer.append(el); el.style.zIndex = 150; body.to({ x: this.spots[p].x, y: this.spots[p].y + this.lidS * .5, s: .3 }, { k: 210 }).then(() => { body.drop(); this.m.count[p] = Math.min(each, (this.m.count[p] || 0) + 1); this.marks(); }); }, k * gap + o * 24); });
    await sleep(1000); for (const p of this.opp) this.m.count[p] = each; this.marks();
  }
  async take(e, mine, at) {
    const card = this.priv(e.s);
    if (mine && card) {
      const c = this.early ? this.early.c : this.lift(), go = this.early ? this.early.go : this.front(c); this.early = null; await go; await sleep(380); face(c.el, card.t); c.el.classList.remove('hum'); sfx.pop(); await c.body.to({ f: 0, r: rand(-2, 2) }, { k: 170, c: 19 }); this.tell(e); await sleep(500);
      const k = { ...card, el: c.el, body: c.body }; this.cards.set(card.i, k); this.focusable(k); this.dim(false); sfx.card(); this.layHand(); await sleep(150); return;
    }
    this.tell(e); this.bump(e.p); const c = this.lift(); sfx.card(); await c.body.to({ x: (this.cx - this.dx + at.x) / 2, y: (this.cy + at.y) / 2, s: this.ss * .8, r: rand(-12, 12) }, { k: 230 }); await c.body.to({ x: at.x, y: at.y + this.lidS * .5, s: .3 }, { k: 230 }); c.body.drop(); this.m.count[e.p] = (this.m.count[e.p] || 0) + 1; this.marks(); this.bump(e.p); await sleep(120);
  }
  async boomCard(e, mine) {
    const c = mine && this.early ? this.early.c : this.lift(), go = mine && this.early ? this.early.go : this.front(c, true); this.early = null; if (!mine) { this.tell({ ...e, e: 'take' }); this.bump(e.p); } await go; await sleep(mine ? 380 : 240);
    face(c.el, 'bum'); c.el.classList.remove('hum'); sfx.bad(); await c.body.to({ f: 0 }, { k: 200, c: 20 }); this.tell(e); await sleep(260); const b = this.bad = this.bomb({ x: this.cx, y: this.midY, s: .35, r: -20 }); b.wob.classList.add('rau'); b.body.to({ s: 1, r: 0 }, { k: 260, c: 15 }); c.body.to({ s: this.fs() * .5, o: 0 }, { k: 210 }).then(() => c.body.drop()); this.fx.puff(this.cx, this.midY, '#ffe27a', 14); this.jolt(7); await sleep(320);
  }
  async lidOn(e, mine, at) {
    this.tell(e); this.hot = null; if (mine) this.takeGone('capac'); else { this.m.count[e.p]--; this.marks(); this.bump(e.p); } const b = this.bad || (this.bad = this.bomb({ x: this.cx, y: this.midY, s: 1 })), cap = h(`<div class="cover">${use('b-oala', '0 0 140 86')}</div>`), body = new Body(cap, { x: at.x, y: at.y, s: .35, r: -160 }); this.layer.append(cap);
    await body.to({ x: this.cx, y: this.midY - this.bw * .82, s: 1.12, r: -9 }, { k: 180 }); await body.to({ x: this.cx, y: this.midY - this.bw * .2, s: 1, r: 0 }, { k: 900, c: 46 }); body.drop(); b.el.classList.add('acoperit'); b.wob.classList.remove('rau'); b.el.animate([{ scale: '1.14 .82' }, { scale: '.95 1.07' }, { scale: '1 1' }], { duration: 330, easing: 'ease-out' }); sfx.lid(); this.jolt(5); this.fx.puff(this.cx, this.midY, '#fffbef', 12); await sleep(430);
  }
  takeGone(t) { const stay = new Set((this.view.mine?.me || []).map(c => c.i)), pool = [...this.cards.values()].filter(c => c.t === t), c = pool.find(c => this.away.has(c.i)) || pool.find(c => !stay.has(c.i)) || pool[0]; if (!c) return; this.cards.delete(c.i); this.away.delete(c.i); if (this.sel === c.i) this.sel = null; c.el.style.zIndex = 400; c.body.to({ x: this.cx, y: this.midY + 30, s: .3, o: 0, r: 40 }, { k: 200 }).then(() => c.body.drop()); this.layHand(); }
  async hidden(e, mine) {
    this.tell(e); const b = this.bad; this.bad = null;
    if (mine && this.spread) { const S = this.spread; S.slip.body.to({ x: this.gx, y: this.spY, s: this.sps, f: 180 }, { k: 320 }); b?.body.drop(); sfx.card(); await sleep(260); this.closeSpread(); }
    else if (b) { const d = this.dk; b.body.to({ x: d.x, y: d.y, s: .28, o: .2 }, { k: 200 }).then(() => b.body.drop()); await sleep(360); sfx.slap(); }
    this.m.deck++; this.m.bad = Math.max(this.m.bad, 1); this.dim(false); this.layDeck(); this.top?.body.push({ r: rand(-90, 90), y: -120 }); await sleep(280);
  }
  async explode(e, mine, at) {
    this.hot = null; const b = this.bad, X = this.cx, Y = this.midY; this.bad = null; if (b) { b.wob.classList.add('rau'); await b.body.to({ s: 1.3 }, { k: 500, c: 30 }); } sfx.boom(); const bang = h(`<svg class="bang" viewBox="0 0 200 200" style="left:${X}px;top:${Y}px"><use href="#burst" width="200" height="200"/></svg>`); this.root.append(bang); setTimeout(() => bang.remove(), 650); this.fx.boom(X, Y, clamp(.8, this.bw / 105, 1.3)); b?.body.drop(); this.jolt(18); const fl = h('<div class="flash"></div>'); this.root.append(fl); setTimeout(() => fl.remove(), 500);
    this.m.out = [...this.m.out, e.p]; this.m.count[e.p] = 0; this.m.bad = Math.max(0, this.m.bad - 1); this.tell(e); this.marks(); this.layDeck();
    if (mine) { this.sel = null; this.draft = null; for (const c of this.cards.values()) { c.body.to({ x: c.body.x + rand(-160, 160), y: this.H + 200, r: rand(-90, 90), o: 0 }, { k: 60, c: 9, wait: rand(0, 200) }).then(() => c.body.drop()); } this.cards.clear(); this.away.clear(); setTimeout(() => sfx.sad(), 500); } else if (at.el) { const l = at.el.querySelector('.lid').cloneNode(true), box = h('<div class="flying"></div>'); box.append(l); this.layer.append(box); const body = new Body(box, { x: at.x, y: at.y }); body.push({ y: -900, x: rand(-260, 260), r: 900 }); body.to({ y: this.H + 160, o: .9, r: 540 }, { k: 9, c: 1.2 }); setTimeout(() => body.drop(), 1500); }
    await sleep(1250); this.dim(false);
  }
  /* teancul se împrăștie, se învârte și se strânge la loc */
  async quake() {
    sfx.quake(); this.tell({ e: 'quake' }); this.jolt(12); this.$('.knows').innerHTML = ''; this.kn = ''; const d = this.dk, N = Math.min(9, this.m.deck), R = Math.min(this.W * .3, this.stageH * .34), L = []; this.root.classList.add('gol');
    for (let i = 0; i < N; i++) { const el = cardEl(), body = new Body(el, d); el.style.zIndex = 300 + i; this.layer.append(el); L.push({ el, body }); }
    for (let k = 0; k < 3; k++) { L.forEach((c, i) => { const a = (i / N + k * .37) * 6.283; c.el.style.zIndex = 300 + (i * 5 + k * 3) % N; c.body.to({ x: this.cx + Math.cos(a) * R, y: this.midY + Math.sin(a) * R * .55, r: rand(-40, 40), s: this.ss * .8 }, { k: 150, c: 17 }); }); if (k) sfx.card(); await sleep(230); }
    await Promise.all(L.map((c, i) => c.body.to(d, { k: 260, wait: i * 22 }))); this.root.classList.remove('gol'); L.forEach(c => c.body.drop()); sfx.slap(); this.top?.body.push({ s: 1.6 }); await sleep(150);
  }
  /* O carte trece de la unul la altul. */
  async pass(e, from, to) {
    const card = this.priv(e.s), A = this.spots[from], B = this.spots[to]; this.tell(e); let el, body, own = null; sfx.card();
    if (from === this.me && card) { own = this.cards.get(card.i); this.cards.delete(card.i); this.away.delete(card.i); if (this.sel === card.i) this.sel = null; this.layHand(); }
    const pick = this.picks && to === this.me ? this.picks.L[this.picks.at ?? 0] : null;
    if (own) { el = own.el; body = own.body; } else if (pick) { el = pick.el; body = pick.body; this.picks.L.splice(this.picks.L.indexOf(pick), 1); if (card) face(el, card.t); } else { el = cardEl(card?.t); body = new Body(el, { x: A.x, y: A.y + this.lidS * .5, s: .3, f: 180 }); this.layer.append(el); }
    if (from !== this.me) this.m.count[from] = Math.max(0, (this.m.count[from] || 0) - 1); this.closePicks(); el.style.zIndex = 430; this.marks();
    await body.to({ x: this.cx, y: this.midY, s: card ? this.ss * 1.12 : .8, f: card ? 0 : 180, r: rand(-4, 4), o: 1 }, { k: 210 }); await sleep(card ? 480 : 60);
    if (to === this.me && card) { const c = { ...card, el, body }; this.cards.set(card.i, c); this.focusable(c); this.layHand(); sfx.card(); await sleep(120); } else { await body.to({ x: B.x, y: B.y + (B.el ? this.lidS * .5 : 0), s: .3, f: 180, o: .6 }, { k: 210 }); body.drop(); if (to !== this.me) { this.m.count[to] = (this.m.count[to] || 0) + 1; this.marks(); this.bump(to); } }
  }

  /* ---- potrivește ecranul cu starea adevărată ---- */
  sync(now) {
    const v = this.view, g = v.g, mine = v.mine?.me || [], w = g.wait, m = this.m; if (!this.spots) this.seats();
    m.count = { ...g.count }; m.out = [...g.out]; m.turn = g.phase === 'play' ? g.turn : null; m.due = g.due; m.deck = g.deck; m.bad = g.bad;
    if (this.sent && this.sent.k !== this.key()) this.sent = null; if (this.draft && (w || g.turn !== this.me || g.phase !== 'play')) this.back(); if (this.early && (w || g.turn !== this.me)) { this.early.c.body.drop(); this.early = null; }
    const busy = w && (w.k === 'bum' || w.k === 'hide'); if (!busy && this.bad) this.dropBad(); if (busy && !this.bad && !(w.k === 'hide' && w.who === this.me)) { this.bad = this.bomb({ x: this.cx, y: this.midY, s: 1 }); if (w.k === 'bum') this.bad.wob.classList.add('rau'); else this.bad.el.classList.add('acoperit'); }
    if (w?.k !== 'hide' || w.who !== this.me) this.closeSpread(); if (w?.k !== 'peek' || w.who !== this.me) this.closePeek(); if (w?.k !== 'pick' || w.who !== this.me) this.closePicks();
    this.dim(busy || this.early || this.peeked || this.picks || this.mode === 'name'); this.layDeck(now); this.knows();
    const ids = new Set(mine.map(c => c.i)); for (const c of mine) if (!this.cards.has(c.i)) this.addCard(c); for (const c of [...this.cards.values()]) if (!ids.has(c.i)) { this.cards.delete(c.i); this.away.delete(c.i); c.body.to({ y: this.H + this.ch, o: 0 }).then(() => c.body.drop()); }
    if (!this.cards.has(this.sel)) this.sel = null; if (!this.draft && !this.sent && !w) this.away.clear();
    if (now && g.pile.length !== this.pile.length) { for (const c of this.pile) c.body.drop(); this.runNo = 1; this.pile = g.pile.slice(-4).map(t => { const el = cardEl(t); el.classList.add('played'); this.layer.append(el); return { t, el, body: new Body(el, { x: this.cx + this.dx, y: this.cy, s: this.ss }), run: 1, dx: rand(-.05, .05), dy: rand(-4, 4), r: rand(-9, 9) }; }); this.layPile(true); }
    this.marks(); this.layHand(now); this.guide(now);
  }
  key() { const g = this.view.g; return g.wait ? 'w' + g.wait.id : 't' + g.tid; }
  /* Trimite o mișcare o singură dată; dacă nu vine răspuns, pune totul la loc. */
  post(m) { if (this.sent) return false; const s = this.sent = { k: this.key() }; this.act(m); setTimeout(() => { if (this.sent === s && !this.dead) this.back(); }, 6500); return true; }
  back() { this.draft = null; this.sent = null; this.mode = null; this.away.clear(); this.box.innerHTML = ''; if (this.early) { const { c } = this.early; this.early = null; c.el.classList.remove('hum'); this.m.deck++; this.top?.body.drop(); this.top = c; c.el.classList.add('top'); c.el.style.zIndex = ''; } if (!this.bad && !this.picks && !this.peeked && !this.spread) this.dim(false); this.marks(); this.layDeck(); this.layHand(); this.guide(); }
  fail(t) { this.back(); this.speak(t); sfx.tap(); }

  /* ---- vorbele și butoanele ---- */
  speak(t) { if (this.txt.textContent === t) return; this.txt.textContent = t; if (!calm() && t) this.txt.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 190, easing: 'ease-out' }); }
  buttons(list = []) { const key = JSON.stringify(list.map(b => [b.t, b.c])); this.fns = list.map(b => b.f); if (key === this.btnKey) return; this.btnKey = key; this.btns.innerHTML = ''; list.forEach((b, i) => { const el = h(`<button class="btn ${b.c || ''}">${b.t}</button>`); el.onclick = ev => { ev.stopPropagation(); this.fns[i]?.(); }; this.btns.append(el); }); }
  fuse(ms, left = ms) { const f = this.fuseEl; f.getAnimations().forEach(a => a.cancel()); if (!ms || left < 60) { f.style.opacity = 0; return; } f.style.opacity = 1; f.animate([{ transform: `scaleX(${clamp(0, left / ms, 1)})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' }); }
  clock(all = true) { const v = this.view; if (!v.ms) { this.clkOn = false; this.clkKey = ''; return this.fuse(0); } const left = v.left - (Date.now() - v.at), key = this.key(); if (key === this.clkKey && this.clkOn) return; this.clkKey = key; this.clkOn = false; clearTimeout(this.lateT); if (all) { this.clkOn = true; this.fuse(Math.min(v.ms, left), Math.min(v.ms, left)); } else { this.fuse(0); const late = 15000; this.lateT = setTimeout(() => { if (this.dead || this.view.g.wait || this.key() !== key) return; this.fuse(late, Math.min(late, this.view.left - (Date.now() - this.view.at))); if (this.view.g.turn === this.me) sfx.turn(); }, Math.max(0, left - late)); } }

  /* La rândul meu, cartea de deasupra tresare din când în când: pe ea se apasă. */
  hop() { const on = this.canAct(); this.trage.disabled = !on; if (on && !this.sel && !this.P && !calm() && !document.hidden) this.top?.body.push({ y: -260, r: rand(-60, 60) }); }
  guide(now) {
    if (this.running || !this.view || this.dead) return; clearInterval(this.nudge); this.nudge = setInterval(() => this.hop(), 2600); setTimeout(() => { if (!this.dead) this.hop(); }, 350); const v = this.view, g = v.g, w = g.wait, me = this.me, inn = this.amIn(), name = p => this.who(p).name; if (g.phase === 'over') { this.hot = null; this.fuse(0); this.buttons(); return this.finale(); }
    const hot = new Set(), done = () => { const a = [...hot].join(), b = [...(this.hot || [])].join(); this.hot = hot; if (a !== b) this.layHand(now); };
    if (w) {
      this.clock(); const my = w.who === me;
      if (w.k === 'react') { if (inn && w.last !== me && this.has('banu')) { hot.add('banu'); this.buttons([{ t: 'Ba nu!', c: 'red', f: () => this.quick('banu', { a: 'nope' }) }]); } else this.buttons(); return done(); }
      if (w.k === 'bum') { if (my && this.has('capac')) { hot.add('capac'); this.speak('Bomba! Pune capacul!'); this.buttons([{ t: 'Pune capacul', c: 'gold', f: () => { sfx.tap(); if (this.post({ a: 'lid' })) this.buttons(); } }]); } else { if (my) this.speak('Bomba! Și n-ai capac…'); this.buttons(); } return done(); }
      if (w.k === 'hide') { if (my) this.startHide(); else { this.speak(`${name(w.who)} pune bomba la loc în teanc.`); this.buttons(); } return done(); }
      if (w.k === 'gift') { if (my) { const c = this.cards.get(this.sel); this.mode = 'gift'; this.speak(c ? GIVE(c.t) : `${name(w.to)} își face ziua. Alege o carte din mână pentru cadou.`); this.buttons(c ? [{ t: 'Dă cartea', c: 'main', f: () => this.give(c) }] : []); } else { this.speak(w.to === me ? `${name(w.who)} îți alege un cadou.` : `${name(w.who)} alege un cadou.`); this.buttons(); } return done(); }
      if (w.k === 'pick') { if (my) this.startPick(); this.speak(my ? `Alege o carte de la ${name(w.target)}.` : w.target === me ? `${name(w.who)} alege o carte din mâna ta.` : `${name(w.who)} alege o carte de la ${name(w.target)}.`); this.buttons(); return done(); }
      if (w.k === 'peek') { if (my) this.startPeek(); else { this.speak(`${name(w.who)} se uită în teanc.`); this.buttons(); } return done(); }
    }
    if (this.mode === 'gift') this.mode = null; if (!this.draft) this.clock(false); const c = this.cards.get(this.sel);
    if (!inn) { this.buttons(this.solo && g.out.includes(me) ? [{ t: 'Joacă din nou', c: 'main', f: () => this.again() }] : []); this.speak(g.out.includes(me) ? `Ai ieșit. ${name(g.turn)} e la rând.` : 'Te uiți la partida asta. Intri la următoarea.'); return done(); }
    if (this.draft) { this.ask(); return done(); } if (this.early || this.sent) { this.buttons(); return done(); }
    if (c) {
      const o = this.canAct() ? this.options(c) : [], k = Math.min(this.optIdx, o.length - 1); this.speak(o.length && VEG.includes(c.t) ? COMBO[o[k].act] : WHAT[c.t]);
      if (o.length > 1) this.buttons([...o.map((q, i) => ({ t: COMBO_BTN[q.act], c: i === k ? 'pick on' : 'pick', f: () => { this.optIdx = i; sfx.tap(); this.layHand(); this.guide(); } })), { t: 'Joacă', c: 'main', f: () => this.begin(o[k]) }]); else this.buttons(o.length ? [{ t: 'Joacă', c: 'main', f: () => this.begin(o[0]) }] : []); return done();
    }
    this.speak(g.turn === me ? `${g.due > 1 ? `Ai ${g.due} ture la rând.` : 'E rândul tău.'} Joacă o carte sau trage una din teanc.` : `${name(g.turn)} e la rând.`); this.buttons(); done();
  }

  /* ---- joc o carte: aleg ținta sau numele, dacă trebuie ---- */
  begin(o, pre = {}) { if (!this.canAct()) return; sfx.card(); this.draft = { act: o.act, ids: o.cards.map(c => c.i), ...pre }; o.cards.forEach((c, i) => { this.away.add(c.i); c.el.style.zIndex = 330 + i; c.body.to({ x: this.cx + this.dx + (i - (o.cards.length - 1) / 2) * this.cw * .38, y: this.cy, r: (i - (o.cards.length - 1) / 2) * 6, s: this.ss, f: 0 }, { k: 240 }); }); this.sel = null; this.layHand(); this.ask(); }
  targets() { return this.opp.filter(p => !this.m.out.includes(p) && this.m.count[p] > 0); }
  ask() {
    const d = this.draft; if (!d) return; const need = NEEDS[d.act].find(k => k === 'name' || k === 'fetch' ? !d.name : !d[k]), quit = { t: 'Renunță', c: 'soft', f: () => this.back() };
    if (need === 'target') { const T = this.targets(); if (!T.length) return this.fail('N-ai de la cine.'); if (T.length === 1) { d.target = T[0]; return this.ask(); } this.mode = 'target'; this.marks(); this.speak('De la cine?'); return this.buttons([quit]); }
    if (need) { this.mode = 'name'; this.marks(); this.dim(true); const T = need === 'fetch' ? this.fetchable() : NAMEABLE; this.speak(need === 'fetch' ? 'Ce carte iei înapoi?' : `Ce carte ceri de la ${this.who(d.target).name}?`); for (const id of d.ids) this.cards.get(id)?.body.to({ x: this.cx, o: 0, s: .5 }); if (!this.box.firstChild) { const g = h('<div class="picker"></div>'); for (const t of T) { const b = cardEl(t, 'button'); b.setAttribute('aria-label', NAME[t]); b.onclick = () => { d.name = t; sfx.tap(); this.box.innerHTML = ''; this.dim(false); for (const id of d.ids) this.cards.get(id)?.body.to({ x: this.cx + this.dx, o: 1, s: this.ss }); this.ask(); }; g.append(b); } this.box.append(g); } return this.buttons([quit]); }
    this.mode = null; this.draft = null; this.marks(); this.buttons(); this.post({ a: 'play', ids: d.ids, target: d.target, name: d.name });
  }
  tapWho(p) { if (this.mode === 'target' && this.targets().includes(p)) { this.draft.target = p; sfx.tap(); return this.ask(); } const c = this.cards.get(this.sel), o = c && this.canAct() ? this.options(c) : [], k = o[Math.min(this.optIdx, o.length - 1)]; if (k && NEEDS[k.act].includes('target') && this.targets().includes(p)) return this.begin(k, { target: p }); const s = this.who(p); if (!this.view.g.wait && !this.draft) this.speak(this.m.out.includes(p) ? `${s.name} a ieșit.` : `${s.name} are ${num(this.m.count[p], 'o carte', 'cărți')}.`); }
  drawCard() { if (!this.canAct()) return; this.sel = null; const c = this.lift(); this.early = { c }; this.early.go = this.front(c); this.layHand(); this.buttons(); this.speak(''); this.fuse(0); this.post({ a: 'take' }); }
  quick(t, m) { const c = this.hand().find(c => c.t === t); if (!c || !this.post(m)) return; this.away.add(c.i); c.el.style.zIndex = 330; c.body.to({ x: this.cx + this.dx + 8, y: this.cy + 6, s: this.ss, r: 9 }, { k: 300 }); sfx.card(); this.buttons(); this.layHand(); }
  give(c) { if (!this.post({ a: 'gift', id: c.i })) return; this.sel = null; this.away.add(c.i); c.el.style.zIndex = 330; c.body.to({ x: this.cx, y: this.midY, s: this.ss, r: 0 }, { k: 220 }); this.buttons(); this.layHand(); }

  /* aleg o carte din mâna altuia */
  startPick() { if (this.picks) return; const w = this.view.g.wait, n = this.view.g.count[w.target], A = this.spots[w.target], L = []; for (let i = 0; i < n; i++) { const el = cardEl(), body = new Body(el, { x: A.x, y: A.y + this.lidS * .5, s: .3, f: 180 }); el.style.zIndex = 340 + i; this.layer.append(el); L.push({ el, body }); } this.picks = { L }; this.dim(true); this.layPicks(); sfx.card(); }
  layPicks(now) { const L = this.picks.L, n = L.length, S = Math.min(1.15, this.ss), u = Math.min(this.cw * S * .8, (Math.min(this.W, 760) - this.cw * S - 20) / Math.max(1, n - 1)); L.forEach((c, i) => { const q = i - (n - 1) / 2, at = { x: this.cx + q * u, y: this.midY + Math.abs(q) * 2.5 - (this.picks.at === i ? 22 : 0), r: q * Math.min(3, 26 / n), s: S, f: 180, o: 1 }; c.px = at.x; now ? c.body.put(at) : c.body.to(at, { k: 230, wait: this.picks.shown ? 0 : i * 28 }); }); this.picks.shown = true; }
  closePicks() { if (!this.picks) return; for (const c of this.picks.L) c.body.to({ y: this.midY - 60, o: 0, s: .5 }, { k: 260 }).then(() => c.body.drop()); this.picks = null; this.dim(false); }

  /* mă uit la următoarele trei cărți */
  startPeek() { if (this.peeked) return; const T = this.view.mine?.peek; if (!T) return; const d = this.dk, L = T.map((t, k) => { const el = cardEl(t), body = new Body(el, d); el.append(h(`<b class="nr">${k + 1}</b>`)); el.style.zIndex = 344 - k; this.layer.append(el); return { t, k, el, body }; }); this.peeked = { L }; this.dim(true); this.layPeek(); sfx.light(); this.speak(T.length > 1 ? 'Astea urmează, în ordinea asta.' : 'Asta e ultima carte.'); this.buttons([{ t: 'Gata', c: 'main', f: () => { if (this.post({ a: 'seen' })) sfx.tap(); } }]); }
  layPeek(now) { const { L } = this.peeked, n = L.length, S = Math.min(this.ss * 1.05, (this.W - 28) / n / this.cw * .95), u = this.cw * S * 1.06; L.forEach(c => { const p = { x: this.cx + (c.k - (n - 1) / 2) * u, y: this.midY, s: S, f: 0, o: 1, r: 0 }; now ? c.body.put(p) : c.body.to(p, { k: 190, wait: c.k * 130 }); }); }
  closePeek() { if (!this.peeked) return; const d = this.dk; for (const c of this.peeked.L) c.body.to({ ...d, f: 180 }, { k: 260 }).then(() => c.body.drop()); this.peeked = null; if (!this.bad) this.dim(false); }

  /* pun bomba la loc: teancul se întinde pe masă și o bag unde vreau */
  startHide() {
    if (!this.spread) { const n = this.m.deck, d = this.dk, C = []; for (let i = 0; i < n; i++) { const el = cardEl(), body = new Body(el, d); el.classList.add('plat'); this.layer.append(el); C.push({ el, body }); } const el = cardEl('bum'), slip = { el, body: new Body(el, { x: this.cx, y: this.midY, s: .5 }) }; el.style.zIndex = 420; this.layer.append(el); this.bad?.body.to({ s: .4, o: 0 }, { k: 240 }); this.spread = { C, slip }; this.mode = 'hide'; this.dim(true); this.root.classList.add('gol', 'intins'); this.caret = Math.floor(rand(0, n + .99)); sfx.card(); }
    this.caretTo(this.caret); this.buttons([{ t: 'Pune-o aici', c: 'main', f: () => { if (this.post({ a: 'hide', at: this.caret })) this.buttons(); } }, { t: 'La întâmplare', c: 'soft', f: () => { if (this.sent) return; this.caretTo(Math.floor(rand(0, this.spread.C.length + .99))); this.post({ a: 'hide', at: this.caret }); this.buttons(); this.speak('Ai pus-o la întâmplare.'); } }]);
  }
  caretTo(c, now) {
    const { C, slip } = this.spread, n = C.length; c = clamp(0, c, n); if (c !== this.caret) sfx.tick(c % 5); this.caret = c; const s = this.sps = Math.min(this.ss * .8, 1.05), cw = this.cw * s, room = Math.min(this.W - 20, 900) - cw, hole = cw * .8, M = cw * .55, ds = []; this.spY = this.midY + this.ch * s * .34; for (let i = 0; i < n - 1; i++) ds.push(Math.min(i + .5, n - 1.5 - i, Math.abs(i + 1 - c)));
    let gaps = ds.map(() => M); if (M * (n - 1) > room - hole) { let a = .05, b = 60; const f = e => ds.map(d => Math.max(1.2, M * Math.exp(-d / e))); for (let q = 0; q < 26; q++) { const e = (a + b) / 2; f(e).reduce((x, y) => x + y, 0) > room - hole ? b = e : a = e; } gaps = f(a); }
    let x = this.cx - (gaps.reduce((a, b) => a + b, 0) + hole) / 2 + (c === 0 ? hole : 0); this.sa = this.cx - room / 2; this.sb = this.cx + room / 2; C.forEach((k, i) => { if (i) x += gaps[i - 1] + (c === i ? hole : 0); k.x = x; k.el.style.zIndex = 300 + i; const at = { x, y: this.spY, s, r: 0, f: 180, o: 1 }; now ? k.body.put(at) : k.body.to(at, { k: 380 }); });
    this.gx = !n ? this.cx : c === 0 ? C[0].x - hole * .5 - M * .5 : c === n ? C[n - 1].x + hole * .5 + M * .5 : (C[c - 1].x + C[c].x) / 2; this.gx = clamp(cw / 2 + 4, this.gx, this.W - cw / 2 - 4); slip.body.to({ x: this.gx, y: this.spY - this.ch * s * .92, s: s * .98, f: 0, r: 0, o: 1 }, { k: 420 });
    this.speak(c === 0 ? 'Mută bomba unde vrei. Acum e chiar prima carte.' : c === n ? 'Mută bomba unde vrei. Acum e ultima din teanc.' : `Mută bomba unde vrei. Acum iese după ${num(c, 'o carte', 'cărți')}.`);
  }
  closeSpread() { if (!this.spread) return; const { C, slip } = this.spread, d = this.dk; this.spread = null; if (this.mode === 'hide') this.mode = null; slip.body.to({ ...d }, { k: 260 }).then(() => slip.body.drop()); C.forEach(k => k.body.to(d, { k: 260 }).then(() => k.body.drop())); setTimeout(() => this.root.classList.remove('gol', 'intins'), 200); }

  /* ---- degetul ---- */
  pointer() {
    const R = this.root, pos = e => { const b = R.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const cardAt = (x, y) => { const L = this.hand(); if (!L.length) return null; if (y < this.handY - this.ch * .62 && !(this.sel && Math.abs(x - (this.cards.get(this.sel)?.body.x ?? -999)) < this.cw * .6 && y > this.selY - this.ch * .6)) return null; const s = this.cards.get(this.sel); if (s && !this.away.has(s.i) && Math.abs(x - s.body.x) < this.cw * .5 && this.P?.mode !== 'scrub') return s; let best = null; for (const c of L) if (Math.abs(x - (this.P?.mode === 'scrub' ? c.hx : c.tx ?? c.hx)) <= this.cw * .5) best = c; return best; };
    const onDeck = (x, y) => this.m.deck && Math.abs(x - (this.cx - this.dx)) < this.cw * this.ss * .5 + 16 && Math.abs(y - this.cy) < this.ch * this.ss * .5 + 20;
    R.addEventListener('pointerdown', e => {
      if (e.button > 0 || e.target.closest('button,.final,.picker') || !this.view) return; const [x, y] = pos(e); if (!this.$('.emos').hidden) this.$('.emos').hidden = true;
      if (this.spread && y < this.infoY && y > this.topY) { this.P = { mode: 'hide' }; R.setPointerCapture(e.pointerId); return this.drift(x); }
      if (this.picks && !this.sent && Math.abs(y - this.midY) < this.ch * .8) { this.P = { mode: 'pick' }; R.setPointerCapture(e.pointerId); return this.overPick(x); }
      if (!this.root.classList.contains('dim') && onDeck(x, y)) { if (this.canAct()) { this.P = { mode: 'deck', x, y, d: 0 }; R.setPointerCapture(e.pointerId); const d = this.dk; if (this.top) { this.top.el.style.zIndex = 420; this.top.body.to({ y: d.y - 8, s: this.ss * 1.05 }, { k: 500 }); } } else if (this.view.g.phase === 'play' && this.amIn()) this.top?.body.push({ r: rand(-120, 120) }); return; }
      const c = cardAt(x, y); if (c) { this.P = { mode: 'tap', c, x, y, was: this.sel === c.i }; R.setPointerCapture(e.pointerId); if (this.sel !== c.i) this.select(c.i); } else if (this.sel && !this.draft) this.select(null);
    });
    R.addEventListener('pointermove', e => {
      const P = this.P, [x, y] = pos(e); if (!P) { if (e.pointerType !== 'mouse' || !this.view) return; const c = e.target.closest('button,.final') ? null : cardAt(x, y), k = c?.i ?? null; if (k !== (this.hov ?? null)) { this.hov = k; this.layHand(); } R.style.cursor = c || (this.canAct() && onDeck(x, y)) ? 'pointer' : ''; return; }
      if (P.mode === 'hide') return this.drift(x); if (P.mode === 'pick') return this.overPick(x);
      if (P.mode === 'deck') { const dx = x - P.x, dy = y - P.y, d = this.dk; P.d = Math.hypot(dx, dy); this.top?.body.put({ x: d.x + dx, y: d.y - 8 + dy, s: this.ss * 1.05, r: clamp(-16, dx * .07, 16), f: 180 }); return; }
      const dx = x - P.x, dy = y - P.y; if (P.mode === 'tap' && Math.hypot(dx, dy) > 9) P.mode = -dy > Math.abs(dx) * .7 ? 'drag' : 'scrub';
      if (P.mode === 'scrub') { const c = cardAt(x, Math.max(y, this.handY)); if (c && c.i !== this.sel) { P.c = c; this.select(c.i); } if (y < this.handY - this.ch * .72) P.mode = 'drag'; }
      if (P.mode === 'drag') { const o = this.canAct() ? this.options(this.cards.get(this.sel)) : [], k = o[Math.min(this.optIdx, o.length - 1)], L = k ? k.cards : [this.cards.get(this.sel)]; if (!L[0]) return; if (!this.drag) { this.drag = { ids: new Set(L.map(c => c.i)), L, o: k }; L.forEach((c, i) => { c.el.style.zIndex = 420 - i; }); } this.drag.L.forEach((c, i) => c.body.to({ x: x + i * 16, y: y - this.ch * .28 + i * 5, r: clamp(-14, (x - (P.lx ?? x)) * 1.2, 14) + i * 5, s: 1.08 }, { k: 900 - i * 220 })); P.lx = x; this.hint(x, y); }
    });
    const up = e => {
      const P = this.P; this.P = null; if (!P) return; const [x, y] = pos(e), gone = e.type === 'pointercancel';
      if (P.mode === 'pick') { if (this.picks?.at != null && !gone) { this.post({ a: 'pick', at: this.picks.at }); sfx.tap(); } return; }
      if (P.mode === 'deck') { if (!gone && this.canAct() && (P.d < 12 || P.d > 34)) return this.drawCard(); if (this.top) this.top.el.style.zIndex = ''; this.layDeck(); return; }
      if (P.mode === 'tap') { if (P.was) this.select(null); return; }
      if (P.mode === 'drag') { const D = this.drag; this.drag = null; this.hint(); if (!D) return; const high = !gone && y < this.handY - this.ch * .55; if (high && D.o) { const p = this.whoAt(x, y), pre = {}; if (p && NEEDS[D.o.act].includes('target') && this.targets().includes(p)) pre.target = p; return this.begin(D.o, pre); } if (high && this.mode === 'gift') return this.give(D.L[0]); const w = this.view.g.wait, t = D.L[0].t; if (high && w) { if (w.k === 'react' && t === 'banu' && w.last !== this.me && this.amIn()) return this.quick('banu', { a: 'nope' }); if (w.k === 'bum' && w.who === this.me && t === 'capac') this.post({ a: 'lid' }); } this.layHand(); }
    };
    R.addEventListener('pointerup', up); R.addEventListener('pointercancel', up);
  }
  whoAt(x, y) { let b = null, d = 74; for (const p of this.opp) { if (this.m.out.includes(p)) continue; const s = this.spots[p], q = Math.hypot(s.x - x, s.y - y); if (q < d) { d = q; b = p; } } return b; }
  hint(x, y) { for (const p of this.opp) this.spots[p].el.classList.remove('over'); if (x === undefined || !this.drag?.o || !NEEDS[this.drag.o.act].includes('target')) return; const p = this.whoAt(x, y); if (p) this.spots[p].el.classList.add('over'); }
  drift(x) { const n = this.spread.C.length; this.caretTo(Math.round(clamp(0, (x - this.sa) / (this.sb - this.sa), 1) * n)); }
  overPick(x) { let k = 0, d = 1e9; this.picks.L.forEach((c, i) => { const q = Math.abs(c.px - x); if (q < d) { d = q; k = i; } }); if (this.picks.at !== k) { this.picks.at = k; sfx.tick(k % 6); this.layPicks(); } }

  /* ---- final ---- */
  finale() {
    if (this.root.querySelector('.final')) return this.finalBtns(); const v = this.view, g = v.g, s = this.who(g.winner), me = g.winner === this.me; this.speak('');
    /* scorul dintre noi, dacă am jucat mai multe */
    const S = v.seats.filter(q => g.seats.includes(q.id)), tot = S.reduce((n, q) => n + (q.wins || 0), 0), score = tot > 1 ? [...S].sort((a, b) => b.wins - a.wins).slice(0, 4).map(q => `${esc(q.id === this.me ? 'Tu' : q.name)} ${q.wins || 0}`).join(', ') : '';
    const f = h(`<div class="final"><div class="crown">${icon('crown')}</div><div class="lid">${lidSvg(s.lid)}<b>${esc(initial(s.name))}</b></div><h2>${me ? 'Ai câștigat!' : esc(s.name) + ' a câștigat!'}</h2><p>${score ? 'Scorul: ' + score : g.seats.length === 2 ? (me || !g.seats.includes(this.me) ? esc(this.who(g.out[0]).name) + ' a sărit în aer.' : 'Tu ai sărit în aer.') : me ? 'Ceilalți au sărit în aer.' : 'Restul ați sărit în aer.'}</p><div class="btns"></div></div>`); this.root.append(f); this.finalBtns(); if (me) { sfx.win(); this.fx.confetti(); } else if (g.seats.includes(this.me)) sfx.gift();
  }
  finalBtns() { const box = this.root.querySelector('.final .btns'), v = this.view, cap = v.cap === this.me, key = cap + v.cap; if (box.dataset.k === key) return; box.dataset.k = key; box.innerHTML = ''; const add = (t, c, f) => { const b = h(`<button class="btn ${c}">${t}</button>`); b.onclick = f; box.append(b); }; if (cap) { add('Încă o partidă', 'main', () => { sfx.tap(); this.act({ a: 'start' }); }); add(this.solo ? 'Acasă' : 'Înapoi la masă', 'soft', () => this.solo ? this.leave() : this.act({ a: 'lobby' })); } else box.append(h(`<span class="wait">${esc(this.who(v.cap).name)} poate porni încă o partidă.</span>`)); }
}
/* câte bombe mai sunt în teanc, fără cea scoasă acum pe masă */
const m1 = T => T.bad && !T.spread ? T.m.bad - 1 : T.m.bad;
