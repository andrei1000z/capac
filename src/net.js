/* Legătura dintre jucători. Site-ul e static, deci mesajele trec prin servere publice MQTT.
   Le folosim pe toate deodată: dacă unul cade sau rețeaua îl blochează, jocul nu simte. Ultimul merge pe 443,
   portul obișnuit al site-urilor, pentru Wi-Fi-uri de școală sau de birou. Tot ce pleacă e criptat cu codul mesei. */

export const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', { url: 'wss://public.cloud.shiftr.io:443/mqtt', user: 'public', pass: 'public' }]; /* contul public, anunțat chiar de shiftr.io */
const enc = new TextEncoder(), dec = new TextDecoder();
export const rid = (n = 10) => { const a = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => a[x % a.length]).join(''); };
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

function packet(type, ...parts) {
  let n = parts.reduce((k, p) => k + p.length, 0); const head = [type]; let left = n;
  do { let x = left % 128; left = Math.floor(left / 128); head.push(left ? x | 128 : x); } while (left);
  const out = new Uint8Array(head.length + n); out.set(head); let at = head.length; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/* Un singur server: atât MQTT cât ne trebuie (conectare, abonare, publicare, ping). */
class Broker {
  constructor(at, topic, onData, onState) { Object.assign(this, { url: at.url || at, user: at.user, pass: at.pass, topic, onData, onState, up: false, tries: 0, dead: false }); this.open(); }
  open() {
    if (this.dead) return; let w; this.buf = new Uint8Array(0);
    try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return this.retry(); }
    w.binaryType = 'arraybuffer'; this.last = Date.now(); const give = setTimeout(() => w.close(), 9000);
    w.onopen = () => w.send(packet(0x10, str('MQTT'), [4, this.user ? 0xC2 : 2, 0, 30], str('capac' + rid(12)), this.user ? [...str(this.user), ...str(this.pass)] : []));
    w.onmessage = e => { this.last = Date.now(); this.feed(new Uint8Array(e.data), () => { clearTimeout(give); this.tries = 0; }); };
    w.onclose = w.onerror = () => { clearTimeout(give); if (this.w !== w) return; this.w = null; this.set(false); this.retry(); };
  }
  retry() { clearTimeout(this.rt); if (!this.dead) this.rt = setTimeout(() => this.open(), Math.min(12000, 700 * 2 ** this.tries++) * (.7 + Math.random() * .6)); }
  wake() { if (!this.w && !this.dead) { clearTimeout(this.rt); this.tries = 0; this.open(); } else if (this.up && Date.now() - this.last > 35000) this.w.close(); }
  set(up) { if (this.up !== up) { this.up = up; this.onState(); } }
  ping() { if (!this.w || this.w.readyState !== 1) return; if (Date.now() - this.last > 40000) return this.w.close(); this.w.send(packet(0xC0)); }
  send(payload) { if (this.up && this.w.readyState === 1) { this.w.send(packet(0x30, str(this.topic), payload)); return true; } return false; }
  feed(chunk, ready) {
    let b = this.buf; if (b.length) { const j = new Uint8Array(b.length + chunk.length); j.set(b); j.set(chunk, b.length); b = j; } else b = chunk;
    for (;;) {
      if (b.length < 2) break; let n = 0, k = 1, m = 1, x, whole = true;
      do { if (k >= b.length) { whole = false; break; } x = b[k++]; n += (x & 127) * m; m *= 128; } while (x & 128);
      if (!whole || b.length < k + n) break;
      const type = b[0] >> 4, body = b.subarray(k, k + n); b = b.subarray(k + n);
      if (type === 2) { if (body[1] === 0) this.w.send(packet(0x82, [0, 1], str(this.topic), [0])); else this.w.close(); }
      else if (type === 9) { ready(); this.set(true); }
      else if (type === 3) { const L = body[0] * 256 + body[1]; this.onData(body.slice(2 + L)); }
    }
    this.buf = b.slice();
  }
  close() { this.dead = true; clearTimeout(this.rt); this.up = false; try { if (this.w?.readyState === 1) this.w.send(packet(0xE0)); this.w?.close(); } catch { } this.w = null; }
}

const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/* Cheile mesei. Codul nu apare nicăieri în clar, nici în numele canalului. */
export async function keys(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode('capac/' + code), 'PBKDF2', false, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('borcane pe raft'), iterations: 40000 }, base, 512));
  const aes = r => crypto.subtle.importKey('raw', r, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const main = await aes(raw.slice(0, 16)), sub = new Map();
  const seal = async (k, bytes) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; };
  const open = async (k, u) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k, u.slice(12)));
  const keyFor = who => { if (!sub.has(who)) sub.set(who, crypto.subtle.digest('SHA-256', new Uint8Array([...raw.slice(16, 48), ...enc.encode(who)])).then(d => aes(new Uint8Array(d).slice(0, 16)))); return sub.get(who); };
  return {
    topic: 'capac1/' + [...raw.slice(48, 60)].map(x => x.toString(16).padStart(2, '0')).join(''),
    seal: o => seal(main, enc.encode(JSON.stringify(o))), open: async u => JSON.parse(dec.decode(await open(main, u))),
    sealFor: async (who, o) => b64(await seal(await keyFor(who), enc.encode(JSON.stringify(o)))),
    openFor: async (who, s) => JSON.parse(dec.decode(await open(await keyFor(who), un64(s))))
  };
}

export async function channel(code, me, onMsg, onLink, brokers = BROKERS) {
  const k = await keys(code), seen = new Set(), order = []; let n = 0, closed = false, deaf = false, inQ = Promise.resolve(), outQ = Promise.resolve();
  const ch = {
    k, echo: 0, up: 0,
    /* Trimite prin toate serverele; la primire, copiile se aruncă. */
    send(o) { const msg = { ...o, f: me, i: me + '.' + rid(4) + (n++).toString(36) }; outQ = outQ.then(async () => { const u = await k.seal(msg); if (!closed) for (const b of all) b.send(u); }).catch(() => { }); return outQ; },
    wake() { all.forEach(b => b.wake()); },
    close() { deaf = true; clearInterval(beat); outQ.then(() => { closed = true; setTimeout(() => all.forEach(b => b.close()), 150); }); }
  };
  const data = u => {
    inQ = inQ.then(async () => {
      if (deaf) return; let m; try { m = await k.open(u); } catch { return; }
      if (seen.has(m.i)) return; seen.add(m.i); order.push(m.i); if (order.length > 800) seen.delete(order.shift());
      if (m.f === me) { ch.echo = Date.now(); return; }
      onMsg(m);
    }).catch(e => console.error(e));
  };
  const all = brokers.map(u => new Broker(u, k.topic, data, () => { const up = all.filter(b => b.up).length; if (up !== ch.up) { ch.up = up; if (!deaf) onLink(up); } }));
  const beat = setInterval(() => all.forEach(b => b.ping()), 15000);
  return ch;
}
