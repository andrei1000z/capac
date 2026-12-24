/* Masa de joc: desenează starea, animă ce se întâmplă, ascultă degetul. */
import { Body, Fx, sleep, calm } from './motion.js';
import { colors, lidSvg, icon } from './art.js';
import { NAME, TITLE, WHAT, GIVE, COMBO, COMBO_BTN, TELL, PLAY, EMO, num, side as sideName, shelfText } from './text.js';
import { VEG, NEEDS, NAMEABLE } from './engine.js';
import { sfx } from './sound.js';

export const h = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };
const clamp = (a, v, b) => Math.max(a, Math.min(b, v)), use = (id, vb = '0 0 60 84', c = '') => `<svg class="${c}" viewBox="${vb}" aria-hidden="true"><use href="#${id}"${id.startsWith('c-') ? ' width="200" height="280"' : ''}/></svg>`;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* „Tanti Geta” → G, „Andrei” → A */
export const initial = n => ([...String(n).replace(/^(Tanti|Nea|Moș|Vecina|Domnul) (?=.)/, '')][0] || '?').toUpperCase();
const ORDER = ['capac', 'banu', 'satul', 'maiia', 'lanterna', 'cutremur', 'ziua', ...VEG];
const rand = (a, b) => a + Math.random() * (b - a);

export function cardEl(t, tag = 'div') { const el = h(`<${tag} class="card"><div class="face"></div><div class="rear">${use('lid-0', '0 0 60 60')}</div></${tag}>`); if (t) face(el, t); return el; }
function face(el, t) { const f = el.firstChild, [bg, fg] = colors(t); f.style.background = bg; f.style.color = fg; f.innerHTML = use('c-' + t, '0 0 200 280') + `<b>${TITLE[t]}</b>`; el.dataset.t = t; }
const jarEl = () => h(`<div class="jar">${use('j-body')}${use('j-lid', '0 0 60 84', 'cap')}</div>`);
const bigEl = () => h(`<div class="big"><div class="wob">${use('j-body')}${use('j-face', '0 0 60 84', 'mad')}${use('j-lid', '0 0 60 84', 'cap')}</div></div>`);

export class Table {
  constructor(root, o) {
    Object.assign(this, o); this.root = root; this.view = null; this.next = null; this.seq = 0; this.gnum = 0; this.cards = new Map(); this.jars = []; this.pile = []; this.sel = null; this.optIdx = 0; this.away = new Set(); this.m = { count: {}, shelf: 0, out: [], turn: null };
    root.innerHTML = `<div class="whos"></div><div class="plank"></div><p class="left"></p><div class="layer"></div><div class="stagebox"></div>
      <div class="say"><i class="fuse"></i><p aria-live="polite"></p><div class="btns"></div></div><div class="keys"><button data-s="L">Ia un borcan din stânga</button><button data-s="R">Ia un borcan din dreapta</button></div><div class="emos" hidden>${EMO.map(e => `<button>${e}</button>`).join('')}</div><button class="emo" aria-label="Trimite o reacție">${icon('smile')}</button><canvas class="fx"></canvas>`;
    const $ = q => root.querySelector(q); this.$ = $; this.whos = $('.whos'); this.layer = $('.layer'); this.box = $('.stagebox'); this.txt = $('.say p'); this.btns = $('.btns'); this.fuseEl = $('.fuse'); this.fx = new Fx($('.fx'));
    this.keys = [...root.querySelectorAll('.keys button')]; for (const b of this.keys) b.onclick = () => this.onSide(b.dataset.s);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(root); this.pointer();
    $('.emo').onclick = () => { $('.emos').hidden = !$('.emos').hidden; sfx.tap(); }; $('.emos').onclick = e => { if (e.target.tagName !== 'BUTTON') return; $('.emos').hidden = true; if (Date.now() - (this.lastEmo || 0) < 900) return; this.lastEmo = Date.now(); this.emo(e.target.textContent); };
    this.size();
  }
  destroy() { this.dead = true; this.ro.disconnect(); clearInterval(this.tk); clearInterval(this.nudge); clearTimeout(this.lateT); this.root.innerHTML = ''; }

  /* ---- măsuri ---- */
  size() {
    const W = this.W = this.root.clientWidth, H = this.H = this.root.clientHeight, wide = this.wide = W > 720; if (!W) return;
    this.cw = Math.round(wide ? clamp(80, H * .138, 124) : clamp(70, Math.min(W * .212, H * .115), 104)); this.ch = this.cw * 1.4; this.jw = Math.round(wide ? clamp(48, H * .078, 64) : clamp(42, Math.min(W * .125, H * .068), 58)); this.jh = this.jw * 1.4;
    this.sayH = wide ? 112 : H < 680 ? 92 : 104; this.selY = H - this.ch * .55 - (wide ? 16 : 10); this.handY = H - this.ch * (wide ? .5 : .4); this.shelfY = Math.round(this.selY - this.ch * .55 - 6 - this.sayH - 32);
    const k = this.oppCount || 1, ring = !wide && k > 4; this.lidS = wide ? 60 : ring ? 44 : 52; this.topY = 48; this.oppH = this.lidS + 26; this.ring = ring;
    const a = this.topY + this.oppH, b = this.shelfY - this.jh - 6; this.cx = W / 2; this.cy = (a + b) / 2 + 2; this.stageH = b - a; this.ss = clamp(.72, (this.stageH - 18) / this.ch, 1.22); this.bw = Math.round(clamp(70, this.stageH * .5, 150));
    const st = this.root.style; st.setProperty('--cw', this.cw + 'px'); st.setProperty('--jw', this.jw + 'px'); st.setProperty('--ls', this.lidS + 'px'); st.setProperty('--bw', this.bw + 'px'); st.setProperty('--shelf', this.shelfY + 'px'); st.setProperty('--sayh', this.sayH + 'px'); st.setProperty('--stt', a + 'px'); st.setProperty('--sth', this.stageH + 'px');
  }
  resize() { if (this.root.clientWidth === this.W && this.root.clientHeight === this.H) return; this.size(); this.fx.size(this.W, this.H); if (!this.view) return; this.seats(); this.layShelf(true); this.layHand(true); this.layPile(true); if (this.bad) this.bad.body.put({ x: this.cx, y: this.cy }); if (this.peeked) this.layPeek(true); if (this.picks) this.layPicks(true); if (this.mode === 'hide') this.caretTo(this.caret); }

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
  clear() { for (const c of this.cards.values()) c.body.drop(); this.cards.clear(); for (const j of this.jars) j.body.drop(); this.jars = []; for (const c of this.pile) c.body.drop(); this.pile = []; this.dropBad(); this.closePeek(); this.closePicks(); this.sel = null; this.draft = null; this.early = null; this.away.clear(); this.mode = null; this.box.innerHTML = ''; this.root.querySelector('.final')?.remove(); this.m = { count: {}, shelf: 0, out: [], turn: null }; }
  priv(s) { return this.view.mine?.x?.[s]; }
  who(p) { return this.view.seats.find(s => s.id === p) || { id: p, name: '?', lid: 0 }; }
  amIn() { return !!this.view.g.seats.includes(this.me) && !this.m.out.includes(this.me); }

  /* ---- jucătorii ---- */
  seats() {
    const g = this.view.g, all = g.seats, k = all.indexOf(this.me), opp = k < 0 ? [...all] : [...all.slice(k + 1), ...all.slice(0, k)]; this.opp = opp; this.oppCount = opp.length; this.size(); this.fx.size(this.W, this.H);
    const n = opp.length, W = Math.min(this.W, this.wide ? 1000 : 9999), x0 = (this.W - W) / 2; this.spots = {};
    /* mulți pe un telefon: stau în jurul mesei, de la stânga mea, pe sus, până la dreapta mea */
    const sideN = this.ring ? (n > 6 ? 2 : 1) : 0, topN = n - 2 * sideN, stepY = Math.min(78, Math.max(66, (this.stageH - 10) / 2));
    this.whos.innerHTML = ''; opp.forEach((p, i) => {
      const s = this.who(p), k = i - sideN, up = k < 0 ? -k : k >= topN ? k - topN + 1 : 0, x = up ? (k < 0 ? 42 : this.W - 42) : x0 + W * (k + .5) / topN, bend = topN > 2 && !up && !this.ring ? Math.abs((k + .5) / topN - .5) ** 2 * (this.wide ? 60 : 34) : 0, y = this.topY + this.lidS / 2 + bend + up * stepY;
      const el = h(`<button class="who" data-p="${p}" style="left:${x}px;top:${y}px"><span class="lid">${lidSvg(s.lid)}<b>${esc(initial(s.name))}</b></span><span class="ct"></span><span class="nm">${esc(s.name)}</span></button>`);
      el.onclick = () => this.tapWho(p); this.whos.append(el); this.spots[p] = { x, y, el };
    });
    this.spots[this.me] = { x: this.W / 2, y: this.H - 30, el: null }; this.marks();
  }
  marks() {
    const v = this.view; for (const p of this.opp || []) {
      const el = this.spots[p].el, s = this.who(p), out = this.m.out.includes(p), can = (this.mode === 'target') && this.targets().includes(p); el.className = 'who' + (this.m.turn === p && !out ? ' now' : '') + (out ? ' out' : '') + (can ? ' can' : '') + (!s.on && !out ? ' off' : '');
      el.querySelector('.ct').textContent = out ? '' : this.m.count[p] ?? 0; el.querySelector('.nm').textContent = s.on || s.bot ? s.name : s.name + ' (fără net)'; el.setAttribute('aria-label', `${s.name}, ${out ? 'a ieșit' : num(this.m.count[p] ?? 0, 'o carte', 'cărți')}`);
    }
    this.root.classList.toggle('mine', this.m.turn === this.me && v.g.phase === 'play');
  }
  bump(p) { const el = this.spots[p]?.el; el?.querySelector('.lid').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' }); }
  bubble(p, t, big) { const s = this.spots[p]; if (!s) return; const b = h(`<div class="bub ${big ? 'emoji' : ''}">${esc(t)}</div>`), below = s.el; b.style.left = clamp(50, s.x, this.W - 50) + 'px'; b.style.top = (below ? s.y + (big ? 4 : this.lidS * .5) : this.shelfY + 60) + 'px'; this.root.append(b); setTimeout(() => b.remove(), big ? 1900 : 1600); }

  /* ---- raftul ---- */
  layShelf(now, k = 260) {
    const n = this.jars.length; if (!n) return; const jw = this.jw, room = Math.min(this.W - 22, this.wide ? 900 : 9999) - jw, hide = this.mode === 'hide', c = this.caret, M = jw * (hide ? .72 : 1), gaps = [], ds = [];
    for (let i = 0; i < n - 1; i++) ds.push(Math.min(i, n - 2 - i, hide ? Math.abs(i + 1 - c) : 1e9)); const hole = hide ? jw * .95 : 0, T = room - hole;
    if (M * (n - 1) <= T) for (let i = 0; i < n - 1; i++) gaps.push(M);
    else { let a = .05, b = 60; const f = e => ds.map(d => Math.max(.8, M * Math.exp(-Math.max(0, d - (hide ? 0 : 1)) / e))); for (let q = 0; q < 26; q++) { const e = (a + b) / 2; f(e).reduce((x, y) => x + y, 0) > T ? b = e : a = e; } gaps.push(...f(a)); }
    const total = gaps.reduce((x, y) => x + y, 0) + (hide ? hole : 0); let x = this.W / 2 - total / 2 + (hide && c === 0 ? hole : 0);
    this.ends = [this.W / 2 - total / 2 - jw / 2, this.W / 2 + total / 2 + jw / 2];
    this.jars.forEach((j, i) => {
      if (i) x += gaps[i - 1] + (hide && c === i ? hole : 0); const d = Math.min(i, n - 1 - i), near = hide ? Math.min(d, Math.abs(i + .5 - c)) : d, s = 1 - .13 * Math.min(1, near / 6); j.x = x;
      j.el.style.zIndex = 60 - Math.min(50, Math.round(near)); const sh = near < 2.6 ? 0 : near < 5 ? 1 : 2; if (sh !== j.sh) { j.sh = sh; j.el.classList.toggle('deep', sh > 0); j.el.firstElementChild.firstElementChild.setAttribute('href', '#j-body' + (sh || '')); j.el.children[1].firstElementChild.setAttribute('href', '#j-lid' + (sh || '')); }
      const lift = this.mode === 'side' && (i === 0 || i === n - 1) ? -9 : 0, at = { x, y: this.shelfY + lift, r: 0, s, o: 1 }; now ? j.body.put(at) : j.body.to(at, { k });
    });
    if (hide && this.bad) { const gx = c === 0 ? this.jars[0].x - hole / 2 - M * .5 : c === n ? this.jars[n - 1].x + hole / 2 + M * .5 : (this.jars[c - 1].x + this.jars[c].x) / 2; this.gx = clamp(jw * .5, gx, this.W - jw * .5); this.bad.body.to({ x: this.gx, y: this.shelfY - this.jh * 1.32, s: this.jw / this.bw * 1.12, r: 0 }, { k: 420 }); }
  }
  makeJar(at) { const el = jarEl(), body = new Body(el, at); this.layer.append(el); return { el, body, sh: 0 }; }
  setJars(n, now) { while (this.jars.length > n) this.jars.splice(this.jars.length >> 1, 1)[0].body.drop(); while (this.jars.length < n) this.jars.splice(this.jars.length >> 1, 0, this.makeJar({ x: this.W / 2, y: this.shelfY, s: .8, o: now ? 1 : 0 })); }
  shelfInfo() { const g = this.view.g; this.$('.left').textContent = this.m.shelf ? shelfText(this.m.shelf, Math.max(0, this.bad && this.mode !== 'hide' ? this.m.bad - 1 : this.m.bad)) : ''; void g; }
  stickers() {
    const g = this.view.g, tags = new Map(g.labels.map(([i, by, k]) => [i, [by, k]])), seen = new Map((this.view.mine?.seen || []).map(([i, t]) => [i, t]));
    this.jars.forEach((j, i) => {
      const t = tags.get(i), key = t ? t.join() : ''; if (key !== (j.tagKey || '')) { j.tagKey = key; j.tag?.remove(); j.tag = null; if (t) { j.tag = h(`<i class="tag ${t[1]}" style="--c:${['#e5452c', '#3f6fc4', '#cf9417', '#3b7a2a', '#8c2450', '#5f43ad', '#d9720f', '#17414f'][this.who(t[0]).lid]}">${t[1]}</i>`); j.el.append(j.tag); } }
      const s = seen.get(i) || ''; if (s !== (j.seen || '')) { j.seen = s; j.eye?.remove(); j.eye = null; if (s) { j.eye = h(`<i class="eye ${s === 'bum' ? 'rau' : ''}" style="background:${colors(s)[0]}">${use('c-' + s, '22 96 156 156')}</i>`); j.el.append(j.eye); } }
    });
  }
  /* Ia borcanul de la capăt și îl aduce în mijloc, mare. */
  lift(side) { const j = side === 'L' ? this.jars.shift() : this.jars.pop(), x = j ? j.body.x : side === 'L' ? 40 : this.W - 40, y = (j ? j.body.y : this.shelfY) - this.jh / 2; j?.body.drop(); this.m.shelf = Math.max(0, this.m.shelf - 1); return this.big({ x, y, s: this.jw / this.bw }); }
  big(at) { const el = bigEl(), body = new Body(el, at); this.layer.append(el); return { el, body, wob: el.firstElementChild, cap: el.querySelector('.cap') }; }
  async center(b) { this.dim(true); this.layShelf(false, 150); await b.body.to({ x: this.cx, y: this.cy, s: 1, r: 0 }, { k: 190, c: 21 }); b.wob.classList.add('hum'); sfx.rattle(); }
  blow(b) { b.wob.classList.remove('hum'); b.cap.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(26%,-95%) rotate(38deg)', opacity: 1, offset: .55 }, { transform: 'translate(44%,-60%) rotate(80deg)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.2,.7,.5,1)', fill: 'forwards' }); }
  dropBad() { this.bad?.body.drop(); this.bad = null; }
  dim(on) { this.layer.classList.toggle('dim', on); }

  /* ---- mâna mea ---- */
  hand() { return [...this.cards.values()].filter(c => !this.away.has(c.i)).sort((a, b) => ORDER.indexOf(a.t) - ORDER.indexOf(b.t) || a.i - b.i); }
  addCard(c, at) { let k = this.cards.get(c.i); if (k) return k; const el = cardEl(c.t), body = new Body(el, at || { x: this.W / 2, y: this.H + this.ch, s: 1 }); this.layer.append(el); k = { ...c, el, body }; this.cards.set(c.i, k); this.focusable(k); return k; }
  /* cartea se poate alege și din tastatură sau cu cititorul de ecran */
  focusable(c) { const e = c.el; e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', `${NAME[c.t]}. ${WHAT[c.t]}`); e.onclick = ev => { if (ev.detail === 0 && this.cards.has(c.i)) this.select(this.sel === c.i ? null : c.i); }; e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.select(this.sel === c.i ? null : c.i); } }; }
  layHand(now, wait = 0) {
    const L = this.hand(), n = L.length; if (!n) return; const cw = this.cw, ch = this.ch, up = this.awake(), gaps = L.map((c, i) => i && c.t === L[i - 1].t ? .4 : 1), sum = gaps.slice(1).reduce((a, b) => a + b, 0), room = Math.min(this.W - cw - 18, 780), u = sum ? Math.min(cw * .84, room / sum) : 0; let x = this.W / 2 - u * sum / 2;
    const si = L.findIndex(c => c.i === this.sel), grp = new Set(this.group().map(c => c.i));
    L.forEach((c, i) => {
      if (i) x += u * gaps[i]; const q = (x - this.W / 2) / Math.max(1, this.W / 2), sel = i === si, push = si >= 0 && !sel ? Math.sign(i - si) * Math.max(0, cw * .62 - u * .5) * Math.exp(-(Math.abs(i - si) - 1) * .7) : 0;
      let y = this.handY + q * q * ch * (this.wide ? .1 : .15) + (up ? 0 : ch * .13), r = q * (this.wide ? 7 : 12), s = 1; if (sel) { y = this.selY; r *= .15; s = 1.1; } else if (grp.has(c.i) || this.hot?.has(c.t)) y -= ch * .13; else if (this.hov === c.i) y -= ch * .07;
      c.hx = x; c.el.style.zIndex = sel ? 290 : 200 + i; if (this.drag?.ids.has(c.i)) return; const at = { x: clamp(cw * .5 + 2, x + push, this.W - cw * .5 - 2), y, r, s, f: 0, o: 1 }; now ? c.body.put(at) : c.body.to(at, { k: 300, wait: wait * i });
    });
  }
  awake() { const g = this.view.g, w = g.wait; return this.amIn() && g.phase === 'play' && (this.m.turn === this.me || (w && (w.who === this.me || w.from?.includes(this.me) || (w.k === 'react' && w.last !== this.me && this.has('banu'))))); }
  has(t) { return this.hand().some(c => c.t === t); }
  /* Ce pot juca pornind de la cartea aleasă. */
  options(c) {
    if (!c) return []; const H = this.hand(), same = H.filter(k => k.t === c.t); if (!VEG.includes(c.t)) return NEEDS[c.t] ? [{ act: c.t, cards: [c] }] : [];
    const o = [], rest = same.filter(k => k !== c), can = this.view.g.seats.some(p => p !== this.me && !this.m.out.includes(p) && this.m.count[p]); if (rest.length > 1 && can) o.push({ act: 'trei', cards: [c, ...rest.slice(0, 2)] }); if (rest.length && can) o.push({ act: 'doi', cards: [c, rest[0]] });
    if (VEG.every(t => H.some(k => k.t === t)) && this.fetchable().length) o.push({ act: 'patru', cards: VEG.map(t => t === c.t ? c : H.find(k => k.t === t)) }); return o;
  }
  fetchable() { return ORDER.filter(t => t !== 'capac' && this.view.g.pile.includes(t)); }
  group() { const c = this.cards.get(this.sel); if (!c || !this.canAct()) return []; const o = this.options(c); return o[Math.min(this.optIdx, o.length - 1)]?.cards || []; }
  canAct() { const g = this.view.g; return this.amIn() && g.phase === 'play' && g.turn === this.me && this.m.turn === this.me && !g.wait && !this.running && !this.draft && !this.early && !this.sent; }
  select(id) { if (this.sel === id) return; this.sel = id; this.optIdx = 0; if (id) sfx.tap(); this.layHand(); this.guide(); }

  /* ---- cărțile jucate ---- */
  layPile(now) { const n = this.pile.length; this.pile.forEach((c, i) => { const top = c.run === this.runNo, at = { x: this.cx + c.dx * this.cw * (top ? 1 : .55), y: this.cy + c.dy + (top ? 0 : 3), r: c.r, s: this.ss * (top ? 1 : .94), f: 0, o: 1 }; c.el.style.zIndex = 100 + i; now ? c.body.put(at) : c.body.to(at, { k: 260 }); }); while (this.pile.length > 9) this.pile.shift().body.drop(); void n; }
  toPile(cards, same) { if (!same) this.runNo = (this.runNo || 0) + 1; const n = cards.length; cards.forEach((c, i) => { c.el.classList.add('played'); c.el.removeAttribute('tabindex'); c.el.removeAttribute('role'); c.run = this.runNo; c.dx = same ? rand(-.34, .34) : (i - (n - 1) / 2) * (n > 3 ? .5 : .62); c.dy = same ? rand(-10, 10) : Math.abs(i - (n - 1) / 2) * 5; c.r = same ? rand(-15, 15) : (i - (n - 1) / 2) * 6 + rand(-3, 3); this.pile.push(c); }); this.dim(false); this.layPile(); }

  /* ---- ce se întâmplă, pe rând ---- */
  tell(e, map = TELL) { const f = map[map === PLAY ? e.act : e.e]; if (!f) return; const other = e.to ?? e.from, t = f({ e, n: this.who(e.p).name, me: e.p === this.me, t: other ? this.who(other).name : '', to: other === this.me, card: this.priv(e.s) }); if (t) this.speak(t); }
  async show(e) {
    const mine = e.p === this.me, at = this.spots[e.p] || { x: this.cx, y: 0 }, m = this.m; if (e.e !== 'turn' && e.e !== 'go') { this.fuse(0); this.buttons(); }
    switch (e.e) {
      case 'deal': return this.deal();
      case 'turn': m.turn = e.p; this.marks(); this.sel = this.cards.has(this.sel) ? this.sel : null; this.dim(false); if (mine) sfx.turn(); this.tell(e); this.layHand(); return;
      case 'play': {
        this.tell(e, PLAY); let L; if (mine) { L = this.takeOut(e.t); } else { this.bump(e.p); m.count[e.p] -= e.t.length; this.marks(); L = e.t.map(t => { const el = cardEl(t), body = new Body(el, { x: at.x, y: at.y, s: .3, f: 180, r: rand(-20, 20) }); this.layer.append(el); return { t, el, body }; }); }
        sfx.card(); this.toPile(L); if (e.to && this.spots[e.to]?.el) this.point(e.p, e.to); await sleep(480); sfx.slap(); return;
      }
      case 'nope': case 'refuse': {
        this.tell(e); const t = e.e === 'nope' ? 'banu' : 'satul'; let L; if (mine) L = this.takeOut([t]); else { this.bump(e.p); m.count[e.p]--; this.marks(); const el = cardEl(t), body = new Body(el, { x: at.x, y: at.y, s: .3, f: 180 }); this.layer.append(el); L = [{ t, el, body }]; }
        this.toPile(L, true); await sleep(330); sfx.nope(); L[0].body.push({ s: 3, r: rand(-160, 160) }); this.jolt(5); await sleep(260); return;
      }
      case 'go': return; case 'full': this.tell(e); await sleep(380); return;
      case 'stop': this.tell(e); for (const c of this.pile) if (c.run === this.runNo && c.t !== 'banu') c.el.classList.add('void'); await sleep(420); return;
      case 'take': return this.take(e, mine, at);
      case 'bum': {
        const b = this.early?.side === e.side && mine ? this.early.b : this.lift(e.side); const wait = this.early?.go; this.early = null; this.bad = b; this.shelfInfo(); if (!mine) { this.tell({ ...e, e: 'take' }); this.bump(e.p); } await (wait || this.center(b)); await sleep(mine ? 420 : 260);
        this.blow(b); b.wob.classList.add('mad'); sfx.pop(); sfx.bad(); this.fx.puff(this.cx, this.cy - this.bw * .6, '#c3de8a', 14); this.jolt(6); this.tell(e); await sleep(260); return;
      }
      case 'lid': return this.lidOn(e, mine, at);
      case 'hide': return this.hidden(e, mine);
      case 'dead': return this.explode(e, mine, at);
      case 'quake': return this.quake(e);
      case 'peek': {
        this.tell(e); sfx.light(); if (mine) return; const n = this.jars.length, k = e.side === 'L' ? [0, e.n - 1] : [n - e.n, n - 1], a = this.jars[k[0]]?.x ?? 0, z = this.jars[k[1]]?.x ?? 0; const beam = h(`<div class="beam" style="left:${a - this.jw * .6}px;width:${z - a + this.jw * 1.2}px"></div>`); this.root.append(beam); setTimeout(() => beam.remove(), 1500); await sleep(420); return;
      }
      case 'party': this.tell(e); sfx.gift(); if (at.el) this.fx.puff(at.x, at.y, '#ff9cc4', 14); await sleep(380); return;
      case 'gift': case 'steal': return this.pass(e, e.e === 'gift' ? e.p : e.from, e.e === 'gift' ? e.to : e.p);
      case 'asked': this.tell(e); this.bubble(e.from, e.ok ? 'Poftim…' : 'N-am!'); if (!e.ok) sfx.sad(); await sleep(520); return;
      case 'fetch': {
        this.tell(e); let k = this.pile.map(c => c.t).lastIndexOf(e.t), c = k >= 0 ? this.pile.splice(k, 1)[0] : null; if (!c) { const el = cardEl(e.t); this.layer.append(el); c = { t: e.t, el, body: new Body(el, { x: this.cx, y: this.cy, s: .6 }) }; } c.el.style.zIndex = 320; c.el.classList.remove('void', 'played'); await c.body.to({ x: this.cx, y: this.cy - 12, s: this.ss * 1.12, r: 0 }); await sleep(200);
        if (mine) { const id = this.priv(e.s); const k = { ...id, el: c.el, body: c.body }; this.cards.set(id.i, k); this.focusable(k); this.layHand(); } else { await c.body.to({ x: at.x, y: at.y, s: .2, f: 180, o: 0 }); c.body.drop(); m.count[e.p]++; this.marks(); this.bump(e.p); } return;
      }
      case 'label': { this.tell(e); this.closePeek(); this.stickers(); sfx.tap(); const n = this.jars.length, j = this.jars[e.side === 'L' ? e.at : n - 1 - e.at]; j?.body.push({ y: -420, r: 90 }); await sleep(360); return; }
      case 'win': return;
    }
  }
  point(a, b) { const A = this.spots[a], B = this.spots[b]; if (!B?.el) return; void A; B.el.querySelector('.lid').animate([{ boxShadow: '0 0 0 0 var(--rosie)' }, { boxShadow: '0 0 0 7px var(--rosie)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 900, delay: 220 }); }
  jolt(k = 8) { if (calm()) return; const f = []; for (let i = 0; i < 9; i++) f.push({ transform: `translate(${rand(-k, k) * (1 - i / 9)}px,${rand(-k, k) * (1 - i / 9)}px)` }); this.root.animate([...f, { transform: 'none' }], { duration: 380 }); }

  takeOut(types) { /* cărțile mele care pleacă din mână */
    const stay = new Set((this.view.mine?.me || []).map(c => c.i)), L = []; for (const t of types) { const pool = [...this.cards.values()].filter(c => c.t === t && !L.includes(c)), c = pool.find(c => this.away.has(c.i)) || pool.find(c => !stay.has(c.i)); if (c) L.push(c); else { const el = cardEl(t); this.layer.append(el); L.push({ t, i: -1, el, body: new Body(el, { x: this.W / 2, y: this.H + this.ch * .5 }) }); } }
    for (const c of L) { this.cards.delete(c.i); this.away.delete(c.i); if (this.sel === c.i) this.sel = null; } this.sent = null; this.draft = null; this.mode = null; this.box.innerHTML = ''; this.layHand(); return L;
  }
  async deal() {
    const g = this.view.g, me = this.view.mine?.me || [], n = g.shelf; this.m = { count: Object.fromEntries(g.seats.map(p => [p, 0])), shelf: n, bad: g.bad, out: [], turn: null }; this.marks(); this.speak('');
    this.setJars(n, true); this.layShelf(true); this.jars.forEach((j, i) => { const x = j.body.x, y = j.body.y, s = j.body.s, d = Math.min(i, n - 1 - i); j.body.put({ x, y: y - 260 - rand(0, 60), s, r: rand(-14, 14), o: 0 }); j.body.to({ x, y, s, r: 0, o: 1 }, { k: 210, c: 20, wait: 40 + d * 16 }); }); sfx.rattle(); setTimeout(() => sfx.rattle(), 260); this.shelfInfo();
    const cs = me.map(c => this.addCard(c, { x: this.cx, y: this.cy, s: .3, f: 180, o: 0 })), start = 420; const L = this.hand(); setTimeout(() => { if (this.dead) return; this.layHand(false, 75); L.forEach((c, i) => setTimeout(() => sfx.card(), i * 75)); }, start); void cs;
    for (const p of this.opp) for (let k = 0; k < 6; k++) setTimeout(() => { if (this.dead) return; const el = cardEl(), body = new Body(el, { x: this.cx, y: this.cy, s: .35, f: 180 }); this.layer.append(el); el.style.zIndex = 150; body.to({ x: this.spots[p].x, y: this.spots[p].y, s: .2, o: .2 }, { k: 200 }).then(() => { body.drop(); this.m.count[p] = Math.min(6, (this.m.count[p] || 0) + 1); this.marks(); }); }, start + k * 85 + this.opp.indexOf(p) * 30);
    await sleep(1750); for (const p of this.opp) this.m.count[p] = 6; this.marks();
  }
  async take(e, mine, at) {
    const card = this.priv(e.s), pre = this.early?.side === e.side && mine ? this.early : null, b = pre ? pre.b : this.lift(e.side); this.early = null; this.shelfInfo(); if (!mine) { this.tell(e); this.bump(e.p); } await (pre ? pre.go : this.center(b)); await sleep(mine ? 420 : 260);
    this.blow(b); sfx.pop(); this.fx.puff(this.cx, this.cy - this.bw * .62);
    if (mine && card) {
      const c = this.addCard(card, { x: this.cx, y: this.cy - this.bw * .3, s: .25, f: 180, o: 0 }); this.away.add(c.i); c.el.style.zIndex = 420; b.body.to({ y: this.cy + this.bw * .5, s: .6, o: 0 }, { k: 170 }); await c.body.to({ x: this.cx, y: this.cy, s: Math.max(1.12, this.ss * 1.1), f: 0, o: 1, r: rand(-3, 3) }, { k: 170, c: 18 }); this.tell(e); sfx.card(); await sleep(520); this.away.delete(c.i); b.body.drop(); this.dim(false); this.layHand(); await sleep(140);
    } else {
      const el = cardEl(), body = new Body(el, { x: this.cx, y: this.cy - this.bw * .3, s: .2, f: 180, o: 0 }); this.layer.append(el); el.style.zIndex = 420; b.body.to({ y: this.cy + this.bw * .4, s: .6, o: 0 }, { k: 190 }); await body.to({ x: this.cx, y: this.cy - this.bw * .4, s: .62, o: 1 }, { k: 260 }); sfx.card(); await body.to({ x: at.x, y: at.y, s: .2 }, { k: 210 }); body.drop(); b.body.drop(); this.m.count[e.p] = (this.m.count[e.p] || 0) + 1; this.marks(); this.bump(e.p); this.dim(false);
    }
  }
  async lidOn(e, mine, at) {
    this.tell(e); if (mine) this.takeGone('capac'); else { this.m.count[e.p]--; this.marks(); this.bump(e.p); } const b = this.bad || (this.bad = this.big({ x: this.cx, y: this.cy, s: 1 })), cap = h(`<div class="cover">${use('j-lid9')}</div>`), body = new Body(cap, { x: at.x, y: at.y, s: .4, r: -200, o: 1 }); this.layer.append(cap); this.hot = null;
    await body.to({ x: this.cx, y: this.cy - this.bw * .95, s: 1.15, r: -8 }, { k: 180 }); await body.to({ x: this.cx, y: this.cy, s: 1, r: 0 }, { k: 900, c: 44 }); body.drop(); b.cap.getAnimations().forEach(a => a.cancel()); b.cap.firstElementChild.setAttribute('href', '#j-lid9'); b.wob.classList.remove('mad', 'hum'); b.wob.animate([{ transform: 'scale(1.16,.8)' }, { transform: 'scale(.94,1.08)' }, { transform: 'none' }], { duration: 330, easing: 'ease-out' }); sfx.lid(); this.jolt(4); this.fx.puff(this.cx, this.cy - this.bw * .5); await sleep(300);
  }
  takeGone(t) { const stay = new Set((this.view.mine?.me || []).map(c => c.i)), pool = [...this.cards.values()].filter(c => c.t === t), c = pool.find(c => this.away.has(c.i)) || pool.find(c => !stay.has(c.i)) || pool[0]; if (!c) return; this.cards.delete(c.i); this.away.delete(c.i); if (this.sel === c.i) this.sel = null; c.el.style.zIndex = 400; c.body.to({ x: this.cx, y: this.cy + 30, s: .3, o: 0, r: 40 }, { k: 200 }).then(() => c.body.drop()); this.layHand(); }
  async hidden(e, mine) {
    this.tell(e); const b = this.bad, at = this.priv(e.s); this.bad = null; const n = this.jars.length, idx = mine && at !== undefined ? at : n >> 1, x = mine && this.mode === 'hide' ? this.gx : this.W / 2; if (mine) { this.mode = null; this.btnsClear(); }
    if (b) { b.body.to({ x, y: this.shelfY - this.jh / 2, s: this.jw / this.bw, o: mine ? 1 : 0 }, { k: 240 }).then(() => b.body.drop()); await sleep(mine ? 220 : 330); }
    this.jars.splice(idx, 0, this.makeJar({ x, y: this.shelfY, s: .85, o: mine ? 1 : 0 })); this.m.shelf++; sfx.glass(); this.layShelf(); this.shelfInfo(); this.stickers(); this.jars.forEach(j => j.body.push({ r: rand(-50, 50) })); this.dim(false); await sleep(300);
  }
  async explode(e, mine, at) {
    this.hot = null; const b = this.bad; this.bad = null; if (b) { b.wob.classList.add('mad'); await b.body.to({ s: 1.3 }, { k: 500, c: 30 }); } sfx.boom(); const bang = h(`<svg class="bang" viewBox="0 0 200 200" style="left:${this.cx}px;top:${this.cy}px"><use href="#burst" width="200" height="200"/></svg>`); this.root.append(bang); setTimeout(() => bang.remove(), 650); this.fx.boom(this.cx, this.cy, clamp(.8, this.bw / 105, 1.3)); b?.body.drop(); this.jolt(18); const fl = h('<div class="flash"></div>'); this.root.append(fl); setTimeout(() => fl.remove(), 500);
    this.m.out = [...this.m.out, e.p]; this.m.count[e.p] = 0; this.m.bad = Math.max(0, this.m.bad - 1); this.shelfInfo(); this.tell(e); this.marks();
    if (mine) { this.sel = null; this.draft = null; for (const c of this.cards.values()) { c.body.to({ x: c.body.x + rand(-160, 160), y: this.H + 200, r: rand(-90, 90), o: 0 }, { k: 60, c: 9, wait: rand(0, 200) }).then(() => c.body.drop()); } this.cards.clear(); this.away.clear(); setTimeout(() => sfx.sad(), 500); } else if (at.el) { const l = at.el.querySelector('.lid').cloneNode(true), box = h('<div class="flying"></div>'); box.append(l); this.layer.append(box); const body = new Body(box, { x: at.x, y: at.y }); body.push({ y: -900, x: rand(-260, 260), r: 900 }); body.to({ y: this.H + 160, o: .9, r: 540 }, { k: 9, c: 1.2 }); setTimeout(() => body.drop(), 1500); }
    await sleep(1250); this.dim(false);
  }
  async quake() {
    sfx.quake(); this.tell({ e: 'quake' }); this.jolt(12); const n = this.jars.length; this.jars.forEach(j => { j.tag?.remove(); j.eye?.remove(); j.tag = j.eye = null; j.tagKey = j.seen = ''; });
    for (let k = 0; k < 3; k++) { for (let i = n - 1; i > 0; i--) { const q = Math.floor(Math.random() * (i + 1));[this.jars[i], this.jars[q]] = [this.jars[q], this.jars[i]]; } this.layShelf(false, 170); this.jars.forEach(j => j.body.push({ y: -rand(200, 620), r: rand(-240, 240) })); if (k === 1) this.jolt(9); await sleep(270); } await sleep(180);
  }
  /* O carte trece de la unul la altul. */
  async pass(e, from, to) {
    const card = this.priv(e.s), A = this.spots[from], B = this.spots[to]; this.tell(e); let el, body, own = null; sfx.card();
    if (from === this.me && card) { own = this.cards.get(card.i); this.cards.delete(card.i); this.away.delete(card.i); if (this.sel === card.i) this.sel = null; this.layHand(); }
    const pick = this.picks && to === this.me ? this.picks.L[this.picks.at ?? 0] : null;
    if (own) { el = own.el; body = own.body; } else if (pick) { el = pick.el; body = pick.body; this.picks.L.splice(this.picks.L.indexOf(pick), 1); if (card) face(el, card.t); } else { el = cardEl(card?.t); body = new Body(el, { x: A.x, y: A.y, s: .25, f: 180 }); this.layer.append(el); }
    if (from !== this.me) { this.m.count[from] = Math.max(0, (this.m.count[from] || 0) - 1); } this.closePicks(); el.style.zIndex = 430; this.marks();
    await body.to({ x: this.cx, y: this.cy, s: card ? this.ss * 1.1 : .7, f: card ? 0 : 180, r: rand(-4, 4), o: 1 }, { k: 210 }); await sleep(card ? 480 : 60);
    if (to === this.me && card) { const c = { ...card, el, body }; this.cards.set(card.i, c); this.focusable(c); this.layHand(); sfx.card(); await sleep(120); } else { await body.to({ x: B.x, y: B.y, s: .2, f: 180, o: .4 }, { k: 210 }); body.drop(); if (to !== this.me) { this.m.count[to] = (this.m.count[to] || 0) + 1; this.marks(); this.bump(to); } }
  }

  /* ---- potrivește ecranul cu starea adevărată ---- */
  sync(now) {
    const v = this.view, g = v.g, mine = v.mine?.me || [], w = g.wait, m = this.m; if (!this.spots) this.seats();
    m.count = { ...g.count }; m.out = [...g.out]; m.turn = g.phase === 'play' ? g.turn : null; m.shelf = g.shelf; m.bad = g.bad;
    const busy = w && (w.k === 'bum' || w.k === 'hide'); if (!busy && this.bad) this.dropBad(); if (busy && !this.bad) { this.bad = this.big({ x: this.cx, y: this.cy, s: 1 }); if (w.k === 'bum') { this.bad.cap.style.opacity = 0; this.bad.wob.classList.add('mad'); } else this.bad.cap.firstElementChild.setAttribute('href', '#j-lid9'); this.dim(true); }
    if (!busy && !this.early) this.dim(false);
    if (this.jars.length !== g.shelf && !this.early) this.setJars(g.shelf, now); this.stickers(); this.shelfInfo();
    const ids = new Set(mine.map(c => c.i)); for (const c of mine) if (!this.cards.has(c.i)) this.addCard(c); for (const c of [...this.cards.values()]) if (!ids.has(c.i)) { this.cards.delete(c.i); this.away.delete(c.i); c.body.to({ y: this.H + this.ch, o: 0 }).then(() => c.body.drop()); }
    if (!this.cards.has(this.sel)) this.sel = null; if (this.sent && this.sent.k !== this.key()) this.sent = null;
    if (this.draft && (w || g.turn !== this.me || g.phase !== 'play')) this.back(); if (!this.draft && !this.sent && !w) this.away.clear();
    if (now || !this.pile.length) { if (g.pile.length !== this.pile.length && now) { for (const c of this.pile) c.body.drop(); this.pile = g.pile.slice(-3).map(t => { const el = cardEl(t); el.classList.add('played'); this.layer.append(el); return { t, el, body: new Body(el, { x: this.cx, y: this.cy, s: this.ss }), run: 0, dx: rand(-.2, .2), dy: rand(-6, 6), r: rand(-12, 12) }; }); this.runNo = 0; this.layPile(true); } }
    if (this.mode === 'hide' && w?.k !== 'hide') this.mode = null; if (w?.k !== 'peek' || w.who !== this.me) this.closePeek(); if (w?.k !== 'pick' || w.who !== this.me) this.closePicks();
    this.marks(); this.layShelf(now); this.layHand(now); this.guide(now);
  }
  key() { const g = this.view.g; return g.wait ? 'w' + g.wait.id : 't' + g.tid; }
  /* Trimite o mișcare o singură dată; dacă nu vine răspuns, pune totul la loc. */
  post(m) { if (this.sent) return false; const s = this.sent = { k: this.key() }; this.act(m); setTimeout(() => { if (this.sent === s && !this.dead) this.back(); }, 6500); return true; }
  back() { this.draft = null; this.sent = null; this.mode = null; this.away.clear(); this.box.innerHTML = ''; if (!this.bad && !this.picks && !this.peeked) this.dim(false); if (this.early) { const { side, b } = this.early; this.early = null; b.body.drop(); const j = this.makeJar({ x: b.body.x, y: b.body.y + this.jh / 2, s: .9 }); side === 'L' ? this.jars.unshift(j) : this.jars.push(j); this.m.shelf++; this.dim(false); } this.marks(); this.layShelf(); this.layHand(); this.guide(); }
  fail(t) { this.back(); this.speak(t); sfx.tap(); }

  /* ---- vorbele și butoanele ---- */
  speak(t) { if (this.txt.textContent === t) return; this.txt.textContent = t; if (!calm() && t) this.txt.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 190, easing: 'ease-out' }); }
  btnsClear() { this.btnKey = ''; this.btns.innerHTML = ''; }
  buttons(list = []) { const key = JSON.stringify(list.map(b => [b.t, b.c])); this.fns = list.map(b => b.f); if (key === this.btnKey) return; this.btnKey = key; this.btns.innerHTML = ''; list.forEach((b, i) => { const el = h(`<button class="btn ${b.c || ''}">${b.t}</button>`); el.onclick = ev => { ev.stopPropagation(); this.fns[i]?.(); }; this.btns.append(el); }); }
  fuse(ms, left = ms) { const f = this.fuseEl; f.getAnimations().forEach(a => a.cancel()); clearInterval(this.tk); if (!ms || left < 60) { f.style.opacity = 0; return; } f.style.opacity = 1; f.animate([{ transform: `scaleX(${clamp(0, left / ms, 1)})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' }); }
  clock(all = true) { const v = this.view; if (!v.ms) { this.clkOn = false; this.clkKey = ''; return this.fuse(0); } const left = v.left - (Date.now() - v.at), key = (v.g.wait ? 'w' + v.g.wait.id : 't' + v.g.tid); if (key === this.clkKey && this.clkOn) return; this.clkKey = key; this.clkOn = false; clearTimeout(this.lateT); if (all) { this.clkOn = true; this.fuse(Math.min(v.ms, left), Math.min(v.ms, left)); } else { this.fuse(0); const late = 15000; this.lateT = setTimeout(() => { if (this.dead || this.view.g.wait || 't' + this.view.g.tid !== key) return; this.fuse(late, Math.min(late, this.view.left - (Date.now() - this.view.at))); if (this.view.g.turn === this.me) sfx.turn(); }, Math.max(0, left - late)); } }

  /* La rândul meu, borcanele de la capete tresar din când în când: pe ele se apasă. */
  hop() { const on = this.view && !this.dead && this.canAct() && !this.sel && !this.P; for (const b of this.keys) b.disabled = !(this.canAct() || this.mode === 'side'); if (!on || calm() || document.hidden) return; for (const j of [this.jars[0], this.jars[this.jars.length - 1]]) j?.body.push({ y: -230, r: rand(-55, 55) }); }
  guide(now) {
    if (this.running || !this.view || this.dead) return; clearInterval(this.nudge); this.nudge = setInterval(() => this.hop(), 2600); setTimeout(() => { if (!this.dead) this.hop(); }, 350); const v = this.view, g = v.g, w = g.wait, me = this.me, inn = this.amIn(), name = p => this.who(p).name; if (g.phase === 'over') { this.hot = null; this.fuse(0); this.buttons(); return this.finale(); }
    const hot = new Set(), done = () => { const a = [...hot].join(), b = [...(this.hot || [])].join(); this.hot = hot; if (a !== b) this.layHand(now); };
    if (w) {
      this.clock();
      if (w.k === 'react') { const B = []; if (inn && w.act === 'maiia' && w.target === me && w.how === 'go' && this.has('satul')) { hot.add('satul'); B.push({ t: 'Sunt sătul!', c: 'sky', f: () => this.quick('satul', { a: 'refuse' }) }); } if (inn && w.last !== me && this.has('banu')) { hot.add('banu'); B.push({ t: 'Ba nu!', c: 'red', f: () => this.quick('banu', { a: 'nope' }) }); } this.buttons(B); return done(); }
      if (w.k === 'bum') { if (w.who === me) { if (this.has('capac')) { hot.add('capac'); this.speak('Borcan stricat! Pune capacul!'); this.buttons([{ t: 'Pune capacul', c: 'gold', f: () => { sfx.tap(); if (this.post({ a: 'lid' })) this.buttons(); } }]); } else { this.speak('Borcan stricat și n-ai capac…'); this.buttons(); } } else this.buttons(); return done(); }
      if (w.k === 'hide') { if (w.who === me) this.startHide(); else { this.speak(`${name(w.who)} ascunde borcanul la loc pe raft.`); this.buttons(); } return done(); }
      if (w.k === 'gifts') { if (w.from.includes(me)) { const c = this.cards.get(this.sel); this.mode = 'gift'; this.speak(c ? GIVE(c.t) : w.to ? `E ziua la ${name(w.to)}. Alege o carte din mână și dă-i-o cadou.` : ''); this.buttons(c ? [{ t: 'Dă cartea', c: 'main', f: () => this.give(c) }] : []); } else { if (this.mode === 'gift') this.mode = null; this.speak(w.to === me ? `Așteptăm cadourile de la ${w.from.map(name).join(', ')}.` : 'Așteptăm cadourile.'); this.buttons(); } return done(); }
      if (w.k === 'pick') { if (w.who === me) { this.startPick(); this.speak(`Alege o carte de la ${name(w.target)}.`); } else this.speak(w.target === me ? `${name(w.who)} alege o carte din mâna ta.` : `${name(w.who)} alege o carte de la ${name(w.target)}.`); this.buttons(); return done(); }
      if (w.k === 'peek') { if (w.who === me) this.startPeek(); else { this.speak(`${name(w.who)} se uită cu lanterna.`); this.buttons(); } return done(); }
    }
    if (this.mode === 'gift') this.mode = null; if (!this.draft) this.clock(false); const c = this.cards.get(this.sel);
    if (!inn) { this.buttons(this.solo && g.out.includes(me) ? [{ t: 'Joacă din nou', c: 'main', f: () => this.again() }] : []); if (g.out.includes(me)) this.speak(`Ai ieșit. ${name(g.turn)} e la rând.`); else this.speak(`Te uiți la partida asta. Intri la următoarea.`); return done(); }
    if (this.draft) { this.ask(); return done(); } if (this.early || this.sent) { this.buttons(); return done(); }
    if (c) {
      const o = this.canAct() ? this.options(c) : [], k = Math.min(this.optIdx, o.length - 1); this.speak(o.length && VEG.includes(c.t) ? COMBO[o[k].act] : WHAT[c.t]);
      if (o.length > 1) this.buttons([...o.map((q, i) => ({ t: COMBO_BTN[q.act], c: i === k ? 'pick on' : 'pick', f: () => { this.optIdx = i; sfx.tap(); this.layHand(); this.guide(); } })), { t: 'Joacă', c: 'main', f: () => this.begin(o[k]) }]); else this.buttons(o.length ? [{ t: 'Joacă', c: 'main', f: () => this.begin(o[0]) }] : []); return done();
    }
    this.speak(g.turn === me ? 'E rândul tău. Ia un borcan din stânga sau din dreapta, ori joacă o carte.' : `${name(g.turn)} e la rând.`); this.buttons(); done();
  }

  /* ---- joc o carte: aleg ținta, capătul, numele ---- */
  begin(o, pre = {}) { if (!this.canAct()) return; sfx.card(); this.draft = { act: o.act, ids: o.cards.map(c => c.i), ...pre }; o.cards.forEach((c, i) => { this.away.add(c.i); c.el.style.zIndex = 330 + i; c.body.to({ x: this.cx + (i - (o.cards.length - 1) / 2) * this.cw * .62, y: this.cy, r: (i - (o.cards.length - 1) / 2) * 6, s: this.ss, f: 0 }, { k: 240 }); }); this.sel = null; this.layHand(); this.ask(); }
  targets() { const d = this.draft; return this.opp.filter(p => !this.m.out.includes(p) && (d?.act === 'maiia' || this.m.count[p] > 0)); }
  ask() {
    const d = this.draft; if (!d) return; const need = NEEDS[d.act].find(k => k === 'name' || k === 'fetch' ? !d.name : !d[k]);
    if (need === 'target') { const T = this.targets(); if (!T.length) return this.fail('N-ai de la cine.'); if (T.length === 1) { d.target = T[0]; return this.ask(); } this.mode = 'target'; this.marks(); this.speak('Pe cine alegi?'); return this.buttons([{ t: 'Renunță', c: 'soft', f: () => this.back() }]); }
    if (need === 'side') { this.mode = 'side'; this.marks(); this.layShelf(); this.speak(d.act === 'maiia' ? `Din care capăt să ia ${this.who(d.target).name}?` : 'În care capăt te uiți?'); return this.buttons([{ t: 'Stânga', c: 'pick', f: () => this.pickSide('L') }, { t: 'Dreapta', c: 'pick', f: () => this.pickSide('R') }, { t: 'Renunță', c: 'soft', f: () => this.back() }]); }
    if (need) { this.mode = 'name'; this.marks(); this.dim(true); const T = need === 'fetch' ? this.fetchable() : NAMEABLE; this.speak(need === 'fetch' ? 'Ce carte iei înapoi?' : `Ce carte ceri de la ${this.who(d.target).name}?`); for (const id of d.ids) this.cards.get(id)?.body.to({ y: this.cy + this.stageH * .2, o: 0, s: .5 }); if (!this.box.firstChild) { const g = h('<div class="picker"></div>'); for (const t of T) { const b = cardEl(t, 'button'); b.setAttribute('aria-label', NAME[t]); b.onclick = () => { d.name = t; sfx.tap(); this.box.innerHTML = ''; this.dim(false); for (const id of d.ids) this.cards.get(id)?.body.to({ y: this.cy, o: 1, s: this.ss }); this.ask(); }; g.append(b); } this.box.append(g); } return this.buttons([{ t: 'Renunță', c: 'soft', f: () => this.back() }]); }
    this.mode = null; this.draft = null; this.marks(); this.layShelf(); this.buttons(); this.post({ a: 'play', ids: d.ids, target: d.target, side: d.side, name: d.name });
  }
  tapWho(p) { if (this.mode === 'target' && this.targets().includes(p)) { this.draft.target = p; sfx.tap(); return this.ask(); } const c = this.cards.get(this.sel), o = c && this.canAct() ? this.options(c) : [], k = o[Math.min(this.optIdx, o.length - 1)]; if (k && NEEDS[k.act].includes('target') && !this.m.out.includes(p) && (k.act === 'maiia' || this.m.count[p])) return this.begin(k, { target: p }); const s = this.who(p); if (!this.view.g.wait && !this.draft) this.speak(this.m.out.includes(p) ? `${s.name} a ieșit.` : `${s.name} are ${num(this.m.count[p], 'o carte', 'cărți')}.`); }
  onSide(s) { if (this.mode === 'side') return this.pickSide(s); const c = this.cards.get(this.sel), o = c && this.canAct() ? this.options(c)[0] : null; if (o && NEEDS[o.act].includes('side')) return this.begin(o, { side: s }); this.grabJar(s); }
  pickSide(s) { if (this.mode !== 'side') return; this.draft.side = s; sfx.tap(); this.ask(); }
  grabJar(s) { if (!this.canAct()) return; this.sel = null; const b = this.lift(s); this.shelfInfo(); b.el.style.zIndex = 400; this.early = { side: s, b }; this.early.go = this.center(b); this.layHand(); this.buttons(); this.speak(''); this.fuse(0); this.post({ a: 'take', side: s }); }
  quick(t, m) { const c = this.hand().find(c => c.t === t); if (!c || !this.post(m)) return; this.away.add(c.i); c.el.style.zIndex = 330; c.body.to({ x: this.cx + 14, y: this.cy + 6, s: this.ss, r: 9 }, { k: 300 }); sfx.card(); this.buttons(); this.layHand(); }
  give(c) { if (!this.post({ a: 'gift', id: c.i })) return; this.sel = null; this.away.add(c.i); c.el.style.zIndex = 330; c.body.to({ x: this.cx, y: this.cy, s: this.ss, r: 0 }, { k: 220 }); this.buttons(); this.layHand(); }

  /* aleg o carte din mâna altuia */
  startPick() { if (this.picks) return; const w = this.view.g.wait, n = this.view.g.count[w.target], A = this.spots[w.target], L = []; for (let i = 0; i < n; i++) { const el = cardEl(), body = new Body(el, { x: A.x, y: A.y, s: .2, f: 180 }); el.style.zIndex = 340 + i; this.layer.append(el); L.push({ el, body }); } this.picks = { L }; this.dim(true); this.layPicks(); sfx.card(); }
  layPicks(now) { const L = this.picks.L, n = L.length, u = Math.min(this.cw * .8, (Math.min(this.W, 720) - this.cw - 20) / Math.max(1, n - 1)); L.forEach((c, i) => { const q = i - (n - 1) / 2, at = { x: this.cx + q * u, y: this.cy + Math.abs(q) * 2.5 - (this.picks.at === i ? 20 : 0), r: q * Math.min(3, 26 / n), s: Math.min(1, this.ss), f: 180, o: 1 }; c.px = at.x; now ? c.body.put(at) : c.body.to(at, { k: 230, wait: this.picks.shown ? 0 : i * 28 }); }); this.picks.shown = true; }
  closePicks() { if (!this.picks) return; for (const c of this.picks.L) c.body.to({ y: this.cy - 60, o: 0, s: .5 }, { k: 260 }).then(() => c.body.drop()); this.picks = null; this.dim(false); }

  /* mă uit cu lanterna */
  startPeek() { if (this.peeked) return; const w = this.view.g.wait, T = this.view.mine?.peek; if (!T) return; const n = this.jars.length, L = T.map((t, k) => { const idx = w.side === 'L' ? k : n - 1 - k, j = this.jars[idx], el = cardEl(t), body = new Body(el, { x: j ? j.x : this.cx, y: this.shelfY - this.jh * .7, s: .2, o: 0 }); el.style.zIndex = 340 + k; this.layer.append(el); return { t, k, el, body, idx }; }); this.peeked = { L, side: w.side, at: null }; this.dim(true); this.layPeek(); sfx.light(); this.peekAsk(); }
  layPeek(now) { const { L, side: s, at } = this.peeked, n = L.length, u = Math.min(this.cw * 1.1, (this.W - this.cw - 16) / Math.max(1, n - 1)); L.forEach(c => { const q = (s === 'L' ? c.k : n - 1 - c.k) - (n - 1) / 2, p = { x: this.cx + q * u, y: this.cy - (at === c.k ? 12 : 0), s: Math.min(1, this.ss) * (at === c.k ? 1.08 : 1), o: 1, r: 0 }; c.px = p.x; now ? c.body.put(p) : c.body.to(p, { k: 220, wait: this.peeked.shown ? 0 : c.k * 110 }); }); this.peeked.shown = true; }
  peekAsk() { const P = this.peeked; if (P.at === null) { this.speak(`Primele borcane din ${sideName(P.side)}. Atinge unul dacă vrei să-i lipești o etichetă pe care o văd toți.`); this.buttons([{ t: 'Gata', c: 'main', f: () => this.post({ a: 'label' }) }]); } else { this.speak('Ce scrii pe etichetă? Poți să și minți.'); this.buttons([{ t: 'Bun', c: 'pick', f: () => this.post({ a: 'label', at: P.at, k: 'bun' }) }, { t: 'Stricat', c: 'pick', f: () => this.post({ a: 'label', at: P.at, k: 'stricat' }) }, { t: 'Fără', c: 'soft', f: () => { P.at = null; this.layPeek(); this.peekAsk(); } }]); } }
  closePeek() { if (!this.peeked) return; for (const c of this.peeked.L) { const j = this.jars[c.idx]; c.body.to({ x: j ? j.x : c.body.x, y: this.shelfY - this.jh * .6, s: .15, o: 0 }, { k: 240 }).then(() => c.body.drop()); } this.peeked = null; if (!this.bad) this.dim(false); }

  /* ascund borcanul stricat */
  startHide() { const n = this.jars.length; if (this.mode !== 'hide') { this.mode = 'hide'; this.caret = Math.floor(rand(1, Math.max(1.9, n))); this.dim(true); } this.caretTo(this.caret); this.buttons([{ t: 'Ascunde-l aici', c: 'main', f: () => this.post({ a: 'hide', at: this.caret }) }, { t: 'La întâmplare', c: 'soft', f: () => { if (this.sent) return; this.caretTo(Math.floor(rand(0, n + 1))); this.post({ a: 'hide', at: this.caret }); } }]); }
  caretTo(c) { const n = this.jars.length; c = clamp(0, c, n); if (c !== this.caret) sfx.tick(c % 5); this.caret = c; this.layShelf(false, 420); this.speak(c === 0 ? 'Trage-l unde vrei. Acum e primul din stânga.' : c === n ? 'Trage-l unde vrei. Acum e primul din dreapta.' : `Trage-l unde vrei. Acum e al ${c + 1}-\u2060lea din stânga și al ${n - c + 1}-\u2060lea din dreapta.`); }

  /* ---- degetul ---- */
  pointer() {
    const R = this.root, pos = e => { const b = R.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const cardAt = (x, y) => { const L = this.hand(); if (!L.length) return null; if (y < this.handY - this.ch * .62 && !(this.sel && Math.abs(x - (this.cards.get(this.sel)?.body.x ?? -999)) < this.cw * .6 && y > this.handY - this.ch * .9)) return null; const s = this.cards.get(this.sel); if (s && !this.away.has(s.i) && Math.abs(x - s.body.x) < this.cw * .5 && this.P?.mode !== 'scrub') return s; let best = null; for (const c of L) if (x >= c.hx - this.cw * .5 && x <= c.hx + this.cw * .5) best = c; return best; };
    const shelfAt = (x, y) => y > this.shelfY - this.jh * 1.35 && y < this.shelfY + 24 && this.ends && x > this.ends[0] - 14 && x < this.ends[1] + 14 ? (x < this.W / 2 ? 'L' : 'R') : null;
    R.addEventListener('pointerdown', e => {
      if (e.button > 0 || e.target.closest('button,.final,.picker') || !this.view) return; const [x, y] = pos(e); if (!this.$('.emos').hidden) this.$('.emos').hidden = true;
      if (this.mode === 'hide' && y < this.shelfY + 40 && y > this.topY) { this.P = { mode: 'hide' }; R.setPointerCapture(e.pointerId); return this.drift(x); }
      if (this.picks && !this.sent && y > this.cy - this.ch * .7 && y < this.cy + this.ch * .7) { this.P = { mode: 'pick' }; R.setPointerCapture(e.pointerId); return this.overPick(x); }
      if (this.peeked && Math.abs(y - this.cy) < this.ch * .7) { const c = this.peeked.L.find(c => Math.abs(c.px - x) < this.cw * .55); if (c) { this.peeked.at = this.peeked.at === c.k ? null : c.k; sfx.tap(); this.layPeek(); this.peekAsk(); return; } }
      const s = shelfAt(x, y); if (s) { const c = this.cards.get(this.sel), o = c && this.canAct() ? this.options(c)[0] : null; if (this.mode === 'side' || (o && NEEDS[o.act].includes('side'))) return this.onSide(s); if (this.canAct()) { const j = s === 'L' ? this.jars[0] : this.jars[this.jars.length - 1]; this.P = { mode: 'jar', s, j, x, y }; R.setPointerCapture(e.pointerId); j?.body.to({ y: this.shelfY - 10, s: 1.1 }, { k: 500 }); } else if (!this.view.g.wait && this.amIn() && this.m.turn !== this.me) this.jars.forEach((j, i) => { if (i === 0 || i === this.jars.length - 1) j.body.push({ r: rand(-90, 90) }); }); return; }
      const c = cardAt(x, y); if (c) { this.P = { mode: 'tap', c, x, y, was: this.sel === c.i }; R.setPointerCapture(e.pointerId); if (this.sel !== c.i) this.select(c.i); } else if (this.sel && !this.draft) this.select(null);
    });
    R.addEventListener('pointermove', e => {
      const P = this.P, [x, y] = pos(e); if (!P) { if (e.pointerType !== 'mouse' || !this.view) return; const c = e.target.closest('button,.final') ? null : cardAt(x, y), k = c?.i ?? null; if (k !== (this.hov ?? null)) { this.hov = k; this.layHand(); } R.style.cursor = c || (this.canAct() && shelfAt(x, y)) ? 'pointer' : ''; return; }
      if (P.mode === 'hide') return this.drift(x); if (P.mode === 'pick') return this.overPick(x);
      if (P.mode === 'jar') { const dx = x - P.x, dy = y - P.y; P.d = Math.hypot(dx, dy); P.j?.body.put({ x: P.j.x + dx * .8, y: this.shelfY - 10 + dy * .8, s: 1.1, r: dx * .06 }); return; }
      const dx = x - P.x, dy = y - P.y; if (P.mode === 'tap' && Math.hypot(dx, dy) > 9) P.mode = -dy > Math.abs(dx) * .7 ? 'drag' : 'scrub';
      if (P.mode === 'scrub') { const c = cardAt(x, Math.max(y, this.handY)); if (c && c.i !== this.sel) { P.c = c; this.select(c.i); } if (y < this.handY - this.ch * .72) P.mode = 'drag'; }
      if (P.mode === 'drag') { const o = this.canAct() ? this.options(this.cards.get(this.sel)) : [], k = o[Math.min(this.optIdx, o.length - 1)], L = k ? k.cards : [this.cards.get(this.sel)]; if (!L[0]) return; if (!this.drag) { this.drag = { ids: new Set(L.map(c => c.i)), L, o: k }; L.forEach((c, i) => { c.el.style.zIndex = 420 - i; }); } this.drag.L.forEach((c, i) => c.body.to({ x: x + i * 16, y: y - this.ch * .28 + i * 5, r: clamp(-14, (x - (P.lx ?? x)) * 1.2, 14) + i * 5, s: 1.08 }, { k: 900 - i * 220 })); P.lx = x; this.hint(x, y); }
    });
    const up = e => {
      const P = this.P; this.P = null; if (!P) return; const [x, y] = pos(e), gone = e.type === 'pointercancel';
      if (P.mode === 'pick') { if (this.picks?.at != null && !gone) { this.post({ a: 'pick', at: this.picks.at }); sfx.tap(); } return; }
      if (P.mode === 'jar') { if (!gone && this.canAct() && (y > P.y - 60 || P.d < 12)) return this.grabJar(P.s); this.layShelf(); return; }
      if (P.mode === 'tap') { if (P.was) this.select(null); return; }
      if (P.mode === 'drag') { const D = this.drag; this.drag = null; this.hint(); if (!D) return; if (!gone && D.o && y < this.handY - this.ch * .55) { const p = this.whoAt(x, y), s = shelfAt(x, y), pre = {}; if (p && NEEDS[D.o.act].includes('target') && (D.o.act === 'maiia' || this.m.count[p])) pre.target = p; if (s && NEEDS[D.o.act].includes('side')) pre.side = s; return this.begin(D.o, pre); } if (!gone && this.mode === 'gift' && y < this.handY - this.ch * .55) return this.give(D.L[0]); const w = this.view.g.wait, t = D.L[0].t; if (!gone && w && y < this.handY - this.ch * .55) { if (w.k === 'react' && t === 'banu' && w.last !== this.me && this.amIn()) return this.quick('banu', { a: 'nope' }); if (w.k === 'react' && t === 'satul' && w.act === 'maiia' && w.target === this.me && w.how === 'go') return this.quick('satul', { a: 'refuse' }); if (w.k === 'bum' && w.who === this.me && t === 'capac') this.post({ a: 'lid' }); } this.layHand(); }
    };
    R.addEventListener('pointerup', up); R.addEventListener('pointercancel', up);
  }
  whoAt(x, y) { let b = null, d = 62; for (const p of this.opp) { if (this.m.out.includes(p)) continue; const s = this.spots[p], q = Math.hypot(s.x - x, s.y - y); if (q < d) { d = q; b = p; } } return b; }
  hint(x, y) { for (const p of this.opp) this.spots[p].el.classList.remove('over'); if (x === undefined || !this.drag?.o || !NEEDS[this.drag.o.act].includes('target')) return; const p = this.whoAt(x, y); if (p) this.spots[p].el.classList.add('over'); }
  drift(x) { const a = this.ends[0], b = this.ends[1], n = this.jars.length; this.caretTo(Math.round(clamp(0, (x - a) / (b - a), 1) * n)); }
  overPick(x) { let k = 0, d = 1e9; this.picks.L.forEach((c, i) => { const q = Math.abs(c.px - x); if (q < d) { d = q; k = i; } }); if (this.picks.at !== k) { this.picks.at = k; sfx.tick(k % 6); this.layPicks(); } }

  /* ---- final ---- */
  finale() {
    if (this.root.querySelector('.final')) return this.finalBtns(); const v = this.view, g = v.g, s = this.who(g.winner), me = g.winner === this.me; this.speak('');
    const f = h(`<div class="final"><div class="crown">${icon('crown')}</div><div class="lid">${lidSvg(s.lid)}<b>${esc(initial(s.name))}</b></div><h2>${me ? 'Ai câștigat!' : esc(s.name) + ' a câștigat!'}</h2><p>${me ? 'Toți ceilalți au sărit în aer.' : 'E singurul om rămas întreg la masă.'.replace('singurul om', s.bot ? 'singurul bot' : 'singurul')}</p><div class="btns"></div></div>`); this.root.append(f); this.finalBtns(); if (me) { sfx.win(); this.fx.confetti(); } else if (g.seats.includes(this.me)) sfx.gift();
  }
  finalBtns() { const box = this.root.querySelector('.final .btns'), v = this.view, cap = v.cap === this.me, key = cap + v.cap; if (box.dataset.k === key) return; box.dataset.k = key; box.innerHTML = ''; const add = (t, c, f) => { const b = h(`<button class="btn ${c}">${t}</button>`); b.onclick = f; box.append(b); }; if (cap) { add('Încă o partidă', 'main', () => { sfx.tap(); this.act({ a: 'start' }); }); add(this.solo ? 'Acasă' : 'Înapoi la masă', 'soft', () => this.solo ? this.leave() : this.act({ a: 'lobby' })); } else box.append(h(`<span class="wait">${esc(this.who(v.cap).name)} poate porni încă o partidă.</span>`)); }
}
