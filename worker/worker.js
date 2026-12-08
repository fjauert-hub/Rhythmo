/* Rhythmo Push – Cloudflare Worker
   Speichert die Push-Anmeldungen deiner Geräte und den Erinnerungsplan, den die App hochlädt,
   und verschickt fällige Erinnerungen per Web Push (alle 5 Minuten per Cron).

   Einrichtung (Cloudflare-Dashboard, siehe README.md):
   - KV-Namespace als Bindung mit dem Namen  KV
   - Secret  TOKEN  (beliebige lange Zeichenfolge, dieselbe trägst du in Rhythmo ein)
   - Cron-Trigger  * /5 * * * *  (ohne Leerzeichen)
   Die VAPID-Schlüssel erzeugt der Worker beim ersten Aufruf selbst und legt sie im KV ab. */

const enc = new TextEncoder();
const b64u = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; };
const concat = (...arrs) => { const n = arrs.reduce((s, a) => s + a.length, 0); const out = new Uint8Array(n); let o = 0; arrs.forEach(a => { out.set(a, o); o += a.length; }); return out; };

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (data, status) => new Response(JSON.stringify(data), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) });

/* ---------- VAPID ---------- */
async function vapid(env) {
  let v = await env.KV.get('vapid', 'json');
  if (!v) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    const raw = await crypto.subtle.exportKey('raw', kp.publicKey);
    v = { jwk, pub: b64u(raw) };
    await env.KV.put('vapid', JSON.stringify(v));
  }
  return v;
}
async function vapidHeader(v, endpoint, subject) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(header + '.' + claims));
  return 'vapid t=' + header + '.' + claims + '.' + b64u(sig) + ', k=' + v.pub;
}

/* ---------- Verschlüsselung nach RFC 8291 (aes128gcm) ---------- */
async function hkdf(salt, ikm, info, bits) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bits));
}
async function encryptPayload(sub, text, fixed) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = fixed ? fixed.keyPair : await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 256);
  const salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 128);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 96);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plain = concat(enc.encode(text), new Uint8Array([2]));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain));
  const rs = new Uint8Array([0, 0, 16, 0]);   /* Datensatzgröße 4096 */
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

async function sendPush(env, v, subject, sub, msg) {
  const body = await encryptPayload(sub, JSON.stringify(msg));
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(v, sub.endpoint, subject),
      'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      TTL: '14400', Urgency: 'normal', Topic: (msg.tag || 'rhythmo').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)
    },
    body
  });
  return res.status;
}

/* ---------- Daten im KV ---------- */
const getSubs = async env => (await env.KV.get('subs', 'json')) || {};
const getPlan = async env => (await env.KV.get('plan', 'json')) || { items: [], updated: 0 };
const subjectOf = async env => env.CONTACT || (await env.KV.get('subject')) || 'mailto:rhythmo@example.invalid';

async function sendAll(env, msg) {
  const subs = await getSubs(env), v = await vapid(env), subject = await subjectOf(env);
  const out = {}; let gone = false;
  for (const id of Object.keys(subs)) {
    try {
      const st = await sendPush(env, v, subject, subs[id].sub, msg);
      out[id] = st;
      if (st === 404 || st === 410) { delete subs[id]; gone = true; }
    } catch (e) { out[id] = 'Fehler: ' + e.message; }
  }
  if (gone) await env.KV.put('subs', JSON.stringify(subs));
  return out;
}

/* Cron: fällige Erinnerungen verschicken (bis 45 Minuten Verspätung, ältere verfallen) */
async function tick(env) {
  const plan = await getPlan(env), now = Date.now();
  const due = plan.items.filter(x => x.t <= now);
  if (!due.length) {
    if (now - (plan.tick || 0) > 30 * 60000) { plan.tick = now; await env.KV.put('plan', JSON.stringify(plan)); }
    return;
  }
  const fresh = due.filter(x => now - x.t < 45 * 60000);
  /* gleiche Uhrzeit → zu einer Mitteilung zusammenfassen ist nicht nötig, jede hat ihr eigenes Tag */
  for (const m of fresh) await sendAll(env, { title: m.title, body: m.body, url: m.url, tag: m.tag });
  plan.items = plan.items.filter(x => x.t > now);
  plan.tick = now; plan.sent = (plan.sent || 0) + fresh.length;
  await env.KV.put('plan', JSON.stringify(plan));
}

function authed(req, env) {
  const h = req.headers.get('Authorization') || '';
  const tok = h.replace(/^Bearer\s+/i, '');
  if (!env.TOKEN || tok.length !== env.TOKEN.length) return false;
  let d = 0; for (let i = 0; i < tok.length; i++) d |= tok.charCodeAt(i) ^ env.TOKEN.charCodeAt(i);
  return d === 0;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url), path = url.pathname.replace(/\/+$/, '') || '/';
    if (!env.KV) return json({ error: 'KV-Bindung „KV“ fehlt' }, 500);
    if (!env.TOKEN) return json({ error: 'Secret „TOKEN“ fehlt' }, 500);
    if (path === '/') return json({ ok: true, name: 'Rhythmo Push' });
    if (!authed(req, env)) return json({ error: 'Token falsch' }, 401);
    if (!(await env.KV.get('subject'))) await env.KV.put('subject', 'https://' + url.host);

    if (path === '/vapid' && req.method === 'GET') return json({ publicKey: (await vapid(env)).pub });

    if (path === '/status' && req.method === 'GET') {
      const subs = await getSubs(env), plan = await getPlan(env);
      return json({ devices: Object.keys(subs).map(id => ({ id, name: subs[id].name, since: subs[id].since })),
        planned: plan.items.length, next: plan.items.length ? Math.min(...plan.items.map(x => x.t)) : null,
        updated: plan.updated, lastTick: plan.tick || null, sent: plan.sent || 0 });
    }
    if (path === '/subscribe' && req.method === 'POST') {
      const b = await req.json();
      if (!b || !b.id || !b.sub || !b.sub.endpoint || !b.sub.keys) return json({ error: 'Anmeldung unvollständig' }, 400);
      const subs = await getSubs(env);
      subs[b.id] = { sub: b.sub, name: String(b.name || 'Gerät').slice(0, 40), since: Date.now() };
      await env.KV.put('subs', JSON.stringify(subs));
      return json({ ok: true, devices: Object.keys(subs).length });
    }
    if (path === '/subscribe' && req.method === 'DELETE') {
      const subs = await getSubs(env), id = url.searchParams.get('id');
      if (subs[id]) { delete subs[id]; await env.KV.put('subs', JSON.stringify(subs)); }
      return json({ ok: true });
    }
    if (path === '/plan' && req.method === 'PUT') {
      const b = await req.json();
      const now = Date.now();
      const items = (Array.isArray(b.items) ? b.items : []).filter(x => x && x.t > now - 60000 && x.t < now + 8 * 86400000).slice(0, 60)
        .map(x => ({ t: +x.t, title: String(x.title || '').slice(0, 80), body: String(x.body || '').slice(0, 300), url: String(x.url || './'), tag: String(x.tag || '') }));
      const old = await getPlan(env);
      await env.KV.put('plan', JSON.stringify({ items, updated: now, tick: old.tick, sent: old.sent }));
      return json({ ok: true, planned: items.length });
    }
    if (path === '/test' && req.method === 'POST') {
      const res = await sendAll(env, { title: 'Rhythmo', body: 'Erinnerungen funktionieren. 👍', url: './#today', tag: 'test' });
      return json({ ok: true, results: res });
    }
    return json({ error: 'Unbekannter Pfad' }, 404);
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(tick(env)); }
};

export { encryptPayload, vapidHeader };   /* für Tests */
