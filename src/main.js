/* Pornire: acasă, masa de așteptare, partida. */
import { sprite, lidSvg, icon, colors } from './art.js';
import { Table, h, esc, initial, cardEl, face } from './table.js';
import { Room, LETTERS, SHOW, newCode } from './room.js';
import { TIME } from './engine.js';
import { rid } from './net.js';
import { Fx, sleep, calm, setPace } from './motion.js';
import { NAME, WHAT, COMBO, num } from './text.js';
import { sfx } from './sound.js';
import { encode } from 'uqr';

document.body.insertAdjacentHTML('afterbegin', sprite());
const $ = (q, r = document) => r.querySelector(q), app = $('#app');
const store = { get(k) { try { return JSON.parse(localStorage.getItem('capac:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('capac:' + k, JSON.stringify(v)); } catch { } } };
const me = { name: '', lid: Math.floor(Math.random() * 8), ...store.get('eu') }; const keep = () => store.set('eu', me);
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), PROBE = LOCAL ? new URLSearchParams(location.search).get('mqtt') : null; /* doar la probe, pe calculatorul meu */
const DAY = 864e5; let room = null, table = null, solo = false, code = null, mode = 'home', joining = false, lastTurn = null, wake = null;

app.innerHTML = `
<header><button class="ib" id="out" hidden aria-label="Ieși de la masă">${icon('back')}</button><span id="net" hidden>N-am legătură, reîncerc…</span><i></i><button class="ib" id="snd" aria-label="Sunet">${icon(sfx.on ? 'sound' : 'mute')}</button><button class="ib" id="how" aria-label="Cum se joacă">${icon('help')}</button></header>
<main id="home"><h1 class="rack" aria-label="Capac"></h1><p id="lead"></p>
  <form id="start" autocomplete="off"><label class="me"><button type="button" class="lid" id="mylid" aria-label="Schimbă-ți capacul"></button><input id="name" maxlength="14" placeholder="Cum te cheamă?" aria-label="Numele tău" enterkeyhint="go"></label>
    <button class="btn main" id="go"></button><div class="row"><button type="button" class="btn soft" id="nou">Masă nouă</button><button type="button" class="btn soft" id="bots">Joacă singur, cu boți</button></div>
    <div class="lnks"><button type="button" class="lnk" id="code">Am un cod</button><button type="button" class="lnk" id="how2">Cum se joacă</button></div></form>
  <form id="typed" autocomplete="off" hidden><input id="cin" maxlength="5" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Codul mesei"><button class="btn main" id="cgo" disabled>Intră la masă</button><button type="button" class="lnk" id="cback">Înapoi</button></form>
  <section id="lobby" hidden><div class="row"><button class="btn main" id="share">Trimite linkul</button><button class="btn soft sq" id="qr" aria-label="Arată codul QR">${icon('qr')}</button></div><div class="seats"></div><button class="btn main" id="begin">Începe</button><p id="hint"></p></section></main>
<main id="table" hidden></main><canvas id="hfx"></canvas><div id="toast" role="status"></div>
<dialog id="rules"></dialog><dialog id="leave"><h2>Ieși de la masă?</h2><p id="lvt"></p><div class="row"><button class="btn soft" value="0">Rămân</button><button class="btn red" value="1">Ies</button></div></dialog><dialog id="qrd"></dialog>`;

/* ---- cele cinci cărți: titlul, codul mesei, și locul unde scrii codul ---- */
const rack = $('.rack'), slots = [], LET = 'CAPAC', INSIDE = ['costel', 'gogu', 'nuti', 'marcel', 'maiia', 'satul'];
for (let i = 0; i < 5; i++) { const el = h('<button class="hc" type="button" tabindex="-1"><span class="fl"><span class="lt"><b></b></span><span class="ar" aria-hidden="true"></span></span></button>'); el.onclick = () => flip(i); $('.ar', el).append(cardEl('costel')); rack.append(el); slots.push(el); }
const hfx = new Fx($('#hfx')); const fit = () => hfx.size(innerWidth, innerHeight); fit(); addEventListener('resize', fit);
const POP = 'cubic-bezier(.3,1.6,.5,1)';
function letters(t, caret = -1) { slots.forEach((j, i) => { const b = $('.lt b', j), c = t[i] || ''; j.classList.toggle('caret', i === caret); if (b.textContent === c) return; if (calm() || !b.textContent) { b.textContent = c; if (c && !calm()) b.animate([{ transform: 'scale(.4)' }, { transform: 'none' }], { duration: 170, easing: POP }); return; } b.animate([{ transform: 'none' }, { transform: 'scaleY(0)' }], { duration: 130, delay: i * 55, fill: 'both' }).onfinish = () => { b.textContent = c; b.getAnimations().forEach(a => a.cancel()); b.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 190, easing: POP }); }; }); }
async function flip(i) {
  const j = slots[i]; if (j.busy || mode === 'typed') return; j.busy = true; const fl = $('.fl', j), bad = Math.random() < .2, turn = (a, b, d) => fl.animate([{ transform: `rotateY(${a}deg)` }, { transform: `translateY(-14%) rotateY(${(a + b) / 2}deg)` }, { transform: `rotateY(${b}deg)` }], { duration: d, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }).finished;
  face($('.card', j), bad ? 'bum' : INSIDE[(i + Math.floor(Math.random() * INSIDE.length)) % INSIDE.length]); sfx.card(); await turn(0, 180, 420);
  if (bad) { sfx.bad(); j.animate([0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ transform: `rotate(${k % 2 ? 4 : -4}deg)` })).concat({ transform: 'none' }), { duration: 520 }); await sleep(520); const r = j.getBoundingClientRect(); sfx.boom(); hfx.boom(r.left + r.width / 2, r.top + r.height / 2, .8); fl.style.opacity = 0; await sleep(900); fl.style.opacity = ''; sfx.pop(); } else { sfx.pop(); await sleep(900); sfx.card(); }
  await turn(180, 360, 420); fl.getAnimations().forEach(a => a.cancel()); j.busy = false;
}

/* ---- ecranele ---- */
const LEAD = { home: 'Trageți pe rând câte o carte. Cine trage bomba și n-are capac sare în aer.', typed: 'Scrie codul de pe cărțile celui care te-a chemat.', join: 'Te-a chemat cineva la masă. Spune cum te cheamă și intră.' };
/* masa la care am jucat ultima oară cu cineva: rămâne aceeași, nu mai trebuie trimis alt link */
const last = () => { const u = store.get('ultima'); return u && u.cu?.length && Date.now() - u.at < 90 * DAY ? u : null; };
const names = L => L.length < 3 ? L.join(' și ') : `${L[0]} și încă ${L.length - 1}`;
function screen(m) {
  mode = m; document.body.dataset.m = m; const t = m === 'table', u = m === 'home' && last(); $('#home').hidden = t; $('#table').hidden = !t; $('#start').hidden = !(m === 'home' || m === 'join'); $('#typed').hidden = m !== 'typed'; $('#lobby').hidden = m !== 'lobby'; $('#out').hidden = m === 'home' || m === 'typed' || m === 'join';
  $('#start .row').hidden = m === 'join'; $('#nou').hidden = !u; $('#bots').textContent = u ? 'Cu boți' : 'Joacă singur, cu boți'; $('#code').textContent = m === 'join' ? 'Înapoi' : 'Am un cod'; $('#go').textContent = m === 'join' ? 'Intră la masă' : u ? `Joacă cu ${names(u.cu)}` : 'Joacă cu prietenii'; if (LEAD[m]) $('#lead').textContent = LEAD[m]; if (m === 'home') letters(LET);
}
const drawLid = () => { $('#mylid').innerHTML = lidSvg(me.lid) + `<b>${esc(initial(me.name.trim()))}</b>`; };
const nameIn = $('#name'); nameIn.value = me.name; drawLid();
nameIn.oninput = () => { me.name = nameIn.value.replace(/[<>]/g, '').trimStart(); drawLid(); keep(); }; $('#mylid').onclick = e => { e.preventDefault(); me.lid = (me.lid + 1) % 8; drawLid(); keep(); sfx.glass(1 + me.lid * .05); $('#mylid').animate([{ transform: 'rotate(-120deg)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' }); };
const named = () => { if (me.name.trim()) return true; nameIn.focus(); $('.me').animate([-7, 7, -5, 5, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 300 }); return false; };
$('#start').onsubmit = e => { e.preventDefault(); if (!named()) return; nameIn.blur(); if (mode === 'join') return enter(code); const u = last(); u ? enter(u.c, { made: u.made }) : enter(newCode(), { made: true, isNew: true }); };
$('#nou').onclick = () => { if (named()) enter(newCode(), { made: true, isNew: true }); };
$('#bots').onclick = () => alone(); $('#code').onclick = () => { if (mode === 'join') { history.replaceState(null, '', location.pathname + location.search); code = null; return screen('home'); } screen('typed'); cin.value = ''; typed(); cin.focus(); };
const cin = $('#cin'), typed = () => { const v = [...cin.value.toUpperCase()].filter(c => LETTERS.includes(c)).join('').slice(0, 5); if (cin.value !== v) cin.value = v; letters(v, v.length < 5 ? v.length : -1); $('#cgo').disabled = v.length < 5; if (v.length) sfx.tick(v.length); }; cin.oninput = typed; rack.addEventListener('pointerup', () => { if (mode === 'typed') cin.focus(); });
$('#typed').onsubmit = e => { e.preventDefault(); if (cin.value.length < 5) return; code = cin.value; cin.blur(); if (me.name.trim()) enter(code); else { screen('join'); nameIn.focus(); } }; $('#cback').onclick = () => screen('home');
$('#snd').onclick = () => { $('#snd').innerHTML = icon(sfx.toggle() ? 'sound' : 'mute'); }; $('#how').onclick = $('#how2').onclick = () => rules();
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }

/* ---- cine sunt la masa asta: același și după refresh sau a doua zi, altul dacă deschid două file ---- */
const held = new Set(), lock = id => new Promise(ok => { if (held.has(id) || !navigator.locks) return ok(true); navigator.locks.request('capac-' + id, { ifAvailable: true }, l => { if (l) held.add(id); ok(!!l); return l ? new Promise(() => { }) : undefined; }).catch(() => ok(true)); });
async function identity(c) { const old = store.get('masa2:' + c), good = old && Date.now() - old.at < 90 * DAY; let id = null; try { id = sessionStorage.getItem('capac:' + c); } catch { } id = id || (good ? old.id : null); if (id && !(await lock(id))) id = null; if (!id) { id = rid(10); await lock(id); } try { sessionStorage.setItem('capac:' + c, id); } catch { } return { id, old: good && old.id === id ? old : null }; }

async function enter(c, { made = false, isNew = false } = {}) {
  if (room || joining) return; joining = true; code = c; solo = false; const who = await identity(c), u = store.get('ultima'); made = made || !!who.old?.made; const known = !!who.old || u?.c === c; let resume = false; try { resume = sessionStorage.getItem('capac:in') === c; sessionStorage.setItem('capac:in', c); } catch { } joining = false;
  try { for (const k of Object.keys(localStorage)) if (/^capac:masa/.test(k) && !k.endsWith(c) && (k.startsWith('capac:masa:') || Date.now() - (JSON.parse(localStorage[k]).at || 0) > 90 * DAY)) localStorage.removeItem(k); } catch { }
  if (location.hash !== '#' + c) history.pushState({ in: 1 }, '', '#' + c); else history.replaceState({ in: 1 }, '', '#' + c);
  screen('lobby'); letters(c); $('.seats').innerHTML = ''; $('#begin').hidden = true; $('#hint').textContent = isNew ? 'Pregătesc masa…' : 'Caut masa…'; $('#lead').textContent = 'Codul mesei e pe cărți.';
  room = new Room({ code: c, made, isNew, known, resume, me: { ...me, name: me.name.trim(), id: who.id }, brokers: PROBE ? PROBE.split(',') : undefined, save: o => store.set('masa2:' + c, { ...o, made }), load: () => who.old, onView, onEmo, onErr, onLink, onGone: t => { leave(); toast(t); } }); room.madeIt = made; const r = room; onLink(0); room.open().catch(e => { console.error(e); if (room === r) { onErr('Nu pot deschide masa. Mai încearcă.'); leave(); } });
}
function alone() { if (room) return; solo = true; code = null; if (location.hash !== '#singur') history.pushState({ in: 1 }, '', '#singur'); room = new Room({ code: null, made: true, bots: 3, me: { ...me, name: me.name.trim() || 'Tu', id: 'eu' }, onView, onEmo, onErr }); room.open(); room.act({ a: 'start' }); }
function leave(back = true) { if (!room) return; const r = room; room = null; r.close(); try { sessionStorage.removeItem('capac:in'); } catch { } table?.destroy(); table = null; lastTurn = null; wake?.release?.().catch(() => { }); wake = null; document.title = 'Capac'; $('#net').hidden = true; screen('home'); if (back) history.replaceState(null, '', location.pathname + location.search); }
const playing = () => room?.view?.g?.phase === 'play' && room.view.g.seats.includes(room.view.me) && !room.view.g.out.includes(room.view.me);
function askLeave() { if (!room) return; if (!playing()) return leave(); const d = $('#leave'); $('#lvt').textContent = solo ? 'Partida se termină aici.' : 'Un bot joacă mai departe cu mâna ta. Te poți întoarce cu același link.'; d.showModal(); }
$('#out').onclick = () => askLeave(); $('#leave').onclick = e => { const v = e.target.value; if (v === '1') { $('#leave').close(); leave(); } else if (v === '0' || e.target.id === 'leave') $('#leave').close(); };
addEventListener('popstate', () => { const c = hashCode(); if (room && !(c && c === code) && !(solo && location.hash === '#singur')) { if (playing()) { history.pushState({ in: 1 }, '', '#' + (code || 'singur')); askLeave(); } else leave(false); } else if (!room && c) invited(c); else if (!room) screen('home'); });
const hashCode = () => { const c = location.hash.slice(1).toUpperCase(); return c.length === 5 && [...c].every(x => LETTERS.includes(x)) ? c : null; };
function invited(c) { code = c; letters(c); if (me.name.trim()) enter(c); else screen('join'); }

/* ---- ce vine de la masă ---- */
let linkT; const onLink = up => { clearTimeout(linkT); if (up) $('#net').hidden = true; else linkT = setTimeout(() => { if (room && !room.ch?.up) $('#net').hidden = false; }, 4500); };
const onErr = t => { if (mode === 'table' && table) table.fail(t); else toast(t); }, onEmo = (id, k) => { if (mode === 'table') table?.bubble(id, k, true); };
function onView(v) {
  if (!room) return; if (!solo) { const cu = v.seats.filter(s => !s.bot && s.id !== v.me).map(s => s.name); if (cu.length) { const u = store.get('ultima'); if (!u || u.c !== code || u.cu.join() !== cu.join() || Date.now() - u.at > 6e4) store.set('ultima', { c: code, cu, made: !!room.madeIt, at: Date.now() }); } }
  if (v.g) { if (mode !== 'table') { screen('table'); keepAwake(); } if (!table) table = new Table($('#table'), { solo, act: m => room?.act(m), emo: k => room?.emo(k), leave: () => leave(), again: () => { leave(); alone(); } }); table.update(v); const t = v.g.phase === 'play' && v.g.turn === v.me; if (t !== lastTurn) { lastTurn = t; document.title = t ? 'E rândul tău! Capac' : 'Capac'; } return; }
  if (solo) return; if (table) { table.destroy(); table = null; } if (mode !== 'lobby') { screen('lobby'); letters(code); $('#lead').textContent = 'Codul mesei e pe cărți.'; } lobby(v);
}
function lobby(v) {
  const cap = v.cap === v.me, box = $('.seats'), n = v.seats.length, have = new Map([...box.children].map(e => [e.dataset.k, e])), keepK = new Set(); let at = 0;
  const put = (k, html, sig, f) => { keepK.add(k); let e = have.get(k); if (!e || e.dataset.s !== sig) { const q = h(html), nou = !e; q.dataset.k = k; q.dataset.s = sig; if (e) e.replaceWith(q); else box.append(q); if (nou && !calm()) q.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 330, easing: 'cubic-bezier(.3,1.5,.5,1)' }); e = q; } e.onclick = f; if (box.children[at] !== e) box.insertBefore(e, box.children[at] || null); at++; };
  for (const s of v.seats) { const rm = cap && s.id !== v.me; put(s.id, `<button class="seat ${s.on ? '' : 'off'}" ${rm ? '' : 'tabindex="-1"'}><span class="lid">${lidSvg(s.lid)}<b>${esc(initial(s.name))}</b>${rm ? `<i>${icon('close')}</i>` : ''}</span><span class="nm">${esc(s.name)}</span>${s.wins ? `<span class="wn">${icon('crown')}${s.wins}</span>` : ''}</button>`, [s.name, s.lid, s.on, s.wins, rm].join('|'), e => { if (rm && e.target.closest('i')) { sfx.tap(); room.act({ a: 'kick', id: s.id }); } }); }
  if (cap && n < 8) put('+', `<button class="seat add"><span class="lid">${icon('plus')}</span><span class="nm">Pune un bot</span></button>`, '+', () => { sfx.pop(); room.act({ a: 'bot' }); });
  for (const [k, e] of have) if (!keepK.has(k)) e.remove();
  $('#begin').hidden = !cap; $('#begin').disabled = n < 2; $('#share').className = 'btn ' + (cap && n > 1 ? 'soft' : 'main'); const u = last(), miss = n < 2 && u?.c === code ? names(u.cu) : ''; $('#hint').textContent = cap ? (miss ? `Aștept pe ${miss}. Trebuie doar să deschidă jocul.` : n < 2 ? 'Mai trebuie măcar un jucător.' : `${num(n, 'Un jucător', 'jucători')} la masă.`) : `${v.seats.find(s => s.id === v.cap)?.name || 'Cineva'} pornește partida când sunteți toți.`;
}
$('#begin').onclick = () => { sfx.pop(); room?.act({ a: 'start' }); };
const link = () => location.origin + location.pathname + '#' + code;
$('#share').onclick = async () => { const d = { title: 'Capac', text: `Hai la Capac, masa ${code}:`, url: link() }; if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(link()); toast('Link copiat. Trimite-l prietenilor.'); } catch { toast(link()); } };
$('#qr').onclick = () => { const q = encode(link(), { ecc: 'M', border: 0 }), d = $('#qrd'); let p = ''; q.data.forEach((r, y) => r.forEach((on, x) => { if (on) p += `M${x} ${y}h1v1h-1z`; })); d.innerHTML = `<svg viewBox="-2 -2 ${q.size + 4} ${q.size + 4}" role="img" aria-label="Cod QR pentru masa ${code}"><rect x="-2" y="-2" width="${q.size + 4}" height="${q.size + 4}" rx="2" fill="#fffbef"/><path d="${p}" fill="#14301f"/></svg><p>Îndreaptă camera telefonului spre cod și intri la masă.</p><button class="btn main">Gata</button>`; d.onclick = e => { if (e.target === d || e.target.closest('.btn')) d.close(); }; d.showModal(); };
async function keepAwake() { try { if (!wake && room && document.visibilityState === 'visible') { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); } } catch { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { room?.wake(); if (mode === 'table') keepAwake(); } }); addEventListener('online', () => room?.wake()); addEventListener('pageshow', e => { if (e.persisted) room?.wake(); });

/* ---- regulile ---- */
function rules() {
  const d = $('#rules'), art = t => `<svg viewBox="16 70 168 200"><use href="#c-${t}" width="200" height="280"/></svg>`, card = t => `<li><span class="mini" style="background:${colors(t)[0]}">${art(t)}</span><div><b>${NAME[t]}</b><p>${WHAT[t]}</p></div></li>`;
  d.innerHTML = `<div class="sheet"><button class="ib x" aria-label="Închide">${icon('close')}</button><h2>Cum se joacă</h2>
  <p>La rândul tău joci câte cărți vrei, sau niciuna. La final tragi o carte din teanc și urmează celălalt.</p>
  <p>În teanc sunt și bombe, cu una mai puține decât jucătorii. Dacă tragi o bombă și n-ai capac, sari în aer și ieși din joc. Dacă ai, pui capacul pe ea și o bagi la loc în teanc, unde vrei, fără să vadă ceilalți.</p>
  <p>Fiecare începe cu șase cărți și un capac. Cine rămâne ultimul câștigă.</p>
  <ul>${['capac', 'maiia', 'satul', 'lanterna', 'cutremur', 'ziua', 'banu'].map(card).join('')}</ul>
  <h3>Murăturile</h3><p>Una singură nu face nimic, dar împreună da:</p><div class="four">${['costel', 'gogu', 'nuti', 'marcel'].map(t => `<span class="mini" style="background:${colors(t)[0]}">${art(t)}<b>${NAME[t]}</b></span>`).join('')}</div>
  <dl><dt>Doi la fel</dt><dd>${COMBO.doi}</dd><dt>Trei la fel</dt><dd>${COMBO.trei}</dd><dt>Toți patru</dt><dd>${COMBO.patru}</dd></dl>
  <p class="nb">Dacă ești la prima din două ture și joci și tu „Mai ia, mamă!”, turele rămase se adună la următorul.</p><button class="btn main">Am înțeles</button></div>`;
  d.onclick = e => { if (e.target === d || e.target.closest('.x,.btn')) d.close(); }; d.showModal(); d.firstChild.scrollTop = 0;
}

const c0 = hashCode(); if (c0) invited(c0); else { if (location.hash) history.replaceState(null, '', location.pathname + location.search); screen('home'); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
if (LOCAL) { /* unelte de probă, doar pe calculatorul meu */
  window.__capac = { get room() { return room; }, get table() { return table; } }; const k = +new URLSearchParams(location.search).get('iute'); if (k) { setPace(k); for (const o of [TIME, SHOW]) for (const q in o) o[q] /= k; }
}
