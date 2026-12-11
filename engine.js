'use strict';
/* Rhythmo – Datenmodell, Datumsrechnung, Wochenplanung, Neuverteilung, Wetter und Erinnerungsplan */

/* ---------- Datum (lokal, als 'YYYY-MM-DD') ---------- */
const pad = n => String(n).padStart(2, '0');
const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
const todayStr = () => ds(new Date());
const dow = s => (pd(s).getDay() + 6) % 7;            /* 0 = Montag */
const weekOf = s => addDays(s, -dow(s));             /* Montag der Woche */
const weekDates = ws => Array.from({ length: 7 }, (_, i) => addDays(ws, i));
const dayDiff = (a, b) => Math.round((pd(b) - pd(a)) / 86400000);
const uid = p => (p || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const round5 = n => Math.max(5, Math.round(n / 5) * 5);

/* ---------- Zustand ---------- */
const STORE = 'rh.v1';
let S = { items: {}, tomb: {}, meta: {} };
const META_DEF = {
  m: 0,
  avail: ['gut', 'gut', 'gut', 'gut', 'gut', 'gut', 'gut'],   /* Standard je Wochentag Mo–So */
  planDay: 6, planTime: '18:00',                               /* Sonntag 18 Uhr: Wochenvorschlag */
  morning: '07:30', evening: '20:00',
  nMorning: true, nEvening: true, nPlan: true,
  equip: { body: true, db: true, band: true, mat: true, gym: false },
  loc: null, push: { url: '', token: '' },
  who: true, setup: false
};

function load() {
  try { const j = JSON.parse(localStorage.getItem(STORE) || 'null'); if (j && j.items) S = j; } catch (e) { /* leer */ }
  S.tomb = S.tomb || {};
  S.meta = Object.assign({}, META_DEF, S.meta || {});
  S.meta.equip = Object.assign({}, META_DEF.equip, S.meta.equip || {});
  S.meta.push = Object.assign({}, META_DEF.push, S.meta.push || {});
  if (!Object.keys(S.items).length) seed();
}
function persist() { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* voll/privat */ } }
function seed() {
  const t = Date.now();
  STARTER_ACTS.forEach(a => { S.items[a.id] = Object.assign({ t: 'act', active: true, m: t }, JSON.parse(JSON.stringify(a))); });
  STARTER_ROUTINES.forEach(r => { S.items[r.id] = Object.assign({ t: 'rt', m: t }, JSON.parse(JSON.stringify(r))); });
  S.meta.m = t;
}
function put(it) { it.m = Date.now(); S.items[it.id] = it; delete S.tomb[it.id]; return it; }
function del(id) { delete S.items[id]; S.tomb[id] = Date.now(); }
function setMeta(patch) { Object.assign(S.meta, patch, { m: Date.now() }); }

const all = t => Object.values(S.items).filter(x => x.t === t);
/* acts(): aktive Aktivitäten, für die Woche ws mit einer laufenden Phase verrechnet; acts(true): alle, unverändert (zum Bearbeiten) */
const acts = (incl, ws) => { const l = all('act').filter(a => incl || a.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0)); return incl ? l : inPhase(l, ws); };
const actById = id => S.items[id];
const routine = id => S.items[id];
const logs = () => all('log');
const logsOn = d => logs().filter(l => l.date === d);
const logsInWeek = ws => { const e = addDays(ws, 7); return logs().filter(l => l.date >= ws && l.date < e); };
const planOf = ws => S.items['p_' + ws] || null;

/* ---------- Zeitweise anderes Pensum ----------
   S.meta.phase = { until: 'YYYY-MM-DD' (Sonntag der letzten Woche) oder null (bis zum Beenden), goals: { actId: { weekMin, sessions } } }
   Solange die Phase läuft, gelten nur die dort gewählten Wochenziele mit eigenem Umfang; alle anderen Wochenziele ruhen.
   Keine Auswahl = Sportpause. Tägliche Gewohnheiten bleiben unberührt. Aktivitäten mit phaseOnly gelten nur in einer Phase. Danach gilt automatisch wieder das normale Pensum. */
function phaseAt(ws) {
  const p = S.meta.phase;
  if (!p || !p.goals) return null;
  return p.until && (ws || weekOf(todayStr())) > p.until ? null : p;
}
function inPhase(list, ws) {
  const p = phaseAt(ws);
  if (!p) return list.filter(a => !a.phaseOnly);   /* nur fürs zeitweise Pensum angelegt: ruht sonst */
  return list.filter(a => a.freq !== 'weekly' || p.goals[a.id]).map(a => a.freq === 'weekly' ? Object.assign({}, a, p.goals[a.id]) : a);
}
/* Aktivität mit dem Umfang, der in Woche ws gilt (null, wenn sie dort ruht) */
const actIn = (id, ws) => { const a = actById(id); return a ? inPhase([a], ws)[0] || null : null; };

/* ---------- Fortschritt ---------- */
function weekProgress(a, ws) {
  const L = logsInWeek(ws).filter(l => l.act === a.id);
  const min = L.reduce((s, l) => s + (l.min || 0), 0);
  if (a.freq === 'daily') {
    const days = new Set(L.map(l => l.date)).size;
    const until = Math.min(7, Math.max(1, dayDiff(ws, todayStr()) + 1));
    return { min, done: days, goal: 7, sofar: ws > todayStr() ? 0 : until, pct: days / 7, unit: 'Tage' };
  }
  return { min, done: min, goal: a.weekMin || 0, sessions: L.length, pct: a.weekMin ? Math.min(1, min / a.weekMin) : 0, unit: 'Min.' };
}
const doneToday = (a, d) => logs().some(l => l.act === a.id && l.date === (d || todayStr()));
function streak(a) {
  let d = todayStr(), n = 0;
  const set = new Set(logs().filter(l => l.act === a.id).map(l => l.date));
  if (!set.has(d)) d = addDays(d, -1);
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
function bestStreak(a) {
  const dates = [...new Set(logs().filter(l => l.act === a.id).map(l => l.date))].sort();
  let best = 0, cur = 0, prev = null;
  dates.forEach(d => { cur = prev && dayDiff(prev, d) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
  return best;
}
/* Ausdauer-Minuten (für die WHO-Einordnung) */
const isCardio = a => a && (a.cardio || CARDIO_ICONS.includes(a.icon));
function cardioMin(ws) { return logsInWeek(ws).filter(l => isCardio(actById(l.act))).reduce((s, l) => s + (l.min || 0), 0); }

/* ---------- Verfügbarkeit ---------- */
function level(plan, d) {
  if (plan && plan.avail && plan.avail[d]) return plan.avail[d];
  return S.meta.avail[dow(d)] || 'gut';
}

/* ---------- Wetter (Open-Meteo) ---------- */
let WX = null;
try { WX = JSON.parse(localStorage.getItem('rh.wx') || 'null'); } catch (e) { WX = null; }
async function loadWeather(force) {
  const loc = S.meta.loc;
  if (!loc) return null;
  if (!force && WX && WX.lat === loc.lat && WX.lon === loc.lon && Date.now() - WX.at < 3 * 3600000) return WX;
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max' +
    '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&timezone=auto&forecast_days=10';
  const r = await fetch(url);
  if (!r.ok) throw new Error('Wetter nicht verfügbar');
  const j = await r.json();
  const days = {};
  j.daily.time.forEach((d, i) => {
    days[d] = { code: j.daily.weather_code[i], tmax: j.daily.temperature_2m_max[i], tmin: j.daily.temperature_2m_min[i],
      pp: j.daily.precipitation_probability_max[i] || 0, rain: j.daily.precipitation_sum[i] || 0, wind: j.daily.wind_speed_10m_max[i] || 0, hours: [] };
  });
  j.hourly.time.forEach((t, i) => {
    const d = t.slice(0, 10), h = +t.slice(11, 13);
    if (days[d]) days[d].hours[h] = { t: j.hourly.temperature_2m[i], pp: j.hourly.precipitation_probability[i] || 0, mm: j.hourly.precipitation[i] || 0, code: j.hourly.weather_code[i] };
  });
  WX = { at: Date.now(), lat: loc.lat, lon: loc.lon, days };
  try { localStorage.setItem('rh.wx', JSON.stringify(WX)); } catch (e) { /* egal */ }
  return WX;
}
const wxDay = d => (WX && WX.days && WX.days[d]) || null;
/* Eignung fürs Draußen-Training: 1 = ideal, 0 = schlecht */
function wxScore(w) {
  if (!w) return null;
  let s = 1;
  if (w.pp >= 70 || w.rain >= 4) s -= 0.75; else if (w.pp >= 40 || w.rain >= 1) s -= 0.35;
  if (w.tmax < 0) s -= 0.45; else if (w.tmax < 4) s -= 0.25;
  if (w.tmax > 31) s -= 0.3;
  if (w.wind > 40) s -= 0.3; else if (w.wind > 28) s -= 0.12;
  if ([71, 73, 75, 77, 85, 86, 56, 57, 66, 67].includes(w.code)) s -= 0.3;   /* Schnee, gefrierender Regen */
  return Math.max(0, Math.min(1, s));
}
/* Bestes 2-Stunden-Fenster zwischen 7 und 20 Uhr (ab jetzt, wenn heute) */
function bestWindow(d, len) {
  const w = wxDay(d);
  if (!w || !w.hours.length) return null;
  len = len || 2;
  const now = new Date(), isToday = d === todayStr();
  let best = null;
  for (let h = 7; h + len <= 20; h++) {
    if (isToday && h <= now.getHours()) continue;
    const hs = w.hours.slice(h, h + len);
    if (hs.length < len || hs.some(x => !x)) continue;
    const pp = Math.max(...hs.map(x => x.pp)), mm = hs.reduce((s, x) => s + x.mm, 0), t = hs.reduce((s, x) => s + x.t, 0) / len;
    const sc = (pp < 25 && mm < 0.2 ? 2 : 0) - pp / 50 - mm + Math.min(t, 22) / 10;
    if (!best || sc > best.sc) best = { h, sc, pp, t, dry: pp < 25 && mm < 0.2 };
  }
  return best;
}
function wxIcon(code) {
  if (code == null) return 'cloud';
  if (code <= 1) return 'sun';
  if (code <= 3) return 'cloudSun';
  if (code <= 48) return 'cloud';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}
function wxText(w) {
  if (!w) return '';
  const t = Math.round(w.tmax) + '°';
  if (w.pp >= 60 || w.rain >= 3) return 'Regen ' + w.pp + ' %, ' + t;
  if (w.pp >= 30) return 'evtl. Schauer, ' + t;
  return (w.code <= 1 ? 'sonnig, ' : 'trocken, ') + t;
}

/* ---------- Präferenzen aus dem Verlauf: an welchen Wochentagen klappt was? ---------- */
function dayPrefs(actId) {
  const c = [0, 0, 0, 0, 0, 0, 0];
  const since = addDays(todayStr(), -84);
  logs().filter(l => l.act === actId && l.date >= since).forEach(l => { c[dow(l.date)]++; });
  const mx = Math.max(...c);
  return mx ? c.map(x => x / mx) : c;
}

/* ---------- Wochenplanung ----------
   Wochenziele werden in Einheiten zerlegt und auf die freien Tage verteilt.
   Bewertet werden: Verfügbarkeit, Abstand zwischen Einheiten (Kraft nicht an Folgetagen), höchstens eine
   größere Einheit pro Tag, Wetter bei Draußen-Aktivitäten, bewährte Wochentage – und ein leichter Vorzug
   für frühe Tage, damit Puffer für Ausfälle bleibt. */
function sessionMin(a) { return round5((a.weekMin || 0) / Math.max(1, a.sessions || 1)); }

function needed(a, ws, fromDate, plan) {
  /* Was ist für diese Woche noch offen, abzüglich erledigter und bereits fest eingeplanter Einheiten? */
  const prog = weekProgress(a, ws);
  let restMin = Math.max(0, (a.weekMin || 0) - prog.min);
  if (plan) plan.slots.filter(s => s.act === a.id && !s.done && s.date >= fromDate && s.fixed).forEach(s => { restMin -= s.min; });
  restMin = Math.max(0, restMin);
  if (restMin < 10) return [];
  const per = sessionMin(a);
  const n = Math.max(1, Math.round(restMin / per));
  const each = round5(restMin / n);
  return Array.from({ length: n }, () => ({ act: a.id, min: Math.max(10, each) }));
}

function slotCost(assign, ctx) {
  /* assign: [{act, min, date}] – ctx: {levels, wx, prefs, today, hour, fixed} */
  let c = 0;
  const all = assign.concat(ctx.fixed);
  const byDay = {};
  all.forEach(s => { (byDay[s.date] = byDay[s.date] || []).push(s); });
  assign.forEach(s => {
    const lv = ctx.levels[s.date], a = actById(s.act);
    if (lv === 'nie') c += 100;
    if (lv === 'knapp') c += s.min > 30 ? 4 + (s.min - 30) / 10 : 0.6;
    if (a && a.outdoor && ctx.wx[s.date] != null) c += (1 - ctx.wx[s.date]) * 4;
    const p = ctx.prefs[s.act]; if (p) c -= p[dow(s.date)] * 0.7;
    c += ctx.idx[s.date] * 0.06;
    if (s.date === ctx.today && ctx.hour >= 18) c += 3;
    if (s.date === ctx.today && ctx.hour >= 21) c += 50;
  });
  Object.keys(byDay).forEach(d => {
    const L = byDay[d];
    if (L.length > 1) {
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        if (L[i].act === L[j].act) c += 8;
        else c += (L[i].min + L[j].min > 75 ? 3 : 1.6);
      }
    }
  });
  /* Abstände pro Aktivität */
  const byAct = {};
  all.forEach(s => { (byAct[s.act] = byAct[s.act] || []).push(ctx.idx[s.date] != null ? ctx.idx[s.date] : dayDiff(ctx.dates[0], s.date)); });
  Object.keys(byAct).forEach(id => {
    const xs = byAct[id].sort((a, b) => a - b), a = actById(id);
    for (let i = 1; i < xs.length; i++) {
      const g = xs[i] - xs[i - 1];
      if (g === 1) c += (a && a.icon === 'dumbbell') ? 3.5 : 0.5;
    }
    if (xs.length >= 2) {
      const ideal = 7 / xs.length;
      for (let i = 1; i < xs.length; i++) c += Math.pow(xs[i] - xs[i - 1] - ideal, 2) * 0.12;
    }
  });
  return c;
}

/* Verteilung: vollständige Suche für bis zu 7 Einheiten, sonst schrittweise */
function distribute(sessions, dates, ctx) {
  const cand = dates.filter(d => ctx.levels[d] !== 'nie');
  if (!sessions.length) return [];
  if (!cand.length) return null;
  const K = sessions.length;
  let best = null, bestC = Infinity;
  if (K <= 6 && Math.pow(cand.length, K) <= 200000) {
    const idx = new Array(K).fill(0);
    for (;;) {
      const asg = sessions.map((s, i) => ({ act: s.act, min: s.min, date: cand[idx[i]] }));
      /* Symmetrie gleicher Aktivität brechen: nur aufsteigende Tage */
      let ok = true;
      for (let i = 1; i < K; i++) if (sessions[i].act === sessions[i - 1].act && idx[i] < idx[i - 1]) { ok = false; break; }
      if (ok) { const c = slotCost(asg, ctx); if (c < bestC) { bestC = c; best = asg; } }
      let k = K - 1;
      while (k >= 0 && ++idx[k] >= cand.length) { idx[k] = 0; k--; }
      if (k < 0) break;
    }
    return best;
  }
  const placed = [];
  sessions.forEach(s => {
    let bd = null, bc = Infinity;
    cand.forEach(d => { const c = slotCost(placed.concat([{ act: s.act, min: s.min, date: d }]), ctx); if (c < bc) { bc = c; bd = d; } });
    placed.push({ act: s.act, min: s.min, date: bd });
  });
  return placed;
}

function planCtx(ws, plan, fixed) {
  const dates = weekDates(ws), today = todayStr();
  const levels = {}, wx = {}, idx = {};
  dates.forEach((d, i) => { levels[d] = level(plan, d); const w = wxDay(d); wx[d] = w ? wxScore(w) : null; idx[d] = i; });
  const prefs = {};
  acts(false, ws).forEach(a => { prefs[a.id] = dayPrefs(a.id); });
  return { dates, levels, wx, idx, prefs, today, hour: new Date().getHours(), fixed: fixed || [] };
}

/* Vorschlag für eine Woche erzeugen (ersetzt nicht fixierte, offene Einheiten ab fromDate) */
function suggestWeek(ws, keepPlan) {
  const today = todayStr();
  const from = ws > today ? ws : today;
  const old = keepPlan || planOf(ws);
  const kept = old ? old.slots.filter(s => s.done || (s.fixed && s.date >= from)) : [];
  const plan = { t: 'plan', id: 'p_' + ws, week: ws, avail: Object.assign({}, old && old.avail || {}), slots: kept.map(s => Object.assign({}, s)),
    confirmed: false, notes: [] };
  const sessions = [];
  acts(false, ws).filter(a => a.freq === 'weekly').forEach(a => { needed(a, ws, from, plan).forEach(s => sessions.push(s)); });
  const dates = weekDates(ws).filter(d => d >= from);
  const fixed = plan.slots.filter(s => s.date >= from && !s.done);
  const ctx = planCtx(ws, plan, fixed);
  const res = distribute(sessions, dates, ctx);
  if (res) res.forEach(s => plan.slots.push({ id: uid('s'), act: s.act, date: s.date, min: s.min }));
  else if (sessions.length) plan.notes.push('Diese Woche ist kein Tag mehr frei.');
  plan.slots.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return plan;
}

/* Bester Ersatztag für eine einzelne Einheit (für „Verschieben“) */
function bestDays(plan, slot, exclude) {
  const ws = plan.week, today = todayStr();
  const dates = weekDates(ws).filter(d => d >= today && d !== exclude);
  const others = plan.slots.filter(s => s.id !== slot.id && !s.done && s.date >= today);
  const ctx = planCtx(ws, plan, others);
  return dates.map(d => ({ d, c: slotCost([{ act: slot.act, min: slot.min, date: d }], ctx), lv: ctx.levels[d] }))
    .filter(x => x.lv !== 'nie').sort((a, b) => a.c - b.c);
}

/* ---------- Abgleich: verpasste Einheiten neu verteilen, Überschuss kürzen, Erledigtes verknüpfen ----------
   Läuft beim Start und nach jeder Änderung. Gibt Meldungen zurück („Rad von Di auf Do verschoben“). */
function reconcile(ws) {
  const plan = planOf(ws);
  if (!plan) return [];
  const today = todayStr(), msgs = [];
  let changed = false;
  const L = logsInWeek(ws);
  /* 1. Erledigtes mit geplanten Einheiten verknüpfen (gleicher Tag zuerst, sonst nächste offene) */
  const used = new Set(plan.slots.filter(s => s.done).map(s => s.done));
  plan.slots.forEach(s => { if (s.done && !S.items[s.done]) { delete s.done; changed = true; } });
  L.filter(l => !used.has(l.id) && actById(l.act) && actById(l.act).freq === 'weekly').sort((a, b) => a.date < b.date ? -1 : 1).forEach(l => {
    const open = plan.slots.filter(s => s.act === l.act && !s.done);
    const hit = open.find(s => s.date === l.date) || open.filter(s => s.date >= l.date).sort((a, b) => a.date < b.date ? -1 : 1)[0] ||
      open.filter(s => s.date < l.date).sort((a, b) => a.date > b.date ? -1 : 1)[0];
    if (hit) { hit.done = l.id; if (hit.date !== l.date) { hit.was = hit.was || hit.date; hit.date = l.date; } used.add(l.id); changed = true; }
  });
  /* 2. Verpasste Einheiten (vor heute, nicht erledigt) auf freie Tage verschieben */
  const missed = plan.slots.filter(s => !s.done && s.date < today);
  missed.forEach(s => {
    const opts = bestDays(plan, s, null).filter(x => x.c < 40);
    const from = s.date;
    if (opts.length) {
      s.was = s.was || from; s.date = opts[0].d; s.auto = 1;
      const a = actById(s.act);
      msgs.push((a ? a.name : 'Einheit') + ' von ' + DAYS_SHORT[dow(from)] + ' auf ' + DAYS[dow(s.date)] + ' verschoben');
    } else {
      plan.slots = plan.slots.filter(x => x !== s);
      const a = actById(s.act);
      msgs.push((a ? a.name : 'Einheit') + ' vom ' + DAYS[dow(from)] + ' passt diese Woche nicht mehr – kein Problem.');
    }
    changed = true;
  });
  /* 3. Ziel schon erreicht oder übertroffen: übrige offene Einheiten dieser Aktivität kürzen/entfernen */
  acts(false, ws).filter(a => a.freq === 'weekly').forEach(a => {
    let rest = Math.max(0, (a.weekMin || 0) - weekProgress(a, ws).min);
    plan.slots.filter(s => s.act === a.id && !s.done && s.date >= today).sort((x, y) => x.date < y.date ? -1 : 1).forEach(s => {
      if (rest < 10) { plan.slots = plan.slots.filter(x => x !== s); changed = true; return; }
      if (s.min > rest) { s.min = round5(rest); changed = true; }
      rest -= s.min;
    });
  });
  /* 4. Einheiten von inaktiven, gelöschten oder in einer Phase ruhenden Aktivitäten entfernen */
  const before = plan.slots.length, live = new Set(acts(false, ws).map(a => a.id));
  plan.slots = plan.slots.filter(s => s.done || live.has(s.act));
  if (plan.slots.length !== before) changed = true;
  if (changed) { plan.slots.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); put(plan); }
  return msgs;
}

/* ---------- Training: Dauer, letzte Leistung, Steigerung ---------- */
function stepInfo(st) {
  const ex = st.ex ? EXERCISES[st.ex] : null;
  return {
    name: st.name || (ex ? ex.name : 'Übung'),
    type: st.type || (ex ? ex.type : 'reps'),
    side: st.side != null ? st.side : !!(ex && ex.side),
    sec: st.sec || (ex && ex.sec) || 30,
    reps: st.reps || '10',
    sets: st.sets || 1,
    load: !!(ex && ex.load),
    unit: (ex && ex.loadUnit) || 'kg',
    cues: (ex && ex.cues) || [],
    note: st.note || (ex && ex.note) || '',
    group: ex ? ex.group : ''
  };
}
function routineMinutes(r) {
  if (!r || !r.steps.length) return 0;
  const rest = r.rest || (r.kind === 'back' ? 15 : 60);
  let s = 0;
  r.steps.forEach(st => {
    const i = stepInfo(st), mult = i.side ? 2 : 1;
    const work = i.type === 'time' ? i.sec : (st.ex === 'warmup' ? 300 : 40);
    s += i.sets * work * mult + Math.max(0, i.sets - 1) * rest + 20;
  });
  return Math.max(1, Math.round(s / 60));
}
/* Letzte Leistung je Übung (für Gewichtsvorschlag) */
function lastPerf(exKey, stepName) {
  const L = logs().filter(l => l.sets && l.sets.length).sort((a, b) => (b.at || 0) - (a.at || 0));
  for (const l of L) {
    const sets = l.sets.filter(x => (exKey && x.ex === exKey) || (!exKey && x.name === stepName));
    if (sets.length) return { date: l.date, sets };
  }
  return null;
}
function suggestLoad(st) {
  const i = stepInfo(st);
  const lp = lastPerf(st.ex, i.name);
  if (!lp) return null;
  const w = lp.sets.map(x => x.w).filter(x => x != null && x !== '');
  const top = parseInt(String(i.reps).split(/[–-]/).pop(), 10);
  const lastW = w.length ? w[w.length - 1] : null;
  const allTop = top && lp.sets.every(x => (x.r || 0) >= top);
  let next = lastW, up = false;
  if (allTop && lastW != null && i.unit === 'kg') { next = Math.round((+lastW + (lastW >= 10 ? 2 : 1)) * 2) / 2; up = true; }
  return { last: lp, lastW, next, up, allTop: !!allTop };
}

/* ---------- Erinnerungsplan für den Push-Dienst (nächste 7 Tage) ---------- */
function atTime(d, hhmm) { const [h, m] = (hhmm || '08:00').split(':').map(Number); const x = pd(d); x.setHours(h, m, 0, 0); return x.getTime(); }
function dayItems(d) {
  const ws = weekOf(d), plan = planOf(ws);
  const daily = acts().filter(a => a.freq === 'daily');
  const slots = plan ? plan.slots.filter(s => s.date === d) : [];
  return { daily, slots };
}
function buildSchedule() {
  const out = [], now = Date.now(), today = todayStr(), M = S.meta;
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    const { daily, slots } = dayItems(d);
    const parts = slots.filter(s => !s.done).map(s => {
      const a = actById(s.act); if (!a) return '';
      let t = a.name + ' ' + s.min + ' Min.';
      if (a.outdoor) { const w = wxDay(d); if (w && i <= 2) t += ' (' + wxText(w) + ')'; }
      return t;
    }).filter(Boolean);
    const habits = daily.filter(a => !doneToday(a, d));
    if (M.nMorning) {
      const t = atTime(d, M.morning);
      if (t > now && (parts.length || habits.length)) {
        const body = parts.length ? 'Heute: ' + parts.join(' · ') + (habits.length ? ' · ' + habits.map(a => a.name).join(', ') : '')
          : 'Heute stehen nur ' + habits.map(a => a.name + ' (' + a.min + ' Min.)').join(', ') + ' an.';
        out.push({ t, tag: 'm-' + d, title: parts.length ? 'Dein Tag mit Rhythmo' : 'Kleiner Schritt heute', body, url: './#today' });
      }
    }
    if (M.nEvening) {
      const t = atTime(d, M.evening);
      const openSlots = slots.filter(s => !s.done);
      if (t > now && (habits.length || openSlots.length)) {
        const hb = habits.map(a => a.name + (a.anchor ? ' – ' + a.anchor : ''));
        let body;
        if (habits.length && !openSlots.length) body = 'Noch offen: ' + hb.join(', ') + '. ' + habits.map(a => a.min).reduce((x, y) => x + y, 0) + ' Minuten reichen.';
        else if (openSlots.length && !habits.length) body = openSlots.map(s => actById(s.act) ? actById(s.act).name : '').join(', ') + ' heute nicht geschafft? Tippe, um zu verschieben.';
        else body = 'Noch offen: ' + hb.concat(openSlots.map(s => actById(s.act) ? actById(s.act).name : '')).join(', ') + '.';
        out.push({ t, tag: 'e-' + d, title: 'Abend-Check', body, url: './#today' });
      }
    }
    if (M.nPlan && dow(d) === M.planDay) {
      const t = atTime(d, M.planTime), nws = weekOf(addDays(d, 1));
      const np = planOf(nws);
      if (t > now && !(np && np.confirmed)) out.push({ t, tag: 'p-' + nws, title: 'Neue Woche planen', body: 'Dein Vorschlag für nächste Woche ist fertig – kurz anpassen und los.', url: './#week-next' });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
