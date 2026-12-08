'use strict';
/* Rhythmo – Erinnerungen per Web Push über den eigenen Cloudflare Worker (worker/worker.js).
   Die App lädt nach jeder Änderung den Erinnerungsplan der nächsten 7 Tage hoch; der Worker verschickt ihn. */
const Push = (() => {
  const DEV_KEY = 'rh.pushdev';
  const state = { busy: false, error: '', last: 0 };
  let timer = null;
  function dev() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DEV_KEY) || 'null'); } catch (e) { d = null; }
    if (!d) { d = { id: uid('dev'), on: false }; save(d); }
    return d;
  }
  function save(d) { try { localStorage.setItem(DEV_KEY, JSON.stringify(d)); } catch (e) { /* privat */ } }
  const cfg = () => S.meta.push || { url: '', token: '' };
  const configured = () => { const c = cfg(); return !!(c.url && c.token); };
  const base = () => cfg().url.trim().replace(/\/+$/, '');
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  async function call(method, path, body, c) {
    c = c || cfg();
    const res = await fetch(c.url.trim().replace(/\/+$/, '') + path, {
      method, cache: 'no-store',
      headers: Object.assign({ Authorization: 'Bearer ' + c.token.trim() }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    let j = null; try { j = await res.json(); } catch (e) { /* leer */ }
    if (!res.ok) throw new Error((j && j.error) || ('Worker-Fehler ' + res.status));
    return j;
  }
  const keyBytes = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, ch => ch.charCodeAt(0)); };
  const devName = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) || isIOS() ? 'iPad' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Gerät';

  async function test(url, token) { return call('GET', '/status', null, { url, token }); }
  /* Mitteilungen auf diesem Gerät erlauben – muss direkt aus einem Tippen heraus aufgerufen werden */
  async function enable() {
    if (!supported()) throw new Error(isIOS() && !standalone() ? 'Erst über „Teilen → Zum Home-Bildschirm“ installieren und die App von dort öffnen.' : 'Dieser Browser unterstützt keine Push-Mitteilungen.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Mitteilungen wurden nicht erlaubt. Ändern: Einstellungen → Mitteilungen → Rhythmo.');
    const { publicKey } = await call('GET', '/vapid');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      const k = sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
      const want = keyBytes(publicKey);
      if (k && (k.length !== want.length || k.some((x, i) => x !== want[i]))) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    const d = dev();
    await call('POST', '/subscribe', { id: d.id, name: devName(), sub: sub.toJSON() });
    d.on = true; save(d);
    await upload();
  }
  async function disable() {
    const d = dev();
    try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { /* egal */ }
    if (configured()) { try { await call('DELETE', '/subscribe?id=' + encodeURIComponent(d.id)); } catch (e) { /* offline */ } }
    d.on = false; save(d);
  }
  async function sendTest() { return call('POST', '/test', {}); }
  async function status() { return call('GET', '/status'); }

  /* Plan hochladen – von jedem Gerät aus, damit Erledigtes überall die Erinnerungen aktualisiert */
  async function upload() {
    if (!configured()) return;
    state.busy = true;
    try {
      await call('PUT', '/plan', { items: buildSchedule() });
      state.error = ''; state.last = Date.now();
    } catch (e) { state.error = (e && e.message === 'Failed to fetch') ? 'Keine Verbindung zum Worker' : (e && e.message) || 'Fehler'; }
    state.busy = false;
  }
  function schedule(ms) { if (!configured()) return; clearTimeout(timer); timer = setTimeout(upload, ms || 4000); }
  /* Einmal am Tag prüfen, ob die Push-Anmeldung noch stimmt (iOS kann sie erneuern) und dem Worker melden */
  async function refresh() {
    const d = dev();
    if (!d.on || !configured() || !supported() || Notification.permission !== 'granted') return;
    if (d.checked && Date.now() - d.checked < 20 * 3600000) return;
    try {
      const { publicKey } = await call('GET', '/vapid');
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      await call('POST', '/subscribe', { id: d.id, name: devName(), sub: sub.toJSON() });
      d.checked = Date.now(); save(d);
    } catch (e) { /* offline – nächstes Mal */ }
  }
  return { refresh, dev, cfg, configured, supported, standalone, isIOS, test, enable, disable, sendTest, status, upload, schedule, state, enabledHere: () => dev().on && supported() && Notification.permission === 'granted' };
})();
