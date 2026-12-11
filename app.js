'use strict';
/* Rhythmo – Oberfläche: Heute, Woche, Training, Ich */
const $ = s => document.querySelector(s);
const ic = n => Icons.svg(n);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VERSION = 'Rhythmo v5';

const UI = { tab: 'today', ws: null, notices: [], ed: null, lastTab: null };
try { const v = localStorage.getItem('rh.ui.tab'); if (v) UI.tab = v; } catch (e) { /* privat */ }
const mqWide = matchMedia('(min-width: 1000px)');
const wide = () => mqWide.matches;

/* ---------- Format ---------- */
const fmtShort = d => { const x = pd(d); return x.getDate() + '.' + (x.getMonth() + 1) + '.'; };
const fmtDay = d => DAYS[dow(d)] + ', ' + pd(d).getDate() + '. ' + MONTHS[pd(d).getMonth()];
function relDay(d) {
  const n = dayDiff(todayStr(), d);
  if (n === 0) return 'heute'; if (n === 1) return 'morgen'; if (n === -1) return 'gestern';
  if (n > 1 && n < 7) return 'am ' + DAYS[dow(d)];
  return 'am ' + DAYS_SHORT[dow(d)] + ', ' + fmtShort(d);
}
function weekTitle(ws) {
  const cur = weekOf(todayStr()), n = dayDiff(cur, ws) / 7;
  if (n === 0) return 'Diese Woche'; if (n === 1) return 'Nächste Woche'; if (n === -1) return 'Letzte Woche';
  return 'KW ' + isoWeek(ws);
}
function isoWeek(ws) { const d = pd(addDays(ws, 3)); const y = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - y) / 864e5 - 3 + ((y.getDay() + 6) % 7)) / 7); }
const weekRange = ws => { const a = pd(ws), b = pd(addDays(ws, 6)); return a.getDate() + '.' + (a.getMonth() !== b.getMonth() ? (a.getMonth() + 1) + '.' : '') + '–' + b.getDate() + '. ' + MONTHS[b.getMonth()]; };
const minTxt = m => m >= 60 && m % 60 === 0 ? (m / 60) + ' Std.' : m >= 90 ? Math.floor(m / 60) + ' Std. ' + (m % 60) + ' Min.' : m + ' Min.';
const goalTxt = a => a.freq === 'daily' ? 'Täglich ' + a.min + ' Min.' : minTxt(a.weekMin) + ' pro Woche · ' + (a.sessions || 1) + (a.sessions === 1 ? ' Einheit' : ' Einheiten') + ' à ' + sessionMin(a) + ' Min.';
const actRoutines = a => (a.routines || []).map(routine).filter(Boolean);
const actOfRoutine = id => acts(true).find(a => (a.routines || []).includes(id));
function nextRoutine(a) {
  const rs = actRoutines(a).filter(r => r.steps.length);
  if (!rs.length) return null;
  const last = logs().filter(l => l.act === a.id && l.rt).sort((x, y) => (y.at || 0) - (x.at || 0))[0];
  if (!last) return rs[0];
  const i = rs.findIndex(r => r.id === last.rt);
  return rs[(i + 1) % rs.length];
}

/* ---------- Hinweis ---------- */
let toastTimer = null;
function toast(msg, label, fn) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  const hide = () => { clearTimeout(toastTimer); t.classList.remove('show'); toastTimer = setTimeout(() => { t.hidden = true; }, 350); };
  if (label && fn) {
    const b = document.createElement('button');
    b.className = 'toast-act'; b.textContent = label;
    b.addEventListener('click', e => { e.stopPropagation(); hide(); fn(); });
    t.appendChild(b);
  }
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, label ? 5000 : 2600);
}

/* ---------- Sheet ---------- */
function openSheet(html, cls) {
  const sh = $('#sheet');
  $('#sheetBody').innerHTML = html;
  sh.className = (cls || '') + (wide() ? ' modal' : '');
  sh.hidden = false;
  $('#sheet .panel').scrollTop = 0;
  requestAnimationFrame(() => sh.classList.add('open'));
}
function updateSheet(html) { const p = $('#sheet .panel'), y = p.scrollTop; $('#sheetBody').innerHTML = html; p.scrollTop = y; }
function closeSheet() {
  const sh = $('#sheet');
  if (sh.hidden) return;
  sh.classList.remove('open');
  UI.ed = null;
  setTimeout(() => { if (!sh.classList.contains('open')) { sh.hidden = true; $('#sheetBody').innerHTML = ''; } }, 380);
}
const sheetOpen = () => !$('#sheet').hidden && $('#sheet').classList.contains('open');
const closeBtn = () => '<button class="close" data-act="close" aria-label="Schließen">' + ic('xmark') + '</button>';

/* ---------- Speichern ---------- */
function save() { persist(); Sync.onSave(); Push.schedule(); }
function runReconcile() {
  const ws = weekOf(todayStr());
  const msgs = reconcile(ws);
  if (msgs.length) { UI.notices = UI.notices.concat(msgs).slice(-4); persist(); Sync.onSave(); }
  return msgs;
}
function afterSync() {
  runReconcile();
  if (!sheetOpen() && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) render(true);
  Push.schedule(1500);
}

/* ---------- Sync-Hinweise (wie in Kochkompass, Chronika, Lingora) ---------- */
const ago = t => {
  if (!t) return 'noch nie';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return 'vor ' + Math.round(s / 60) + ' Min.';
  if (s < 86400) return 'vor ' + Math.round(s / 3600) + ' Std.';
  return new Date(t).toLocaleDateString('de-DE');
};
function syncWarn() {
  if (!Sync.enabled()) return '<button class="card warnbar" data-act="syncsetup">' + ic('warn') + '<span class="grow">Daten nicht gesichert<small>Nur auf diesem Gerät gespeichert. Tippen, um den Sync einzurichten.</small></span>' + ic('chevRight') + '</button>';
  if (Sync.state.error && Date.now() - Sync.state.last > 2 * 864e5) return '<button class="card warnbar" data-act="syncsetup">' + ic('warn') + '<span class="grow">' + (Sync.state.last ? 'Seit ' + Math.max(2, Math.floor((Date.now() - Sync.state.last) / 864e5)) + ' Tagen nicht gesichert' : 'Noch nie gesichert') + '<small>' + esc(Sync.state.error) + '. Tippen für Details.</small></span>' + ic('chevRight') + '</button>';
  return '';
}
function syncUi() {
  const b = $('#syncBtn');
  if (b) {
    const on = Sync.enabled();
    b.dataset.act = on ? 'syncnow' : 'syncsetup';
    b.innerHTML = ic(!on || (Sync.state.error && !Sync.state.busy) ? 'warn' : 'sync');
    b.classList.toggle('on', on);
    b.classList.toggle('err', !on || (!!Sync.state.error && !Sync.state.busy));
    b.classList.toggle('spin', !!Sync.state.busy);
    b.title = !on ? 'Nicht gesichert – Sync einrichten' : Sync.state.error ? 'Sync-Fehler: ' + Sync.state.error : 'Synchronisieren (zuletzt ' + ago(Sync.state.last) + ')';
  }
  const st = $('#syStatus');
  if (st) st.textContent = Sync.state.busy ? 'Synchronisiere …' : Sync.state.error ? 'Fehler: ' + Sync.state.error : 'Zuletzt: ' + ago(Sync.state.last);
}

/* ---------- Bausteine ---------- */
const sw = (a, cls) => '<span class="sw c-' + (a ? a.color : 'gray') + (cls ? ' ' + cls : '') + '">' + ic(a ? a.icon : 'heart') + '</span>';
const ringPrev = {};
function ringsSvg(list, size) {
  size = size || 148;
  const n = list.length, stroke = n > 3 ? 11 : 14, gap = n > 3 ? 2.5 : 3.5;
  let h = '<svg viewBox="0 0 ' + size + ' ' + size + '">';
  list.forEach((r, i) => {
    const rad = size / 2 - stroke / 2 - i * (stroke + gap);
    if (rad < 8) return;
    const C = 2 * Math.PI * rad, pct = Math.max(0, Math.min(1, r.pct));
    h += '<g class="c-' + r.color + '"><circle class="bg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + rad + '" stroke-width="' + stroke + '"/>' +
      '<circle class="fg' + (pct >= 1 ? ' full' : '') + '" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + rad + '" stroke-width="' + stroke + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (ringPrev[r.key] != null ? ringPrev[r.key] : C).toFixed(1) + '" data-key="' + r.key + '" data-off="' + (C * (1 - pct)).toFixed(1) + '"' + (pct <= 0 ? ' style="opacity:0"' : '') + '/></g>';
  });
  return h + '</svg>';
}
function animateRings(root) {
  const els = (root || document).querySelectorAll('.fg[data-off]');
  requestAnimationFrame(() => requestAnimationFrame(() => els.forEach(e => { e.style.strokeDashoffset = e.dataset.off; if (e.dataset.key) ringPrev[e.dataset.key] = +e.dataset.off; })));
}
function ringsCard(ws) {
  const list = acts(false, ws).slice(0, 4).map(a => { const p = weekProgress(a, ws); return { a, p, pct: p.pct, color: a.color, key: a.id + ws }; });
  if (!list.length) return '';
  const total = logsInWeek(ws).reduce((s, l) => s + (l.min || 0), 0);
  let h = '<div class="card rings-card"><div class="rings">' + ringsSvg(list) + '<div class="mid"><div><b>' + total + '</b><small>Min.</small></div></div></div><div class="legend">';
  list.forEach(({ a, p }) => {
    const ok = p.done >= p.goal && p.goal > 0;
    let val;
    if (a.freq === 'daily') { const st = streak(a); val = p.done + '<small>/7 Tage</small>' + (st >= 2 ? ' <small class="streak">' + ic('flame') + st + '</small>' : ''); }
    else val = p.done + '<small>/' + p.goal + ' Min.</small>';
    h += '<div class="lg c-' + a.color + '"><span>' + ic(a.icon) + esc(a.name) + (ok ? ' ' + ic('check') : '') + '</span><b class="' + (ok ? 'ok' : '') + '">' + val + '</b></div>';
  });
  return h + '</div></div>';
}

/* ---------- Heute ---------- */
function slotWx(a, d, min) {
  if (!a.outdoor) return '';
  const w = wxDay(d);
  if (!w) return '';
  let t = '<span class="wxs">' + ic(wxIcon(w.code)) + esc(wxText(w)) + '</span>';
  const len = Math.min(3, Math.max(1, Math.ceil((min || 60) / 60)));
  const bw = bestWindow(d, len);
  if (bw && bw.dry) t += ' · am besten ' + bw.h + '–' + (bw.h + len) + ' Uhr';
  else if (bw && w.pp >= 40) t += ' · trockenstes Fenster ' + bw.h + '–' + (bw.h + len) + ' Uhr';
  return t;
}
function todayHtml() {
  const t = todayStr(), ws = weekOf(t), plan = planOf(ws);
  let h = syncWarn();
  UI.notices.forEach((m, i) => { h += '<div class="card notice">' + ic('move') + '<span class="grow">' + esc(m) + '</span><button class="ibtn neutral" data-act="dismiss" data-v="' + i + '" aria-label="Ausblenden">' + ic('xmark') + '</button></div>'; });
  if (!S.meta.setup) h += '<button class="card plan-cta press" data-act="welcome">' + ic('sparkles') + '<span class="grow"><b>Willkommen bei Rhythmo</b><small>Kurz einrichten: Ziele, freie Tage und deine Rückenübungen</small></span>' + ic('chevRight') + '</button>';
  else if (!plan || !plan.slots.length && acts().some(a => a.freq === 'weekly') && !plan.confirmed) h += '<button class="card plan-cta press" data-act="planweek" data-v="' + ws + '">' + ic('wand') + '<span class="grow"><b>Woche planen</b><small>Rhythmo verteilt deine Wochenziele auf die freien Tage</small></span>' + ic('chevRight') + '</button>';
  else {
    const nws = addDays(ws, 7), np = planOf(nws);
    if (dow(t) >= Math.min(5, S.meta.planDay) && !(np && np.confirmed)) h += '<button class="card plan-cta press" data-act="planweek" data-v="' + nws + '">' + ic('wand') + '<span class="grow"><b>Nächste Woche planen</b><small>' + (np ? 'Vorschlag ansehen und bestätigen' : 'Vorschlag erstellen und anpassen') + '</small></span>' + ic('chevRight') + '</button>';
  }
  h += ringsCard(ws);
  /* Aufgaben heute */
  const daily = acts().filter(a => a.freq === 'daily');
  const slots = plan ? plan.slots.filter(s => s.date === t) : [];
  const linked = new Set(slots.map(s => s.done).filter(Boolean));
  const extra = logsOn(t).filter(l => !linked.has(l.id) && actById(l.act) && actById(l.act).freq !== 'daily');
  const allDone = (daily.length || slots.length) && daily.every(a => doneToday(a)) && slots.every(x => x.done);
  h += '<h2>Heute' + (allDone ? '<small class="badge ok">' + ic('check') + 'Alles erledigt</small>' : '') + '</h2><div class="list">';
  daily.forEach(a => {
    const done = doneToday(a), st = streak(a), r = actRoutines(a)[0];
    const sub = [a.min + ' Min.'];
    if (st >= 1) sub.push('<span class="streak">' + ic('flame') + st + (st === 1 ? ' Tag' : ' Tage') + '</span>');
    if (a.anchor) sub.push(esc(a.anchor));
    if (r && !r.steps.length && !done) sub.push('Übungen noch nicht eingetragen');
    h += '<div class="task c-' + a.color + (done ? ' done' : '') + '">' + sw(a) + '<span class="grow"><b>' + esc(a.name) + '</b><small>' + sub.join(' · ') + '</small></span><span class="acts">' +
      (r && !done ? '<button class="play press" data-act="' + (r.steps.length ? 'start' : 'editrt') + '" data-v="' + r.id + '" aria-label="Starten">' + ic(r.steps.length ? 'play' : 'pencil') + '</button>' : '') +
      '<button class="chk' + (done ? ' on' : '') + '" data-act="daily" data-v="' + a.id + '" aria-label="' + (done ? 'Als offen markieren' : 'Erledigt') + '">' + ic(done ? 'checkCircle' : 'circle') + '</button></span></div>';
  });
  slots.forEach(s => {
    const a = actById(s.act); if (!a) return;
    const done = !!s.done, r = a.routines ? nextRoutine(a) : null;
    const sub = [s.min + ' Min.'];
    const wx = slotWx(a, t, s.min); if (wx && !done) sub.push(wx);
    if (r && !done) sub.push(esc(r.name));
    if (s.was && !done) sub.push('verschoben vom ' + DAYS[dow(s.was)]);
    h += '<div class="task c-' + a.color + (done ? ' done' : '') + '">' + sw(a) + '<button class="grow" style="text-align:left" data-act="slot" data-v="' + s.id + '" data-w="' + ws + '"><b>' + esc(a.name) + '</b><small>' + sub.join(' · ') + '</small></button><span class="acts">' +
      (r && !done ? '<button class="play press" data-act="start" data-v="' + r.id + '" data-s="' + s.id + '" aria-label="Training starten">' + ic('play') + '</button>' : '') +
      '<button class="chk' + (done ? ' on' : '') + '" data-act="slotdone" data-v="' + s.id + '" data-w="' + ws + '" aria-label="Erledigt">' + ic(done ? 'checkCircle' : 'circle') + '</button></span></div>';
  });
  extra.forEach(l => {
    const a = actById(l.act);
    h += '<div class="task done c-' + a.color + '">' + sw(a) + '<span class="grow"><b>' + esc(a.name) + '</b><small>' + l.min + ' Min. · zusätzlich eingetragen</small></span><span class="acts"><button class="chk on" data-act="unlog" data-v="' + l.id + '" aria-label="Eintrag entfernen">' + ic('checkCircle') + '</button></span></div>';
  });
  if (!slots.length && plan) {
    const next = plan.slots.filter(s => s.date > t && !s.done).sort((a, b) => a.date < b.date ? -1 : 1)[0];
    h += '<div class="lrow"><span class="grow"><small style="white-space:normal">Heute ist kein Training geplant' + (next && actById(next.act) ? '. Als Nächstes: ' + esc(actById(next.act).name) + ' ' + relDay(next.date) + '.' : '.') + '</small></span></div>';
  }
  h += '<button class="lrow act" data-act="log">' + ic('plus') + '<span class="grow">Etwas anderes gemacht? Eintragen</span></button></div>';
  /* Was ist noch offen? */
  const open = acts().filter(a => a.freq === 'weekly').map(a => {
    const p = weekProgress(a, ws), rest = Math.max(0, p.goal - p.done);
    if (!rest) return null;
    const ns = plan ? plan.slots.filter(s => s.act === a.id && !s.done && s.date >= t) : [];
    return '<span class="pill c-' + a.color + '">' + ic(a.icon) + rest + ' Min. ' + (ns.length ? ns.map(s => DAYS_SHORT[dow(s.date)]).join(', ') : 'offen') + '</span>';
  }).filter(Boolean);
  if (open.length) h += '<h2>Noch offen diese Woche</h2><div class="wk-sum">' + open.join('') + '</div>';
  /* Tipp */
  const tip = TIPS[Math.floor(Date.now() / 864e5) % TIPS.length];
  h += '<div class="card tip">' + ic('sparkles') + '<span>' + esc(tip.text) + (tip.src ? ' <a href="' + SOURCES[tip.src].url + '" target="_blank" rel="noopener">Quelle</a>' : '') + '</span></div>';
  return h;
}

/* ---------- Woche ---------- */
function weekHtml() {
  const t = todayStr(), cur = weekOf(t);
  const ws = UI.ws || cur, plan = planOf(ws), past = ws < cur;
  let h = '<div class="wk-nav"><button class="ibtn" data-act="wk" data-v="-1" aria-label="Vorige Woche">' + ic('chevLeft') + '</button><b>' + weekTitle(ws) + '<small style="display:block;font-weight:500;font-size:13px;color:var(--label2)">' + weekRange(ws) + '</small></b><button class="ibtn" data-act="wk" data-v="1" aria-label="Nächste Woche">' + ic('chevRight') + '</button></div>';
  if (!past && (!plan || !plan.slots.length && !plan.confirmed)) {
    h += '<div class="card draft">' + ic('wand') + '<span class="grow"><b>Noch kein Plan</b>Lege unten fest, an welchen Tagen es knapp wird oder gar nicht geht – dann erstellt Rhythmo einen Vorschlag.</span></div>' +
      '<button class="btn primary full" style="margin-bottom:12px" data-act="planweek" data-v="' + ws + '">' + ic('wand') + 'Vorschlag erstellen</button>';
  } else if (!past && plan && !plan.confirmed) {
    h += '<div class="card draft">' + ic('wand') + '<span class="grow"><b>Vorschlag</b>Tippe auf eine Einheit, um sie zu verschieben, oder auf „Zeit“, um einen Tag auszuschließen.</span></div>' +
      '<div class="row gap" style="margin:0 0 12px"><button class="btn primary" style="flex:1" data-act="confirm" data-v="' + ws + '">' + ic('check') + 'Passt so</button><button class="btn" style="flex:1" data-act="replan" data-v="' + ws + '">' + ic('sync') + 'Neu verteilen</button></div>';
  }
  if (plan && plan.notes && plan.notes.length) h += '<p class="note">' + plan.notes.map(esc).join(' ') + '</p>';
  const ph = phaseAt(ws);
  if (ph) h += '<button class="card phase-note press" data-act="phase">' + ic('calendar') + '<span class="grow"><b>Anderes Pensum' + (ph.until ? ' bis ' + fmtDay(ph.until) : '') + '</b><small>' + esc(phaseWhat(ph)) + '</small></span>' + ic('chevRight') + '</button>';
  /* Zusammenfassung */
  const pills = acts(false, ws).map(a => {
    const p = weekProgress(a, ws), ok = p.done >= p.goal && p.goal;
    return '<span class="pill c-' + a.color + (ok ? ' ok' : '') + '">' + ic(a.icon) + (a.freq === 'daily' ? p.done + '/7' : p.done + '/' + p.goal + ' Min.') + '</span>';
  });
  h += '<div class="wk-sum">' + pills.join('') + '</div>';
  /* Tage */
  const daily = acts().filter(a => a.freq === 'daily');
  const firstLog = {};
  logs().forEach(l => { if (!firstLog[l.act] || l.date < firstLog[l.act]) firstLog[l.act] = l.date; });
  h += '<div class="list week-grid">';
  weekDates(ws).forEach(d => {
    const lv = level(plan, d), L = LEVELS[lv], isPast = d < t;
    const slots = plan ? plan.slots.filter(s => s.date === d) : [];
    const linked = new Set(slots.map(s => s.done).filter(Boolean));
    const extra = logsOn(d).filter(l => !linked.has(l.id) && actById(l.act) && actById(l.act).freq !== 'daily');
    let body = '';
    slots.forEach(s => {
      const a = actById(s.act); if (!a) return;
      body += '<button class="slot c-' + a.color + (s.done ? ' done' : '') + (s.was && !s.done ? ' moved' : '') + '" data-act="slot" data-v="' + s.id + '" data-w="' + ws + '">' + ic(s.done ? 'check' : a.icon) + esc(a.name) + ' ' + s.min + '</button>';
    });
    extra.forEach(l => { const a = actById(l.act); body += '<button class="slot extra c-' + a.color + '" data-act="logsheet" data-v="' + l.id + '">' + ic('check') + esc(a.name) + ' ' + l.min + '</button>'; });
    if (d <= t) daily.forEach(a => { const ok = doneToday(a, d); if (ok || (d < t && d >= (firstLog[a.id] || t))) body += '<span class="slot habit c-' + a.color + (ok ? ' done' : ' miss') + '">' + ic(ok ? 'check' : a.icon) + esc(a.name.split(/\s/)[0]) + '</span>'; });
    if (!body) body = '<span class="dempty">' + (lv === 'nie' ? 'frei' : isPast ? '–' : 'Ruhetag') + '</span>';
    if (!isPast && !slots.length) body += '<button class="ibtn neutral" data-act="addslot" data-v="' + d + '" data-w="' + ws + '" aria-label="Einheit hinzufügen">' + ic('plus') + '</button>';
    const w = wxDay(d);
    h += '<div class="day' + (isPast ? ' past' : '') + (d === t ? ' today' : '') + '"><div class="dname"><b>' + DAYS_SHORT[dow(d)] + '</b><small>' + fmtShort(d) + '</small></div>' +
      '<div class="dbody">' + body + '</div><div class="dside">' +
      (isPast ? '' : '<button class="lv ' + L.cls + '" data-act="lv" data-v="' + d + '" data-w="' + ws + '">' + ic(L.icon) + L.short + '</button>') +
      (w && !isPast ? '<span class="wxm">' + ic(wxIcon(w.code)) + Math.round(w.tmax) + '°' + (w.pp >= 30 ? ' ' + w.pp + '%' : '') + '</span>' : '') + '</div></div>';
  });
  h += '</div>';
  if (!past && plan && plan.confirmed) h += '<button class="btn add-wide" data-act="replan" data-v="' + ws + '">' + ic('wand') + 'Offene Einheiten neu verteilen</button>';
  h += '<p class="note">' + ic('info') + ' <b>Zeit</b> = normaler Tag · <b>kurz</b> = nur Einheiten bis 30 Min. · <b>frei</b> = kein Training. Feste Tage legst du unter „Ich“ fest; hier gilt die Änderung nur für diese Woche.' + (!S.meta.loc ? ' Für Wettertipps beim Radfahren unter „Ich“ einen Ort wählen.' : '') + '</p>';
  /* WHO-Einordnung */
  if (S.meta.who && ws <= cur) {
    const cm = cardioMin(ws), pct = Math.min(1, cm / 300);
    h += '<h2>Ausdauer laut WHO</h2><div class="card"><div class="kv"><span class="field-label"><b>' + cm + ' Min.</b> moderate Ausdauer</span><small>Ziel 150–300</small></div>' +
      '<div class="whobar"><i style="width:' + (pct * 100).toFixed(1) + '%"></i><b style="left:50%"></b></div>' +
      '<small>' + (cm >= 150 ? 'Empfehlung erreicht – stark!' : 'Noch ' + (150 - cm) + ' Min. bis zur Empfehlung. Spaziergänge und Alltagswege zählen mit.') + ' <a href="' + SOURCES.who.url + '" target="_blank" rel="noopener">Quelle</a></small></div>';
  }
  return h;
}

/* ---------- Training ---------- */
function routineCard(r) {
  const a = actOfRoutine(r.id), c = a ? a.color : 'gray', m = routineMinutes(r);
  let h = '<div class="card rcard c-' + c + '"><div class="rhead">' + sw(a || { color: c, icon: r.kind === 'strength' ? 'dumbbell' : 'spine' }) + '<span class="grow"><b>' + esc(r.name) + '</b><small>' +
    (r.steps.length ? r.steps.length + ' Übungen · ca. ' + m + ' Min.' : 'Noch keine Übungen') + (a ? ' · ' + esc(a.name) : '') + '</small></span>' +
    '<button class="ibtn" data-act="editrt" data-v="' + r.id + '" aria-label="Bearbeiten">' + ic('pencil') + '</button></div>';
  if (r.steps.length) h += '<ul class="steps">' + r.steps.map(st => '<li>' + esc(stepInfo(st).name) + '</li>').join('') + '</ul>';
  if (!r.steps.length && r.kind === 'back') h += '<p class="note" style="margin:10px 0 0">Trag hier die Übungen ein, die dir dein Orthopäde verschrieben hat. Rhythmo führt dich dann jeden Tag mit Timer hindurch.</p>';
  h += '<div class="rfoot">' + (r.steps.length ? '<button class="btn primary press" data-act="start" data-v="' + r.id + '">' + ic('play') + 'Starten</button>' : '<button class="btn primary" data-act="editrt" data-v="' + r.id + '">' + ic('plus') + 'Übungen eintragen</button>') + '</div></div>';
  return h;
}
function trainHtml() {
  let h = '';
  const str = acts().find(a => a.icon === 'dumbbell' && a.routines && a.routines.length);
  const nx = str ? nextRoutine(str) : null;
  if (nx) h += '<div class="card notice">' + ic('dumbbell') + '<span class="grow">Als Nächstes dran: <b>' + esc(nx.name) + '</b>. Rhythmo wechselt die Routinen automatisch ab.</span></div>';
  h += '<h2>Routinen</h2>';
  all('rt').sort((a, b) => (a.kind === 'back' ? -1 : 0) - (b.kind === 'back' ? -1 : 0) || a.name.localeCompare(b.name)).forEach(r => { h += routineCard(r); });
  h += '<button class="btn add-wide" data-act="newrt">' + ic('plus') + 'Neue Routine</button>';
  /* Bibliothek */
  const eq = S.meta.equip;
  h += '<h2>Übungen<small>nach Ausrüstung</small></h2><div class="chips" style="margin:0 0 10px">' + Object.keys(EQUIP).filter(k => k !== 'body').map(k => '<button class="chip' + (eq[k] ? ' on' : '') + '" data-act="equip" data-v="' + k + '">' + ic(EQUIP[k].icon) + EQUIP[k].name + '</button>').join('') + '</div>';
  const groups = {};
  Object.keys(EXERCISES).filter(k => k !== 'warmup' && EXERCISES[k].equip.every(e => e === 'body' || eq[e])).forEach(k => { const g = EXERCISES[k].group; (groups[g] = groups[g] || []).push(k); });
  Object.keys(groups).forEach(g => {
    h += '<div class="sec-h">' + esc(g) + '</div><div class="list">' + groups[g].map(k => {
      const e = EXERCISES[k];
      return '<button class="irow exrow" data-act="ex" data-v="' + k + '"><span class="grow"><b>' + esc(e.name) + '</b><small>' + e.equip.map(x => EQUIP[x].name).join(', ') + (e.side ? ' · pro Seite' : '') + '</small></span>' + ic('chevRight') + '</button>';
    }).join('') + '</div>';
  });
  h += '<p class="note">' + ic('info') + ' Steigerung: Bleib im angegebenen Wiederholungsbereich. Schaffst du in allen Sätzen das obere Ende mit 1–2 Wiederholungen Reserve, schlägt Rhythmo beim nächsten Mal mehr Gewicht vor. Bei Rückenbeschwerden Übungen im Zweifel mit deinem Orthopäden abstimmen.</p>';
  return h;
}
function exSheet(k) {
  const e = EXERCISES[k], lp = lastPerf(k);
  let h = closeBtn() + '<h2 class="stitle">' + esc(e.name) + '</h2><p class="note" style="margin-top:-8px">' + esc(e.group) + ' · ' + e.equip.map(x => EQUIP[x].name).join(', ') + '</p>' +
    '<div class="card"><b>Technik</b><ul class="cues">' + e.cues.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul></div>';
  if (e.note) h += '<p class="note" style="color:var(--orange)">' + ic('warn') + ' ' + esc(e.note) + '</p>';
  if (lp) h += '<div class="card"><b>Zuletzt (' + fmtShort(lp.date) + ')</b><p class="note" style="margin:6px 0 0">' + lp.sets.map(x => (x.w != null && x.w !== '' ? x.w + (e.loadUnit === 'band' ? '' : ' kg') + ' × ' : '') + (x.r || '–')).join(' · ') + '</p></div>';
  openSheet(h);
}

/* ---------- Ich ---------- */
function meHtml() {
  const ph = phaseAt();
  let h = '<h2>Ziele</h2><div class="list">';
  acts(true).forEach(a => {
    const rest = ph && a.active !== false && a.freq === 'weekly' && !ph.goals[a.id], pg = ph && a.freq === 'weekly' && ph.goals[a.id];
    h += '<button class="irow" data-act="editact" data-v="' + a.id + '">' + sw(a) + '<span class="grow"><b>' + esc(a.name) + (a.active === false ? ' <small>(pausiert)</small>' : rest ? ' <small>(ruht gerade)</small>' : a.phaseOnly && !ph ? ' <small>(nur im anderen Pensum)</small>' : '') + '</b><small class="w">' +
      (pg ? 'Gerade ' + esc(phaseGoalTxt(pg)) + ' · sonst ' : '') + esc(goalTxt(a)) + '</small></span>' + ic('chevRight') + '</button>';
  });
  h += '<button class="lrow act" data-act="addact">' + ic('plus') + '<span class="grow">Aktivität hinzufügen</span></button></div>';
  h += '<div class="list"><button class="irow" data-act="phase"><span class="sw c-purple">' + ic('calendar') + '</span><span class="grow"><b>Zeitweise anderes Pensum</b><small class="w">' +
    (ph ? esc(phaseWhat(ph)) + ' · ' + (ph.until ? 'bis ' + fmtDay(ph.until) : 'bis du es beendest') : 'z. B. ein paar Wochen nur einmal Sport oder eine andere Sportart') + '</small></span>' + (ph ? '<span class="dot-ok"></span>' : '') + ic('chevRight') + '</button></div>';
  h += '<p class="note">Tippe auf ein Ziel, um Minuten und Einheiten dauerhaft zu ändern oder es zu pausieren. Für eine begrenzte Zeit (z. B. Urlaub, stressige Wochen) nimm „Zeitweise anderes Pensum“, danach gilt automatisch wieder dein normales Ziel. Rhythmo passt den Plan der laufenden Woche an.</p>';
  h += '<h2>Feste Tage</h2><div class="card"><div class="avail">' + S.meta.avail.map((lv, i) => '<button class="' + LEVELS[lv].cls + '" data-act="avail" data-v="' + i + '"><span>' + DAYS_SHORT[i] + '</span>' + ic(LEVELS[lv].icon) + '</button>').join('') + '</div>' +
    '<p class="note" style="margin:10px 2px 0">Tippe, um zu wechseln: <b style="color:var(--green)">Zeit</b> · <b style="color:var(--orange)">nur kurz</b> (bis 30 Min.) · <b>geht nie</b>. Einzelne Wochen änderst du direkt in der Wochenansicht.</p></div>';
  /* Erinnerungen */
  const pOn = Push.configured(), here = Push.enabledHere();
  h += '<h2>Erinnerungen</h2><div class="list">' +
    '<button class="irow" data-act="pushsetup">' + '<span class="sw c-red">' + ic('bell') + '</span><span class="grow"><b>Push-Mitteilungen</b><small>' + (!pOn ? 'Noch nicht eingerichtet' : here ? 'Auf diesem Gerät aktiv' : 'Eingerichtet · auf diesem Gerät aus') + '</small></span><span class="' + (here ? 'dot-ok' : 'dot-off') + '"></span>' + ic('chevRight') + '</button>' +
    '<div class="lrow"><span class="grow"><b>Morgens: Tagesvorschlag</b></span><input type="time" data-meta="morning" value="' + S.meta.morning + '"><label class="switch"><input type="checkbox" data-metab="nMorning"' + (S.meta.nMorning ? ' checked' : '') + '><i></i></label></div>' +
    '<div class="lrow"><span class="grow"><b>Abends: was noch offen ist</b></span><input type="time" data-meta="evening" value="' + S.meta.evening + '"><label class="switch"><input type="checkbox" data-metab="nEvening"' + (S.meta.nEvening ? ' checked' : '') + '><i></i></label></div>' +
    '<div class="lrow"><span class="grow"><b>Wochenplanung</b><small>' + DAYS[S.meta.planDay] + '</small></span><input type="time" data-meta="planTime" value="' + S.meta.planTime + '"><label class="switch"><input type="checkbox" data-metab="nPlan"' + (S.meta.nPlan ? ' checked' : '') + '><i></i></label></div>' +
    '<div class="lrow"><span class="grow"><b>Planungstag</b></span><select data-metan="planDay">' + DAYS.map((d, i) => '<option value="' + i + '"' + (i === S.meta.planDay ? ' selected' : '') + '>' + d + '</option>').join('') + '</select></div></div>';
  /* Wetter */
  h += '<h2>Wetter</h2><div class="list"><button class="irow" data-act="loc"><span class="sw c-blue">' + ic('pin') + '</span><span class="grow"><b>' + (S.meta.loc ? esc(S.meta.loc.name) : 'Ort wählen') + '</b><small>Für Rad- und Draußen-Einheiten: trockene Tage und beste Uhrzeit</small></span>' + ic('chevRight') + '</button></div>';
  /* Statistik */
  h += statsHtml();
  /* Ideen */
  const ideas = IDEAS.filter(x => !(S.meta.ideasDone || []).includes(x.id) && !(x.tpl && acts(true).some(a => a.name === x.tpl)));
  if (ideas.length) {
    h += '<h2>Ideen für deinen Alltag</h2>';
    ideas.forEach(x => {
      h += '<div class="card tip">' + ic(x.icon) + '<span><b>' + esc(x.title) + '</b><br>' + esc(x.text) + ' ' + x.src.map(s => '<a href="' + SOURCES[s].url + '" target="_blank" rel="noopener">Quelle</a>').join(' ') +
        '<span class="row gap" style="margin:10px 0 0"><button class="btn small primary" data-act="idea" data-v="' + x.id + '">' + (x.anchor ? 'Anker festlegen' : 'Ausprobieren') + '</button><button class="btn small" data-act="ideano" data-v="' + x.id + '">Nicht jetzt</button></span></span></div>';
    });
  }
  /* Sync */
  const c = Sync.cfg(), on = Sync.enabled();
  h += '<h2>Synchronisierung</h2>';
  if (on) {
    h += '<div class="list">' +
      '<div class="lrow"><span class="grow">Repo<small>' + esc(c.repo) + ' · ' + esc(c.file) + '</small></span><span class="badge ok">' + ic('check') + 'Verbunden</span></div>' +
      '<div class="lrow"><span class="grow">Status<small id="syStatus"></small></span></div>' +
      '<button class="lrow act" data-act="syncnow">' + ic('sync') + '<span class="grow">Jetzt synchronisieren</span></button>' +
      '<button class="lrow act" data-act="backups">' + ic('today') + '<span class="grow">Frühere Stände</span>' + ic('chevRight') + '</button>' +
      '<button class="lrow act danger" data-act="syncoff">' + ic('xmark') + '<span class="grow">Verbindung trennen</span></button></div>' +
      '<p class="note">Alles wird automatisch in deinem privaten Repo gespeichert. Jede Änderung ist dort ein Commit, du kannst also jeden früheren Stand zurückholen.</p>';
  } else {
    h += '<div class="card form">' +
      '<label class="field-label" for="syRepo">Privates Repo</label><input id="syRepo" type="text" placeholder="name/rhythmo-daten" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(c.repo) + '">' +
      '<label class="field-label" for="syTok">Token</label><input id="syTok" type="password" placeholder="github_pat_…" autocomplete="off" value="">' +
      '<button class="btn primary full" data-act="syncon">' + ic('link') + 'Verbinden</button></div>' +
      '<p class="note">Fine-grained Token mit Zugriff nur auf das Daten-Repo und „Contents: Read and write“. Der Token bleibt nur auf diesem Gerät gespeichert.</p>';
  }
  h += '<h2>Sicherung</h2><div class="list">' +
    '<button class="lrow act" data-act="export">' + ic('download') + '<span class="grow">Als Datei sichern</span></button>' +
    '<label class="lrow act">' + ic('upload') + '<span class="grow">Aus Datei ergänzen</span><input id="importFile" type="file" accept="application/json,.json" hidden></label></div>';
  h += '<h2>Einordnung & Quellen</h2><div class="list"><div class="lrow"><span class="grow"><b>WHO-Ausdauerbalken anzeigen</b><small>150–300 Min. moderate Ausdauer pro Woche</small></span><label class="switch"><input type="checkbox" data-metab="who"' + (S.meta.who ? ' checked' : '') + '><i></i></label></div>' +
    '<button class="lrow act" data-act="sources">' + ic('book') + '<span class="grow">Quellen der Empfehlungen</span>' + ic('chevRight') + '</button></div>';
  return h + '<p class="note center">' + VERSION + '</p>';
}
function statsHtml() {
  const cur = weekOf(todayStr()), weeks = Array.from({ length: 8 }, (_, i) => addDays(cur, -7 * (7 - i)));
  const A = acts(true).filter(a => a.freq === 'weekly' || a.icon === 'spine');
  const data = weeks.map(ws => { const L = logsInWeek(ws); return A.map(a => L.filter(l => l.act === a.id).reduce((s, l) => s + (l.min || 0), 0)); });
  const mx = Math.max(60, ...data.map(r => r.reduce((s, x) => s + x, 0)));
  let h = '<h2>Verlauf<small>Minuten pro Woche</small></h2><div class="card"><div class="bars">';
  weeks.forEach((ws, i) => {
    const tot = data[i].reduce((s, x) => s + x, 0);
    h += '<div class="col' + (ws === cur ? ' cur' : '') + '"><div class="stack" style="height:' + (tot / mx * 100).toFixed(1) + '%;animation-delay:' + (i * 0.04) + 's">' +
      A.map((a, j) => data[i][j] ? '<i class="c-' + a.color + '" style="height:' + (data[i][j] / tot * 100).toFixed(1) + '%"></i>' : '').join('') + '</div><small>' + (tot || '') + '</small><small>' + isoWeek(ws) + '</small></div>';
  });
  h += '</div><div class="legend-row">' + A.map(a => '<span class="c-' + a.color + '"><i></i>' + esc(a.name) + '</span>').join('') + '</div></div>';
  /* Kennzahlen */
  const cells = [];
  acts().forEach(a => {
    if (a.freq === 'daily') cells.push('<div class="stat c-' + a.color + '">' + ic('flame') + '<b>' + streak(a) + '</b><small>Tage in Folge ' + esc(a.name) + ' (Rekord ' + bestStreak(a) + ')</small></div>');
    else {
      const first = logs().filter(l => l.act === a.id).map(l => l.date).sort()[0];
      const past = first ? weeks.slice(0, 7).filter(ws => ws >= weekOf(first)) : [];
      let n = 0; past.forEach(ws => { if (weekProgress(a, ws).done >= a.weekMin) n++; });
      cells.push('<div class="stat c-' + a.color + '">' + ic(a.icon) + '<b>' + (past.length ? n + '/' + past.length : '–') + '</b><small>Wochen Ziel erreicht: ' + esc(a.name) + '</small></div>');
    }
  });
  return h + '<div class="stats">' + cells.join('') + '</div>';
}

/* ---------- Render ---------- */
const TITLES = { today: 'Heute', week: 'Woche', train: 'Training', me: 'Ich' };
function render(keep) {
  const tab = UI.tab, main = $('#main');
  document.body.dataset.screen = tab;
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $('#title').textContent = TITLES[tab];
  $('#sub').textContent = tab === 'today' ? fmtDay(todayStr()) : tab === 'week' ? '' : '';
  const y = main.scrollTop;
  const html = tab === 'today' ? todayHtml() : tab === 'week' ? weekHtml() : tab === 'train' ? trainHtml() : meHtml();
  main.innerHTML = '<div class="view' + (UI.lastTab !== tab ? ' rise' : '') + '">' + html + '</div>';
  if (keep && UI.lastTab === tab) main.scrollTop = y; else main.scrollTop = 0;
  UI.lastTab = tab;
  Icons.hydrate(main);
  animateRings(main);
  syncUi();
}
function go(tab) { UI.tab = tab; if (tab === 'week' && !UI.wsKeep) UI.ws = null; UI.wsKeep = false; try { localStorage.setItem('rh.ui.tab', tab); } catch (e) { /* privat */ } render(); }

/* ---------- Aktionen: Erledigen, Eintragen ---------- */
function addLog(actId, date, min, extra) {
  const l = put(Object.assign({ t: 'log', id: uid('l'), act: actId, date, min, at: Date.now() }, extra || {}));
  return l;
}
function celebrate(a, ws, added) {
  const p = weekProgress(a, ws);
  if (a.freq === 'weekly' && p.goal && p.done >= p.goal && p.done - (added || 0) < p.goal) return a.name + ': Wochenziel erreicht! 🎉';
  if (a.freq === 'daily') { const s = streak(a); if (s && s % 7 === 0) return s + ' Tage in Folge ' + a.name + '! 🔥'; }
  return '';
}
function toggleDaily(id, btn) {
  const a = actById(id), t = todayStr();
  if (doneToday(a)) {
    const L = logsOn(t).filter(l => l.act === id); L.forEach(l => del(l.id));
    save(); render(true);
    toast(a.name + ' wieder offen', 'Rückgängig', () => { L.forEach(l => put(l)); save(); render(true); });
  } else {
    addLog(id, t, a.min);
    save(); if (btn) btn.classList.add('pop');
    setTimeout(() => render(true), 260);
    toast(celebrate(a, weekOf(t)) || a.name + ' erledigt – gut gemacht!');
  }
}
function slotDone(ws, sid) {
  const plan = planOf(ws), s = plan && plan.slots.find(x => x.id === sid);
  if (!s) return;
  const a = actById(s.act);
  if (s.done) {
    const l = S.items[s.done]; del(s.done); delete s.done; put(plan); save(); render(true);
    toast(a.name + ' wieder offen', 'Rückgängig', () => { if (l) { put(l); s.done = l.id; put(plan); save(); render(true); } });
    return;
  }
  const d = s.date > todayStr() ? todayStr() : s.date;
  const l = addLog(s.act, d, s.min);
  s.done = l.id; if (s.date !== d) { s.was = s.was || s.date; s.date = d; }
  put(plan); runReconcile(); save(); render(true);
  toast(celebrate(a, ws, s.min) || a.name + ' eingetragen 💪');
}

/* Einheit-Sheet: verschieben, Dauer ändern, erledigen */
function slotSheet(ws, sid) {
  const plan = planOf(ws), s = plan && plan.slots.find(x => x.id === sid);
  if (!s) return;
  const a = actById(s.act), t = todayStr();
  let h = closeBtn() + '<h2 class="stitle">' + esc(a.name) + '</h2><p class="note" style="margin-top:-8px">' + fmtDay(s.date) + ' · ' + s.min + ' Min.' + (s.was ? ' · verschoben vom ' + DAYS[dow(s.was)] : '') + '</p>';
  if (s.done) {
    const l = S.items[s.done];
    h += '<div class="card notice">' + ic('checkCircle') + '<span class="grow">Erledigt' + (l ? ': ' + l.min + ' Min.' + (l.rt && routine(l.rt) ? ' · ' + esc(routine(l.rt).name) : '') : '') + '</span></div>' +
      '<div class="sheet-acts"><button class="btn" data-act="slotdone" data-v="' + s.id + '" data-w="' + ws + '">' + ic('undo') + 'Als offen markieren</button></div>';
    openSheet(h); return;
  }
  if (a.outdoor && wxDay(s.date)) h += '<div class="card tip">' + ic(wxIcon(wxDay(s.date).code)) + '<span>' + slotWx(a, s.date, s.min) + '</span></div>';
  const best = bestDays(plan, s, null), bestD = best.length ? best[0].d : null;
  h += '<div class="field-label">Tag' + (bestD && bestD !== s.date ? ' <small>· umrandet: bester Tag laut Plan</small>' : '') + '</div><div class="daypick">' + weekDates(ws).map(d => {
    const lv = level(plan, d), dis = d < t || lv === 'nie';
    const w = wxDay(d);
    return '<button class="' + (d === s.date ? 'on' : '') + (d === bestD ? ' best' : '') + '" data-act="slotmove" data-v="' + d + '" data-s="' + s.id + '" data-w="' + ws + '"' + (dis ? ' disabled' : '') + '>' + DAYS_SHORT[dow(d)] + '<small>' + (w && a.outdoor ? Math.round(w.tmax) + '°' + (w.pp >= 40 ? ' ☂︎' : '') : fmtShort(d)) + '</small></button>';
  }).join('') + '</div>';
  h += '<div class="field-label">Dauer</div><div class="minpick">' + [15, 20, 30, 45, 60, 90].map(m => '<button class="chip' + (m === s.min ? ' on' : '') + '" data-act="slotmin" data-v="' + m + '" data-s="' + s.id + '" data-w="' + ws + '">' + m + ' Min.</button>').join('') + '</div>';
  h += '<div class="sheet-acts">';
  const r = a.routines ? nextRoutine(a) : null;
  if (r && s.date === t) h += '<button class="btn primary" data-act="start" data-v="' + r.id + '" data-s="' + s.id + '">' + ic('play') + esc(r.name) + ' starten</button>';
  if (s.date <= t) h += '<button class="btn' + (r ? '' : ' primary') + '" data-act="slotdone" data-v="' + s.id + '" data-w="' + ws + '">' + ic('check') + 'Erledigt</button>';
  if (s.date === t) h += '<button class="btn" data-act="skiptoday" data-v="' + s.id + '" data-w="' + ws + '">' + ic('move') + 'Heute nicht – verschieben</button>';
  h += '<button class="btn danger" data-act="slotdel" data-v="' + s.id + '" data-w="' + ws + '">' + ic('trash') + 'Aus dem Plan nehmen</button></div>';
  openSheet(h);
}
function ensurePlan(ws) {
  let p = planOf(ws);
  if (!p) p = put({ t: 'plan', id: 'p_' + ws, week: ws, avail: {}, slots: [], confirmed: false, notes: [] });
  return p;
}
/* Einheiten an Tagen, die jetzt „geht nicht“ sind, auf andere Tage legen */
function fixConflicts(plan) {
  const t = todayStr(), moved = [];
  plan.slots.filter(s => !s.done && s.date >= t && (level(plan, s.date) === 'nie' || (level(plan, s.date) === 'knapp' && s.min > 30))).forEach(s => {
    const opts = bestDays(plan, s, s.date).filter(x => x.c < 40);
    if (opts.length) { const from = s.date; s.date = opts[0].d; moved.push((actById(s.act) ? actById(s.act).name : 'Einheit') + ' → ' + DAYS[dow(s.date)]); if (!s.was) s.was = from; }
  });
  return moved;
}

/* Eintragen-Sheet */
function logSheet(pre) {
  const ed = UI.ed = Object.assign({ kind: 'log', act: (acts()[0] || {}).id, date: todayStr(), min: null }, pre || {});
  const a = actIn(ed.act, weekOf(ed.date)) || actById(ed.act);
  if (ed.min == null) ed.min = a ? (a.freq === 'daily' ? a.min : sessionMin(a)) : 30;
  drawLog(true);
}
function drawLog(first) {
  const ed = UI.ed, t = todayStr();
  let h = closeBtn() + '<h2 class="stitle">' + (ed.id ? 'Eintrag' : 'Eintragen') + '</h2>';
  h += '<div class="field-label">Was?</div><div class="chips" style="margin:0 0 14px">' + acts(true).filter(a => a.active !== false || a.id === ed.act).map(a => '<button class="chip c-' + a.color + (a.id === ed.act ? ' on' : '') + '" data-act="lg-act" data-v="' + a.id + '">' + ic(a.icon) + esc(a.name) + '</button>').join('') + '</div>';
  h += '<div class="field-label">Wann?</div><div class="chips" style="margin:0 0 6px">' + [0, -1, -2].map(n => { const d = addDays(t, n); return '<button class="chip' + (d === ed.date ? ' on' : '') + '" data-act="lg-date" data-v="' + d + '">' + (n === 0 ? 'Heute' : n === -1 ? 'Gestern' : DAYS[dow(d)]) + '</button>'; }).join('') +
    '<input type="date" id="lgDate" value="' + ed.date + '" max="' + t + '" style="height:32px;border:0;border-radius:999px;background:var(--fill);padding:0 10px;font-size:14px"></div>';
  h += '<div class="field-label" style="margin-top:14px">Wie lange?</div><div class="minpick">' + [10, 15, 20, 30, 45, 60, 90].map(m => '<button class="chip' + (m === ed.min ? ' on' : '') + '" data-act="lg-min" data-v="' + m + '">' + m + '</button>').join('') +
    '<span class="stepper"><button data-act="lg-step" data-v="-5" aria-label="Weniger">' + ic('minus') + '</button><span>' + ed.min + ' Min.</span><button data-act="lg-step" data-v="5" aria-label="Mehr">' + ic('plus') + '</button></span></div>';
  h += '<div class="form" style="margin-top:14px"><input type="text" id="lgNote" placeholder="Notiz (optional)" value="' + esc(ed.note || '') + '"></div>';
  h += '<div class="sheet-acts"><button class="btn primary" data-act="lg-save">' + ic('check') + 'Speichern</button>' + (ed.id ? '<button class="btn danger" data-act="unlog" data-v="' + ed.id + '">' + ic('trash') + 'Eintrag löschen</button>' : '') + '</div>';
  if (first) openSheet(h); else updateSheet(h);
}

/* ---------- Aktivität bearbeiten ---------- */
function actSheet(id, tpl) {
  const src = id ? actById(id) : Object.assign({ id: uid('a'), t: 'act', active: true, order: acts(true).length }, JSON.parse(JSON.stringify(tpl)));
  if (!src.freq) src.freq = 'weekly';
  UI.ed = { kind: 'act', a: JSON.parse(JSON.stringify(src)), isNew: !id };
  drawAct(true);
}
function drawAct(first) {
  const a = UI.ed.a;
  let h = '<div class="ed-bar"><button data-act="close">Abbrechen</button><b>' + (UI.ed.isNew ? 'Neue Aktivität' : 'Aktivität') + '</b><button class="strong" data-act="act-save">Fertig</button></div>';
  h += '<div class="form"><input type="text" class="title-in" id="acName" placeholder="Name" value="' + esc(a.name || '') + '"></div>';
  h += '<div class="field-label" style="margin-top:14px">Symbol</div><div class="iconpick c-' + a.color + '">' + ACT_ICONS.map(n => '<button class="' + (n === a.icon ? 'on' : '') + '" data-act="ac-icon" data-v="' + n + '">' + ic(n) + '</button>').join('') + '</div>';
  h += '<div class="field-label" style="margin-top:14px">Farbe</div><div class="swatches">' + COLORS.map(c => '<button class="swatch c-' + c + (c === a.color ? ' on' : '') + '" data-act="ac-color" data-v="' + c + '" aria-label="' + c + '"></button>').join('') + '</div>';
  h += '<div class="field-label" style="margin-top:16px">Rhythmus</div><div class="seg big"><button class="' + (a.freq === 'daily' ? 'on' : '') + '" data-act="ac-freq" data-v="daily">Täglich</button><button class="' + (a.freq === 'weekly' ? 'on' : '') + '" data-act="ac-freq" data-v="weekly">Wochenziel</button></div>';
  h += '<div class="list">';
  if (a.freq === 'daily') {
    h += '<div class="lrow"><span class="grow"><b>Dauer pro Tag</b></span><span class="stepper"><button data-act="ac-step" data-k="min" data-v="-1">' + ic('minus') + '</button><span>' + a.min + ' Min.</span><button data-act="ac-step" data-k="min" data-v="1">' + ic('plus') + '</button></span></div>';
  } else {
    a.weekMin = a.weekMin || 60; a.sessions = a.sessions || 1;
    h += '<div class="lrow"><span class="grow"><b>Minuten pro Woche</b></span><span class="stepper"><button data-act="ac-step" data-k="weekMin" data-v="-15">' + ic('minus') + '</button><span>' + a.weekMin + '</span><button data-act="ac-step" data-k="weekMin" data-v="15">' + ic('plus') + '</button></span></div>' +
      '<div class="lrow"><span class="grow"><b>Aufgeteilt in</b><small>je ca. ' + sessionMin(a) + ' Min.</small></span><span class="stepper"><button data-act="ac-step" data-k="sessions" data-v="-1">' + ic('minus') + '</button><span>' + a.sessions + '×</span><button data-act="ac-step" data-k="sessions" data-v="1">' + ic('plus') + '</button></span></div>' +
      '<div class="lrow"><span class="grow"><b>Draußen</b><small>Wetter bei der Planung beachten</small></span><label class="switch"><input type="checkbox" data-acb="outdoor"' + (a.outdoor ? ' checked' : '') + '><i></i></label></div>' +
      '<div class="lrow"><span class="grow"><b>Zählt als Ausdauer</b><small>für die WHO-Einordnung</small></span><label class="switch"><input type="checkbox" data-acb="cardio"' + (isCardio(a) ? ' checked' : '') + '><i></i></label></div>';
  }
  if ('phaseOnly' in a || UI.phaseBack) h += '<div class="lrow"><span class="grow"><b>Nur im zeitweisen Pensum</b><small class="w">Sonst ruht sie und zählt nicht zum normalen Wochenziel</small></span><label class="switch"><input type="checkbox" data-acb="phaseOnly"' + (a.phaseOnly || (UI.ed.isNew && UI.phaseBack) ? ' checked' : '') + '><i></i></label></div>';
  h += '<div class="lrow"><span class="grow"><b>Aktiv</b><small>Pausierte Aktivitäten werden nicht eingeplant</small></span><label class="switch"><input type="checkbox" data-acb="active"' + (a.active !== false ? ' checked' : '') + '><i></i></label></div></div>';
  if (a.freq === 'daily') h += '<div class="form" style="margin-top:6px"><label class="field-label" for="acAnchor">Anker – wann und wo machst du es?</label><input type="text" id="acAnchor" placeholder="z. B. nach dem Zähneputzen am Abend" value="' + esc(a.anchor || '') + '"></div><p class="hint">Ein fester Anker („Wenn …, dann …“) macht eine Gewohnheit deutlich verlässlicher.</p>';
  const rts = all('rt');
  if (rts.length) h += '<div class="field-label" style="margin-top:16px">Routinen dazu</div><div class="chips" style="margin:0">' + rts.map(r => '<button class="chip' + ((a.routines || []).includes(r.id) ? ' on' : '') + '" data-act="ac-rt" data-v="' + r.id + '">' + esc(r.name) + '</button>').join('') + '</div><p class="hint">Mehrere Routinen werden abwechselnd vorgeschlagen.</p>';
  if (a.note) h += '<p class="note">' + esc(a.note) + '</p>';
  if (!UI.ed.isNew) h += '<button class="btn del full danger" data-act="act-del">' + ic('trash') + 'Aktivität löschen</button>';
  if (first) openSheet(h, 'tall'); else updateSheet(h);
}
/* ---------- Zeitweise anderes Pensum ---------- */
const phaseGoalTxt = g => g.sessions + '× pro Woche à ' + round5(g.weekMin / g.sessions) + ' Min.';
function phaseWhat(p) {
  const ids = Object.keys(p.goals).filter(id => actById(id) && actById(id).active !== false);
  return ids.length ? ids.map(id => actById(id).name + ' ' + phaseGoalTxt(p.goals[id])).join(', ') : 'Sportpause, nur tägliche Gewohnheiten';
}
function phaseSheet() {
  const p = phaseAt(), W = acts(true).filter(a => a.freq === 'weekly' && a.active !== false);
  const goals = p ? JSON.parse(JSON.stringify(p.goals)) : {};
  if (!p && W[0]) goals[W[0].id] = { sessions: 1, weekMin: sessionMin(W[0]) };
  const weeks = p && p.until ? Math.max(1, Math.round((dayDiff(weekOf(todayStr()), p.until) + 1) / 7)) : 4;
  UI.phaseBack = null;
  UI.ed = { kind: 'phase', goals, weeks, open: !!(p && !p.until), active: !!p };
  drawPhase(true);
}
function drawPhase(first) {
  const ed = UI.ed, W = acts(true).filter(a => a.freq === 'weekly' && a.active !== false);
  let h = '<div class="ed-bar"><button data-act="close">Abbrechen</button><b>Anderes Pensum</b><button class="strong" data-act="ph-save">Fertig</button></div>';
  h += '<p class="note">Für eine Zeit weniger oder etwas anderes machen, z. B. ein paar Wochen nur einmal pro Woche Sport. Deine normalen Ziele bleiben gespeichert und gelten danach automatisch wieder.</p>';
  h += '<div class="field-label" style="margin-top:14px">Was machst du in dieser Zeit?</div><div class="list">';
  W.forEach(a => {
    const g = ed.goals[a.id];
    h += '<button class="irow" data-act="ph-act" data-v="' + a.id + '">' + sw(a) + '<span class="grow"><b>' + esc(a.name) + '</b><small class="w">' + (g ? 'In dieser Zeit: ' + esc(phaseGoalTxt(g)) : 'Ruht in dieser Zeit · sonst ' + esc(goalTxt(a))) + '</small></span><span class="pick' + (g ? ' on' : '') + '">' + (g ? ic('check') : '') + '</span></button>';
    if (g) {
      const per = round5(g.weekMin / g.sessions);
      h += '<div class="lrow sub"><span class="grow"><b>Einheiten pro Woche</b></span><span class="stepper"><button data-act="ph-step" data-k="sessions" data-v="' + a.id + '" data-d="-1">' + ic('minus') + '</button><span>' + g.sessions + '×</span><button data-act="ph-step" data-k="sessions" data-v="' + a.id + '" data-d="1">' + ic('plus') + '</button></span></div>' +
        '<div class="lrow sub"><span class="grow"><b>Minuten je Einheit</b></span><span class="stepper"><button data-act="ph-step" data-k="per" data-v="' + a.id + '" data-d="-5">' + ic('minus') + '</button><span>' + per + '</span><button data-act="ph-step" data-k="per" data-v="' + a.id + '" data-d="5">' + ic('plus') + '</button></span></div>';
    }
  });
  h += '<button class="lrow act" data-act="ph-add">' + ic('plus') + '<span class="grow">Andere Sportart hinzufügen</span></button></div>';
  if (!Object.keys(ed.goals).some(id => W.some(a => a.id === id))) h += '<p class="hint">Nichts ausgewählt: Sportpause. Deine täglichen Gewohnheiten laufen weiter.</p>';
  h += '<div class="field-label" style="margin-top:16px">Wie lange?</div><div class="seg big"><button class="' + (!ed.open ? 'on' : '') + '" data-act="ph-open" data-v="0">Für ein paar Wochen</button><button class="' + (ed.open ? 'on' : '') + '" data-act="ph-open" data-v="1">Bis ich es beende</button></div>';
  if (!ed.open) h += '<div class="list"><div class="lrow"><span class="grow"><b>' + (ed.weeks === 1 ? 'Diese Woche' : ed.weeks + ' Wochen') + '</b><small>bis ' + fmtDay(addDays(weekOf(todayStr()), 7 * ed.weeks - 1)) + '</small></span><span class="stepper"><button data-act="ph-weeks" data-v="-1">' + ic('minus') + '</button><span>' + ed.weeks + '</span><button data-act="ph-weeks" data-v="1">' + ic('plus') + '</button></span></div></div>';
  else h += '<p class="hint">Gilt, bis du hier „Normales Pensum“ wählst.</p>';
  if (ed.active) h += '<button class="btn del full" data-act="ph-end">' + ic('sync') + 'Normales Pensum wieder aufnehmen</button>';
  if (first) openSheet(h, 'tall'); else updateSheet(h);
}
/* Pläne dieser und nächster Woche an ein geändertes Pensum anpassen */
function replanForGoals() {
  const ws = weekOf(todayStr());
  [ws, addDays(ws, 7)].forEach(w => { const plan = planOf(w); if (!plan) return; const p = suggestWeek(w, plan); p.confirmed = plan.confirmed; put(p); reconcile(w); });
  runReconcile();
}
function addActSheet() {
  let h = closeBtn() + '<h2 class="stitle">Aktivität hinzufügen</h2><div class="list">';
  ACT_TEMPLATES.forEach((t, i) => { h += '<button class="irow" data-act="tpl" data-v="' + i + '">' + sw(t) + '<span class="grow"><b>' + esc(t.name) + '</b><small>' + esc(goalTxt(Object.assign({ min: t.min }, t))) + '</small></span>' + ic('chevRight') + '</button>'; });
  openSheet(h + '</div>');
}

/* ---------- Routine bearbeiten ---------- */
function rtSheet(id) {
  const r = id ? routine(id) : { t: 'rt', id: uid('r'), name: 'Neue Routine', kind: 'strength', rest: 60, steps: [] };
  UI.ed = { kind: 'rt', r: JSON.parse(JSON.stringify(r)), isNew: !id, pick: false };
  drawRt(true);
}
function drawRt(first) {
  const ed = UI.ed, r = ed.r;
  let h = '<div class="ed-bar"><button data-act="close">Abbrechen</button><b>' + esc(r.name) + '</b><button class="strong" data-act="rt-save">Fertig</button></div>';
  if (ed.pick) {
    const eq = S.meta.equip;
    h += '<button class="btn small" data-act="rt-pickoff" style="margin-bottom:10px">' + ic('chevLeft') + 'Zurück</button><div class="list">' +
      Object.keys(EXERCISES).filter(k => EXERCISES[k].equip.every(e => e === 'body' || eq[e])).map(k => '<button class="irow" data-act="rt-addex" data-v="' + k + '"><span class="grow"><b>' + esc(EXERCISES[k].name) + '</b><small>' + esc(EXERCISES[k].group) + '</small></span>' + ic('plus') + '</button>').join('') + '</div>';
    if (first) openSheet(h, 'tall'); else updateSheet(h);
    return;
  }
  h += '<div class="form"><input type="text" class="title-in" id="rtName" value="' + esc(r.name) + '"></div>';
  h += '<div class="lrow" style="padding:10px 2px"><span class="grow"><b>Pause zwischen Sätzen</b></span><span class="stepper"><button data-act="rt-rest" data-v="-15">' + ic('minus') + '</button><span>' + (r.rest || (r.kind === 'back' ? 15 : 60)) + ' s</span><button data-act="rt-rest" data-v="15">' + ic('plus') + '</button></span></div>';
  h += '<div class="list">';
  if (!r.steps.length) h += '<div class="lrow"><span class="grow"><small style="white-space:normal">Noch keine Übungen. Füge unten welche hinzu.</small></span></div>';
  r.steps.forEach((st, i) => {
    const inf = stepInfo(st), custom = !st.ex;
    h += '<div class="ed-step"><div class="top">' + (custom ? '<input type="text" class="name" data-st="' + i + '" data-k="name" value="' + esc(st.name || '') + '" placeholder="Name der Übung">' : '<b>' + esc(inf.name) + '</b>') +
      '<button class="ibtn neutral" data-act="rt-up" data-v="' + i + '" aria-label="Nach oben"' + (i === 0 ? ' disabled' : '') + '>' + ic('up') + '</button><button class="ibtn neutral" data-act="rt-del" data-v="' + i + '" aria-label="Entfernen">' + ic('trash') + '</button></div><div class="ctl">';
    if (custom) h += '<div class="seg" style="min-width:150px"><button class="' + (inf.type === 'reps' ? 'on' : '') + '" data-act="rt-type" data-v="' + i + '" data-t="reps">Wdh.</button><button class="' + (inf.type === 'time' ? 'on' : '') + '" data-act="rt-type" data-v="' + i + '" data-t="time">Zeit</button></div>';
    h += '<span class="stepper"><button data-act="rt-sets" data-v="' + i + '" data-d="-1">' + ic('minus') + '</button><span>' + inf.sets + ' ×</span><button data-act="rt-sets" data-v="' + i + '" data-d="1">' + ic('plus') + '</button></span>';
    if (inf.type === 'time') h += '<span class="stepper"><button data-act="rt-sec" data-v="' + i + '" data-d="-5">' + ic('minus') + '</button><span>' + inf.sec + ' s</span><button data-act="rt-sec" data-v="' + i + '" data-d="5">' + ic('plus') + '</button></span>';
    else if (st.ex !== 'warmup') h += '<input type="text" data-st="' + i + '" data-k="reps" value="' + esc(st.reps || inf.reps) + '" aria-label="Wiederholungen"> Wdh.';
    if (custom) h += '<label class="tog"><input type="checkbox" data-st="' + i + '" data-k="side"' + (inf.side ? ' checked' : '') + '><span></span>pro Seite</label>';
    h += '</div>' + (custom ? '<input type="text" data-st="' + i + '" data-k="note" value="' + esc(st.note || '') + '" placeholder="Hinweis vom Orthopäden (optional)" style="width:100%;text-align:left;border-radius:12px">' : '') + '</div>';
  });
  h += '</div><div class="row gap"><button class="btn small" data-act="rt-custom">' + ic('plus') + 'Eigene Übung</button><button class="btn small" data-act="rt-pick">' + ic('list') + 'Aus Bibliothek</button></div>';
  if (r.kind === 'back') h += '<div class="field-label" style="margin-top:12px">Schnell eintragen (nur Vorlagen – maßgeblich ist dein Plan vom Orthopäden)</div><div class="chips" style="margin:0">' + BACK_TEMPLATES.map((t, i) => '<button class="chip" data-act="rt-tpl" data-v="' + i + '">' + ic('plus') + esc(t.name) + '</button>').join('') + '</div>';
  h += '<p class="hint">Dauer: ca. ' + routineMinutes(r) + ' Min.</p>';
  if (!ed.isNew && r.kind !== 'back') h += '<button class="btn del full danger" data-act="rt-remove">' + ic('trash') + 'Routine löschen</button>';
  if (first) openSheet(h, 'tall'); else updateSheet(h);
}

/* ---------- Ort ---------- */
function locSheet() {
  let h = closeBtn() + '<h2 class="stitle">Ort fürs Wetter</h2><div class="searchfield">' + ic('search') + '<input type="search" id="locQ" placeholder="Stadt suchen" autocomplete="off"></div>' +
    '<button class="btn full" data-act="geo">' + ic('locate') + 'Aktueller Standort</button><div class="list" id="locRes" style="margin-top:12px"></div>' +
    (S.meta.loc ? '<button class="btn del full danger" data-act="locoff">' + ic('xmark') + 'Ort entfernen</button>' : '') + '<p class="note">' + esc(SOURCES.meteo.title) + '</p>';
  openSheet(h);
}
let locTimer = null;
function locSearch(q) {
  clearTimeout(locTimer);
  if (q.trim().length < 2) { $('#locRes').innerHTML = ''; return; }
  locTimer = setTimeout(async () => {
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=de&name=' + encodeURIComponent(q.trim()));
      const j = await r.json();
      const el = $('#locRes'); if (!el) return;
      el.innerHTML = (j.results || []).map(x => '<button class="irow" data-act="locset" data-v="' + esc(JSON.stringify({ name: x.name, lat: +x.latitude.toFixed(3), lon: +x.longitude.toFixed(3) })) + '"><span class="grow"><b>' + esc(x.name) + '</b><small>' + esc([x.admin1, x.country].filter(Boolean).join(', ')) + '</small></span></button>').join('') || '<div class="lrow"><small>Nichts gefunden</small></div>';
    } catch (e) { toast('Suche nicht möglich – offline?'); }
  }, 300);
}
function setLoc(loc) {
  setMeta({ loc }); save(); closeSheet();
  loadWeather(true).then(() => { render(true); Push.schedule(); }).catch(() => toast('Wetter konnte nicht geladen werden'));
  render(true); toast('Ort: ' + loc.name);
}

/* ---------- Push einrichten ---------- */
function pushSheet(msg) {
  const c = Push.cfg(), on = Push.configured(), here = Push.enabledHere();
  let h = closeBtn() + '<h2 class="stitle">Push-Mitteilungen</h2>';
  if (Push.isIOS() && !Push.standalone()) h += '<div class="card warnbar">' + ic('warn') + '<span class="grow">Erst installieren<small>Auf dem iPhone gehen Mitteilungen nur, wenn Rhythmo über „Teilen → Zum Home-Bildschirm“ installiert ist und von dort geöffnet wird.</small></span></div>';
  if (msg) h += '<div class="card notice">' + ic('info') + '<span class="grow">' + msg + '</span></div>';
  if (on) {
    h += '<div class="list"><div class="lrow"><span class="grow">Dienst<small>' + esc(c.url) + '</small></span><span class="badge ok">' + ic('check') + 'Verbunden</span></div>' +
      '<div class="lrow"><span class="grow">Dieses Gerät<small>' + (here ? 'Mitteilungen aktiv' : 'Mitteilungen aus') + '</small></span><span class="' + (here ? 'dot-ok' : 'dot-off') + '"></span></div>' +
      '<div class="lrow"><span class="grow">Status<small id="pushStatus">Lade …</small></span></div>' +
      (here ? '<button class="lrow act" data-act="pushtest">' + ic('bell') + '<span class="grow">Test-Mitteilung senden</span></button><button class="lrow act" data-act="pushup">' + ic('upload') + '<span class="grow">Erinnerungen jetzt aktualisieren</span></button><button class="lrow act danger" data-act="pushoff">' + ic('xmark') + '<span class="grow">Auf diesem Gerät ausschalten</span></button>'
        : '<button class="lrow act" data-act="pushon">' + ic('bell') + '<span class="grow"><b>Mitteilungen auf diesem Gerät erlauben</b></span></button>') +
      '<button class="lrow act danger" data-act="pushdisconnect">' + ic('link') + '<span class="grow">Dienst trennen</span></button></div>';
    h += '<p class="note">Jedes Gerät, auf dem du Mitteilungen erlaubst, bekommt die Erinnerungen. Erledigst du etwas auf dem Mac, aktualisiert Rhythmo die Erinnerungen für das iPhone mit.</p>';
  } else {
    h += '<p class="note" style="margin-top:-6px">Web-Apps können sich auf dem iPhone nicht selbst zu einer Uhrzeit wecken. Deshalb verschickt ein kleiner, kostenloser Dienst bei Cloudflare deine Erinnerungen. Einmal einrichten, ca. 10 Minuten:</p>' +
      '<div class="card"><ol class="steps-help">' +
      '<li>Bei <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noopener">dash.cloudflare.com</a> kostenlos anmelden.</li>' +
      '<li><b>Workers & Pages → Erstellen → Worker</b>, Name z. B. <code>rhythmo-push</code>, bereitstellen. Dann <b>Code bearbeiten</b>, alles durch den Inhalt von <code>worker/worker.js</code> ersetzen und bereitstellen.</li>' +
      '<li><b>Speicher & Datenbanken → KV</b>: Namespace <code>rhythmo</code> anlegen. Im Worker unter <b>Einstellungen → Bindungen</b> als KV-Namespace mit dem Namen <code>KV</code> verbinden.</li>' +
      '<li>Im Worker unter <b>Einstellungen → Variablen und Geheimnisse</b> ein Geheimnis <code>TOKEN</code> anlegen – mit dem Token unten.</li>' +
      '<li>Unter <b>Einstellungen → Trigger → Cron-Trigger</b> hinzufügen: <code>*/5 * * * *</code> (alle 5 Minuten).</li>' +
      '<li>Die Worker-Adresse (…workers.dev) und den Token hier eintragen und verbinden.</li></ol></div>' +
      '<div class="card form"><label class="field-label" for="puUrl">Worker-Adresse</label><input id="puUrl" type="text" placeholder="https://rhythmo-push.name.workers.dev" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(c.url) + '">' +
      '<label class="field-label" for="puTok">Token</label><input id="puTok" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(c.token || '') + '" placeholder="langer Zufallswert">' +
      '<button class="btn small" style="margin-top:8px" data-act="pushtoken">' + ic('wand') + 'Token erzeugen</button>' +
      '<button class="btn primary full" data-act="pushconnect">' + ic('link') + 'Verbinden</button></div>' +
      '<p class="note">Den Token gibst du nur Cloudflare und Rhythmo. Er wird mit deinen Daten synchronisiert, damit du ihn auf dem Mac nicht nochmal eintragen musst.</p>';
  }
  openSheet(h, 'tall');
  if (on) Push.status().then(s => { const el = $('#pushStatus'); if (el) el.textContent = s.devices.length + (s.devices.length === 1 ? ' Gerät' : ' Geräte') + ' · ' + s.planned + ' Erinnerungen geplant' + (s.next ? ' · nächste ' + new Date(s.next).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '') + (s.lastTick ? ' · Cron ' + ago(s.lastTick) : ' · Cron noch nicht gelaufen'); })
    .catch(e => { const el = $('#pushStatus'); if (el) el.textContent = 'Fehler: ' + e.message; });
}

/* ---------- Frühere Stände (wie in Kochkompass, Chronika, Lingora) ---------- */
function openBackups() {
  openSheet(closeBtn() + '<h2 class="stitle">Frühere Stände</h2><p class="note">Lade …</p>');
  Sync.backups().then(list => {
    updateSheet(closeBtn() + '<h2 class="stitle">Frühere Stände</h2>' +
      '<p class="note">Ein Stand ersetzt alle Einträge durch die aus der Sicherung. Auch das wird wieder gespeichert, du kannst es also rückgängig machen.</p>' +
      '<div class="list">' + list.map((x, i) => '<button class="lrow act" data-act="restore" data-v="' + x.sha + '"><span class="grow">' + new Date(x.date).toLocaleString('de-DE', { dateStyle: 'full', timeStyle: 'short' }) + (i === 0 ? '<small>aktueller Stand</small>' : '') + '</span>' + ic('chevRight') + '</button>').join('') + '</div>');
  }).catch(e => { updateSheet(closeBtn() + '<h2 class="stitle">Frühere Stände</h2><p class="note">Fehler: ' + esc(e.message) + '</p>'); });
}

/* ---------- Willkommen ---------- */
function welcomeSheet() {
  const h = closeBtn() + '<h2 class="stitle">Willkommen bei Rhythmo</h2>' +
    '<div class="card help"><p>Rhythmo plant Sport ohne starre Termine: Du legst <b>Wochenziele</b> fest (z. B. 60 Min. Radfahren), und Rhythmo verteilt sie auf deine freien Tage. Fällt etwas aus, wird der Rest automatisch neu verteilt.</p>' +
    '<p><b>Tägliche Gewohnheiten</b> wie deine Rückenübungen zählen als Serie – mit Timer, der dich durch die Übungen führt.</p></div>' +
    '<h2>Startziele</h2><div class="list">' + acts().map(a => '<button class="irow" data-act="editact" data-v="' + a.id + '">' + sw(a) + '<span class="grow"><b>' + esc(a.name) + '</b><small>' + esc(goalTxt(a)) + '</small></span>' + ic('pencil') + '</button>').join('') + '</div>' +
    '<div class="sheet-acts"><button class="btn primary" data-act="welcomedone">' + ic('check') + 'Passt – weiter</button></div>' +
    '<p class="note">Als Nächstes: Rückenübungen unter „Training“ eintragen, unter „Ich“ feste Tage und Ort festlegen und die Woche planen.</p>';
  openSheet(h, 'tall');
}

/* ---------- Klicks ---------- */
document.addEventListener('click', e => {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) { go(tabBtn.dataset.tab); return; }
  if (e.target.classList.contains('backdrop')) { if (UI.ed && (UI.ed.kind === 'act' || UI.ed.kind === 'rt')) return; closeSheet(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, v = el.dataset.v, wsv = el.dataset.w;
  switch (act) {
    case 'close': closeSheet(); break;
    case 'dismiss': UI.notices.splice(+v, 1); render(true); break;
    case 'welcome': welcomeSheet(); break;
    case 'welcomedone': setMeta({ setup: true }); save(); closeSheet(); render(true); break;
    case 'daily': toggleDaily(v, el); break;
    case 'slotdone': if (sheetOpen()) closeSheet(); slotDone(wsv, v); break;
    case 'slot': slotSheet(wsv, v); break;
    case 'slotmove': {
      const plan = planOf(wsv), s = plan.slots.find(x => x.id === el.dataset.s);
      if (s.date !== v) { s.was = s.was || s.date; s.date = v; s.fixed = true; if (s.was === v) delete s.was; plan.slots.sort((a, b) => a.date < b.date ? -1 : 1); put(plan); save(); render(true); }
      slotSheet(wsv, s.id); toast(actById(s.act).name + ' auf ' + DAYS[dow(v)] + ' gelegt');
      break;
    }
    case 'slotmin': { const plan = planOf(wsv), s = plan.slots.find(x => x.id === el.dataset.s); s.min = +v; s.fixed = true; put(plan); save(); render(true); slotSheet(wsv, s.id); break; }
    case 'slotdel': { const plan = planOf(wsv); const s = plan.slots.find(x => x.id === v); plan.slots = plan.slots.filter(x => x.id !== v); put(plan); save(); closeSheet(); render(true);
      toast('Aus dem Plan genommen', 'Rückgängig', () => { plan.slots.push(s); put(plan); save(); render(true); }); break; }
    case 'skiptoday': {
      const plan = planOf(wsv), s = plan.slots.find(x => x.id === v);
      const opts = bestDays(plan, s, todayStr()).filter(x => x.c < 40);
      closeSheet();
      if (opts.length) { s.was = s.was || s.date; s.date = opts[0].d; s.fixed = true; put(plan); save(); render(true); toast(actById(s.act).name + ' auf ' + DAYS[dow(s.date)] + ' verschoben'); }
      else { plan.slots = plan.slots.filter(x => x !== s); put(plan); save(); render(true); toast('Diese Woche ist kein passender Tag mehr frei – dann eben nächste Woche.'); }
      break;
    }
    case 'addslot': {
      const L = acts(false, wsv).filter(a => a.freq === 'weekly');
      openSheet(closeBtn() + '<h2 class="stitle">' + fmtDay(v) + '</h2><div class="list">' + L.map(a => '<button class="irow" data-act="addslot2" data-v="' + a.id + '" data-d="' + v + '" data-w="' + wsv + '">' + sw(a) + '<span class="grow"><b>' + esc(a.name) + '</b><small>' + sessionMin(a) + ' Min.</small></span>' + ic('plus') + '</button>').join('') + '</div>');
      break;
    }
    case 'addslot2': { const plan = ensurePlan(wsv), a = actIn(v, wsv) || actById(v); plan.slots.push({ id: uid('s'), act: v, date: el.dataset.d, min: sessionMin(a), fixed: true }); plan.slots.sort((x, y) => x.date < y.date ? -1 : 1); put(plan); save(); closeSheet(); render(true); break; }
    case 'lv': {
      const plan = ensurePlan(wsv), cur = level(plan, v), order = ['gut', 'knapp', 'nie'];
      const nx = order[(order.indexOf(cur) + 1) % 3];
      plan.avail = plan.avail || {};
      if (nx === S.meta.avail[dow(v)]) delete plan.avail[v]; else plan.avail[v] = nx;
      const moved = fixConflicts(plan); put(plan); save(); render(true);
      if (moved.length) toast('Verschoben: ' + moved.join(', '));
      break;
    }
    case 'planweek': {
      if (!S.meta.setup) { setMeta({ setup: true }); }
      const p = suggestWeek(v); put(p); save();
      UI.ws = v; UI.wsKeep = true; closeSheet(); go('week');
      toast(p.slots.length ? 'Vorschlag erstellt – passe ihn an, wie du magst' : 'Keine Wochenziele zum Verteilen');
      break;
    }
    case 'replan': { const old = planOf(v); const p = suggestWeek(v, old); p.confirmed = old ? old.confirmed : false; put(p); save(); render(true); toast('Offene Einheiten neu verteilt'); break; }
    case 'confirm': { const p = planOf(v); p.confirmed = true; put(p); save(); render(true); toast('Plan steht – viel Spaß!'); break; }
    case 'wk': UI.ws = addDays(UI.ws || weekOf(todayStr()), 7 * +v); render(); break;
    case 'log': logSheet(); break;
    case 'logsheet': { const l = S.items[v]; if (l) { UI.ed = { kind: 'log', id: l.id, act: l.act, date: l.date, min: l.min, note: l.note || '' }; drawLog(true); } break; }
    case 'unlog': {
      const l = S.items[v]; if (!l) break;
      del(v); const plan = planOf(weekOf(l.date)); if (plan) { plan.slots.forEach(s => { if (s.done === v) delete s.done; }); put(plan); }
      save(); closeSheet(); render(true); toast('Eintrag entfernt', 'Rückgängig', () => { put(l); runReconcile(); save(); render(true); });
      break;
    }
    case 'lg-act': { UI.ed.act = v; const a = actIn(v, weekOf(UI.ed.date)) || actById(v); UI.ed.min = a.freq === 'daily' ? a.min : sessionMin(a); drawLog(); break; }
    case 'lg-date': UI.ed.date = v; drawLog(); break;
    case 'lg-min': UI.ed.min = +v; drawLog(); break;
    case 'lg-step': UI.ed.min = Math.max(5, UI.ed.min + +v); drawLog(); break;
    case 'lg-save': {
      const ed = UI.ed, note = ($('#lgNote') || {}).value || '';
      if (ed.id) { const l = S.items[ed.id]; Object.assign(l, { act: ed.act, date: ed.date, min: ed.min, note }); put(l); }
      else addLog(ed.act, ed.date, ed.min, note ? { note } : null);
      runReconcile(); save(); closeSheet(); render(true);
      const a = actById(ed.act); toast(celebrate(a, weekOf(ed.date), ed.min) || a.name + ' eingetragen');
      break;
    }
    case 'start': closeSheet(); Player.start(v, { slot: el.dataset.s || null }); break;
    case 'editrt': rtSheet(v); break;
    case 'newrt': rtSheet(null); break;
    case 'ex': exSheet(v); break;
    case 'equip': { const eq = Object.assign({}, S.meta.equip); eq[v] = !eq[v]; setMeta({ equip: eq }); save(); render(true); break; }
    case 'editact': UI.phaseBack = null; actSheet(v); break;
    case 'addact': UI.phaseBack = null; addActSheet(); break;
    case 'phase': phaseSheet(); break;
    case 'ph-act': { const g = UI.ed.goals; if (g[v]) delete g[v]; else { const a = actById(v); g[v] = { sessions: 1, weekMin: sessionMin(a) }; } drawPhase(); break; }
    case 'ph-step': {
      const g = UI.ed.goals[v], d = +el.dataset.d; let per = round5(g.weekMin / g.sessions);
      if (el.dataset.k === 'sessions') g.sessions = Math.max(1, Math.min(7, g.sessions + d)); else per = Math.max(10, Math.min(240, per + d));
      g.weekMin = g.sessions * per; drawPhase(); break;
    }
    case 'ph-weeks': UI.ed.weeks = Math.max(1, Math.min(52, UI.ed.weeks + +v)); drawPhase(); break;
    case 'ph-open': UI.ed.open = v === '1'; drawPhase(); break;
    case 'ph-add': UI.phaseBack = JSON.parse(JSON.stringify(UI.ed)); addActSheet(); break;
    case 'ph-save': {
      const ed = UI.ed, ids = new Set(acts(true).map(a => a.id)), goals = {};
      Object.keys(ed.goals).forEach(id => { if (ids.has(id)) goals[id] = ed.goals[id]; });
      const until = ed.open ? null : addDays(weekOf(todayStr()), 7 * ed.weeks - 1);
      setMeta({ phase: { until, goals } }); replanForGoals(); save(); closeSheet(); render(true);
      toast('Neues Pensum gilt ' + (until ? 'bis ' + fmtDay(until) : 'ab jetzt') + ' – Plan angepasst');
      break;
    }
    case 'ph-end': setMeta({ phase: null }); replanForGoals(); save(); closeSheet(); render(true); toast('Normales Pensum gilt wieder – Plan angepasst'); break;
    case 'tpl': actSheet(null, ACT_TEMPLATES[+v]); break;
    case 'ac-icon': UI.ed.a.icon = v; drawAct(); break;
    case 'ac-color': UI.ed.a.color = v; drawAct(); break;
    case 'ac-freq': UI.ed.a.freq = v; if (v === 'daily' && !UI.ed.a.min) UI.ed.a.min = 10; drawAct(); break;
    case 'ac-step': { const a = UI.ed.a, k = el.dataset.k; const lim = { min: [1, 120], weekMin: [15, 900], sessions: [1, 7] }[k]; a[k] = Math.max(lim[0], Math.min(lim[1], (a[k] || 0) + +v)); drawAct(); break; }
    case 'ac-rt': { const a = UI.ed.a; a.routines = a.routines || []; const i = a.routines.indexOf(v); if (i >= 0) a.routines.splice(i, 1); else a.routines.push(v); drawAct(); break; }
    case 'act-save': {
      const a = UI.ed.a, isNew = UI.ed.isNew; a.name = ($('#acName').value || '').trim() || 'Aktivität';
      if (UI.phaseBack && isNew && a.freq === 'weekly' && !('phaseOnly' in a)) a.phaseOnly = true;
      const an = $('#acAnchor'); if (an) a.anchor = an.value.trim();
      put(a); const ws = weekOf(todayStr()), plan = planOf(ws);
      if (plan) { const p = suggestWeek(ws, plan); p.confirmed = plan.confirmed; put(p); }
      runReconcile(); save(); closeSheet(); render(true);
      if (UI.phaseBack && isNew) {
        /* Aus „Anderes Pensum“ heraus angelegt: zurück dorthin, die neue Sportart gleich ausgewählt */
        const back = UI.phaseBack; UI.phaseBack = null;
        if (a.freq === 'weekly' && a.active !== false) back.goals[a.id] = { sessions: 1, weekMin: sessionMin(a) };
        setTimeout(() => { UI.ed = back; drawPhase(true); }, 400);
        break;
      }
      toast('Gespeichert' + (plan ? ' – Plan dieser Woche angepasst' : ''));
      break;
    }
    case 'act-del': if (confirm('„' + UI.ed.a.name + '“ löschen? Bisherige Einträge bleiben im Verlauf.')) { del(UI.ed.a.id); runReconcile(); save(); closeSheet(); render(true); } break;
    case 'avail': { const av = S.meta.avail.slice(), order = ['gut', 'knapp', 'nie']; av[+v] = order[(order.indexOf(av[+v]) + 1) % 3]; setMeta({ avail: av }); const plan = planOf(weekOf(todayStr())); if (plan) { const m = fixConflicts(plan); put(plan); if (m.length) toast('Verschoben: ' + m.join(', ')); } save(); render(true); break; }
    case 'idea': {
      const x = IDEAS.find(i => i.id === v);
      if (x.anchor) { const a = acts().find(z => z.freq === 'daily'); if (a) actSheet(a.id); }
      else { const t = ACT_TEMPLATES.find(z => z.name === x.tpl); if (t) actSheet(null, t); }
      break;
    }
    case 'ideano': setMeta({ ideasDone: (S.meta.ideasDone || []).concat(v) }); save(); render(true); break;
    case 'loc': locSheet(); break;
    case 'locset': setLoc(JSON.parse(v)); break;
    case 'locoff': setMeta({ loc: null }); save(); closeSheet(); render(true); break;
    case 'geo':
      if (!navigator.geolocation) { toast('Standort nicht verfügbar'); break; }
      navigator.geolocation.getCurrentPosition(async p => {
        const lat = +p.coords.latitude.toFixed(3), lon = +p.coords.longitude.toFixed(3);
        setLoc({ name: 'Aktueller Standort', lat, lon });
      }, () => toast('Standort wurde nicht freigegeben'), { timeout: 10000 });
      break;
    case 'sources': openSheet(closeBtn() + '<h2 class="stitle">Quellen</h2><ul class="sources">' + Object.values(SOURCES).map(s => '<li><a href="' + s.url + '" target="_blank" rel="noopener">' + esc(s.title) + '</a></li>').join('') + '</ul><p class="note">Rhythmo ersetzt keine ärztliche Beratung. Deine Rückenübungen richten sich nach deinem Orthopäden.</p>'); break;

    /* Routinen-Editor */
    case 'rt-pick': UI.ed.pick = true; drawRt(); break;
    case 'rt-pickoff': UI.ed.pick = false; drawRt(); break;
    case 'rt-addex': { const ex = EXERCISES[v]; UI.ed.r.steps.push(ex.type === 'time' ? { ex: v, sets: ex.sec >= 120 ? 1 : 2, sec: ex.sec } : { ex: v, sets: 3, reps: '8–12' }); UI.ed.pick = false; drawRt(); toast(ex.name + ' hinzugefügt'); break; }
    case 'rt-custom': UI.ed.r.steps.push({ name: '', type: 'reps', sets: 2, reps: '10' }); drawRt(); setTimeout(() => { const ins = document.querySelectorAll('.ed-step input.name'); if (ins.length) ins[ins.length - 1].focus(); }, 50); break;
    case 'rt-tpl': { const t = BACK_TEMPLATES[+v]; UI.ed.r.steps.push(JSON.parse(JSON.stringify(t))); drawRt(); break; }
    case 'rt-del': UI.ed.r.steps.splice(+v, 1); drawRt(); break;
    case 'rt-up': { const s = UI.ed.r.steps, i = +v; if (i > 0) { [s[i - 1], s[i]] = [s[i], s[i - 1]]; drawRt(); } break; }
    case 'rt-type': UI.ed.r.steps[+v].type = el.dataset.t; if (el.dataset.t === 'time' && !UI.ed.r.steps[+v].sec) UI.ed.r.steps[+v].sec = 30; drawRt(); break;
    case 'rt-sets': { const st = UI.ed.r.steps[+v]; st.sets = Math.max(1, Math.min(10, stepInfo(st).sets + +el.dataset.d)); drawRt(); break; }
    case 'rt-sec': { const st = UI.ed.r.steps[+v]; st.sec = Math.max(5, Math.min(900, stepInfo(st).sec + +el.dataset.d)); drawRt(); break; }
    case 'rt-rest': { const r = UI.ed.r; r.rest = Math.max(0, Math.min(300, (r.rest || (r.kind === 'back' ? 15 : 60)) + +v)); drawRt(); break; }
    case 'rt-save': {
      const r = UI.ed.r, n = $('#rtName'); if (n) r.name = n.value.trim() || r.name;
      r.steps = r.steps.filter(st => st.ex || (st.name || '').trim());
      put(r);
      if (UI.ed.isNew) { const str = acts(true).find(a => a.icon === 'dumbbell'); if (str && r.kind === 'strength' && confirm('Zu „' + str.name + '“ hinzufügen? Dann wird sie abwechselnd vorgeschlagen.')) { str.routines = (str.routines || []).concat(r.id); put(str); } }
      save(); closeSheet(); render(true); toast('Routine gespeichert');
      break;
    }
    case 'rt-remove': if (confirm('Routine „' + UI.ed.r.name + '“ löschen?')) { const id = UI.ed.r.id; del(id); acts(true).forEach(a => { if ((a.routines || []).includes(id)) { a.routines = a.routines.filter(x => x !== id); put(a); } }); save(); closeSheet(); render(true); } break;

    /* Push */
    case 'pushsetup': pushSheet(); break;
    case 'pushtoken': { const b = crypto.getRandomValues(new Uint8Array(24)); $('#puTok').value = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); break; }
    case 'pushconnect': {
      const url = $('#puUrl').value.trim().replace(/\/+$/, ''), token = $('#puTok').value.trim();
      if (!/^https:\/\//.test(url) || token.length < 16) { toast('Bitte https-Adresse und Token (mind. 16 Zeichen) eintragen'); break; }
      el.disabled = true;
      Push.test(url, token).then(() => { setMeta({ push: { url, token } }); save(); pushSheet('Verbunden. Erlaube jetzt Mitteilungen auf diesem Gerät.'); })
        .catch(err => { el.disabled = false; toast(err.message === 'Failed to fetch' ? 'Worker nicht erreichbar – Adresse prüfen' : err.message); });
      break;
    }
    case 'pushon': el.disabled = true; Push.enable().then(() => { pushSheet('Mitteilungen sind aktiv. Sende zum Testen eine Mitteilung.'); render(true); }).catch(err => { el.disabled = false; toast(err.message); }); break;
    case 'pushtest': Push.sendTest().then(r => { const n = Object.values(r.results || {}).filter(x => x === 201 || x === 200).length; toast(n ? 'Test gesendet – kommt gleich an' : 'Senden fehlgeschlagen: ' + JSON.stringify(r.results)); }).catch(err => toast(err.message)); break;
    case 'pushup': Push.upload().then(() => toast(Push.state.error ? 'Fehler: ' + Push.state.error : 'Erinnerungen aktualisiert')); break;
    case 'pushoff': Push.disable().then(() => { pushSheet(); render(true); }); break;
    case 'pushdisconnect': if (confirm('Push-Dienst trennen? Auf allen Geräten kommen dann keine Erinnerungen mehr.')) { Push.disable().finally(() => { setMeta({ push: { url: '', token: '' } }); save(); closeSheet(); render(true); }); } break;

    /* Sync */
    case 'syncnow': Sync.now(true); break;
    case 'syncsetup': go('me'); setTimeout(() => { const r = $('#syRepo'); if (r) { r.scrollIntoView({ block: 'center' }); r.focus(); } else { const s = $('#syStatus'); if (s) s.scrollIntoView({ block: 'center' }); } }, 30); break;
    case 'syncon': {
      const repo = $('#syRepo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, ''), tok = $('#syTok').value.trim();
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !tok) { toast('Bitte Repo (name/repo) und Token eingeben'); break; }
      el.disabled = true;
      Sync.test(repo, tok).then(r => {
        Sync.setCfg(Object.assign(Sync.cfg(), { repo, token: tok }));
        if (!r.private) toast('Achtung: Das Repo ist öffentlich');
        render(true); syncUi(); Sync.now(true);
      }).catch(err => { el.disabled = false; toast(err.message); });
      break;
    }
    case 'backups': openBackups(); break;
    case 'restore':
      Sync.loadAt(v).then(b => {
        const n = Object.values(b.items || {}).filter(x => x.t === 'log').length;
        if (!confirm('Diesen Stand übernehmen? Er enthält ' + n + ' Einträge. Deine aktuellen Daten werden ersetzt.')) return;
        return Sync.restore(v).then(() => { closeSheet(); runReconcile(); render(true); Push.schedule(); toast('Früherer Stand wiederhergestellt'); });
      }).catch(err => toast(err.message));
      break;
    case 'syncoff': if (confirm('Verbindung trennen? Die Daten auf diesem Gerät bleiben erhalten.')) { Sync.setCfg(Object.assign(Sync.cfg(), { repo: '', token: '' })); syncUi(); render(true); } break;
    case 'export': {
      const blob = new Blob([JSON.stringify({ format: 'rhythmo-sync', v: 1, saved: Date.now(), items: S.items, tomb: S.tomb, meta: Object.assign({}, S.meta, { push: { url: S.meta.push.url, token: '' } }) }, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'rhythmo-' + todayStr() + '.json';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      break;
    }
  }
});

/* Eingaben */
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'locQ') { locSearch(t.value); return; }
  if (UI.ed && UI.ed.kind === 'rt' && t.dataset.st != null) { const st = UI.ed.r.steps[+t.dataset.st]; if (t.type === 'checkbox') { st[t.dataset.k] = t.checked; drawRt(); } else st[t.dataset.k] = t.value; return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'lgDate' && UI.ed) { if (t.value) { UI.ed.date = t.value; drawLog(); } return; }
  if (t.dataset.meta) { setMeta({ [t.dataset.meta]: t.value }); save(); return; }
  if (t.dataset.metab) { setMeta({ [t.dataset.metab]: t.checked }); save(); if (t.dataset.metab === 'who') render(true); return; }
  if (t.dataset.metan) { setMeta({ [t.dataset.metan]: +t.value }); save(); render(true); return; }
  if (t.dataset.acb && UI.ed && UI.ed.kind === 'act') { UI.ed.a[t.dataset.acb] = t.checked; return; }
  if (t.id === 'importFile' && t.files[0]) {
    const f = t.files[0], rd = new FileReader();
    rd.onload = () => {
      try {
        const d = JSON.parse(rd.result);
        if (!d || d.format !== 'rhythmo-sync') throw new Error('Keine Rhythmo-Datei');
        const M = Sync.merge({ items: S.items, tomb: S.tomb, meta: S.meta }, d);
        S.items = M.items; S.tomb = M.tomb; S.meta = Object.assign({}, META_DEF, M.meta, { push: S.meta.push });
        runReconcile(); save(); render(true); toast('Daten ergänzt');
      } catch (err) { toast(err.message); }
    };
    rd.readAsText(f);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#player').hidden) return; closeSheet(); }
});
$('#main').addEventListener('scroll', e => { $('#top').classList.toggle('scrolled', e.target.scrollTop > 4); }, { passive: true });

/* Sheet wie bei iOS mit dem Finger nach unten wegziehen */
(function sheetDrag() {
  const sh = $('#sheet'), panel = sh.querySelector('.panel');
  let y0 = 0, dy = 0, on = false, live = false, t0 = 0;
  panel.addEventListener('touchstart', e => {
    on = false;
    if (sh.classList.contains('modal') || e.touches.length > 1 || (UI.ed && UI.ed.kind !== 'log')) return;
    if (!e.target.closest('.grab-zone') && (panel.scrollTop > 0 || e.target.closest('input, textarea, select'))) return;
    on = true; live = false; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now();
  }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (!on) return;
    dy = e.touches[0].clientY - y0;
    if (!live) { if (dy < -4 || panel.scrollTop > 0) { on = false; return; } if (dy < 6) return; live = true; panel.style.transition = 'none'; }
    e.preventDefault();
    panel.style.transform = 'translateY(' + Math.max(0, dy - 6) + 'px)';
  }, { passive: false });
  const end = () => {
    if (!on) return; on = false;
    if (!live) return;
    panel.style.transition = '';
    const go2 = dy > Math.min(150, panel.offsetHeight * 0.28) || (dy > 50 && Date.now() - t0 < 260);
    panel.style.transform = '';
    if (go2) closeSheet();
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
})();

/* Links aus Mitteilungen (#today, #week-next) */
function route(hash) {
  if (!hash) return;
  if (hash === '#week-next') { const ws = addDays(weekOf(todayStr()), 7); if (!planOf(ws)) { put(suggestWeek(ws)); save(); } UI.ws = ws; UI.wsKeep = true; go('week'); }
  else if (hash === '#today') go('today');
  history.replaceState(null, '', location.pathname);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'open') route(new URL(e.data.url).hash); });

/* ---------- Start ---------- */
load();
Icons.hydrate();
runReconcile();
render();
route(location.hash);
if (Sync.enabled()) Sync.now(false);
loadWeather(false).then(w => { if (w) { render(true); } }).catch(() => { /* offline */ });
Push.schedule(2500);
Push.refresh();
let lastDay = todayStr();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (Sync.enabled()) Sync.now(false);
  if (todayStr() !== lastDay) { lastDay = todayStr(); runReconcile(); render(true); }
  loadWeather(false).then(w => { if (w && !sheetOpen()) render(true); }).catch(() => { /* offline */ });
  Push.schedule(2000);
});
window.addEventListener('online', () => { if (Sync.enabled()) Sync.now(false); });
setInterval(syncUi, 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* egal */ });

/* Neue Version: Sobald der Service Worker eine neue Fassung übernommen hat, einen Hinweis zeigen. */
(function () {
  if (!('serviceWorker' in navigator) || location.protocol.indexOf('http') !== 0) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || document.getElementById('updBar')) return;
    const b = document.createElement('button');
    b.id = 'updBar'; b.className = 'glass'; b.setAttribute('role', 'status');
    b.innerHTML = Icons.svg('sync') + '<span>Neue Version verfügbar</span><b>Neu laden</b>';
    b.addEventListener('click', () => location.reload());
    document.body.appendChild(b);
  });
  const check = () => navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => { /* offline */ });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 30 * 60 * 1000);
})();

/* Kein Zoom per Doppeltipp (iOS): touch-action allein greift nicht überall. Beim zweiten schnellen Tippen
   wird das Standardverhalten (Zoom) unterdrückt und der Klick selbst ausgelöst, damit schnelles Tippen weiter funktioniert. */
(function noDoubleTapZoom() {
  let start = null, last = 0;
  document.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    const t = e.changedTouches[0];
    if (!start || e.touches.length || !t || Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10 || e.timeStamp - start.t > 400) { start = null; return; }
    start = null;
    const quick = e.timeStamp - last < 350;
    last = e.timeStamp;
    if (!quick || !e.cancelable || e.target.closest('input, textarea, select, [contenteditable], .leaflet-container')) return;
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY }));
  }, { passive: false });
})();
