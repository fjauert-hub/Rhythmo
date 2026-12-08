'use strict';
/* Rhythmo – Training durchführen: Schritt für Schritt mit Timer, Pausen, Gewicht und Wiederholungen */
const Player = (() => {
  let P = null, tick = null, audio = null;
  const el = () => document.getElementById('player');
  const icn = n => Icons.svg(n);
  const escH = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function beep(f, d, v) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f || 880; o.type = 'sine';
      g.gain.setValueAtTime(v || 0.18, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + (d || 0.18));
      o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + (d || 0.18));
    } catch (e) { /* kein Ton */ }
    if (navigator.vibrate) navigator.vibrate(60);
  }
  async function wake(on) {
    try {
      if (on && 'wakeLock' in navigator) P.wl = await navigator.wakeLock.request('screen');
      else if (!on && P && P.wl) { P.wl.release(); P.wl = null; }
    } catch (e) { /* nicht verfügbar */ }
  }

  function build(r) {
    const seq = [], rest = r.rest != null ? r.rest : (r.kind === 'back' ? 15 : 60);
    r.steps.forEach((st, si) => {
      const inf = stepInfo(st);
      for (let set = 1; set <= inf.sets; set++) {
        const sides = inf.side && inf.type === 'time' ? ['links', 'rechts'] : [null];
        sides.forEach((side, k) => {
          seq.push({ kind: 'work', si, set, side, inf, st });
          if (side === 'links') seq.push({ kind: 'rest', sec: 5, sw: true });
          void k;
        });
        if (st.ex !== 'warmup' && rest > 0) seq.push({ kind: 'rest', sec: rest });
      }
    });
    while (seq.length && seq[seq.length - 1].kind === 'rest') seq.pop();
    return seq;
  }

  function start(rtId, opt) {
    const r = routine(rtId);
    if (!r || !r.steps.length) { toast('Diese Routine hat noch keine Übungen'); return; }
    let a = actOfRoutine(r.id);
    if (opt && opt.slot) { const plan = planOf(weekOf(todayStr())); const s = plan && plan.slots.find(x => x.id === opt.slot); if (s) a = actById(s.act); }
    P = { r, a, slot: opt && opt.slot, seq: build(r), i: 0, t0: Date.now(), rec: {}, w: {}, reps: {}, end: 0, left: 0, run: false, wl: null };
    r.steps.forEach((st, si) => {
      const sg = stepInfo(st).load ? suggestLoad(st) : null;
      P.w[si] = sg ? (sg.next != null ? sg.next : sg.lastW) : (stepInfo(st).unit === 'kg' ? 5 : '');
      P.sug = P.sug || {}; P.sug[si] = sg;
      const top = parseInt(String(stepInfo(st).reps).split(/[–-]/).pop(), 10);
      P.reps[si] = isNaN(top) ? 10 : top;
    });
    /* Ton auf iOS nur nach einem Tippen erlaubt: hier (aus dem Start-Tippen heraus) freischalten */
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
    const box = el();
    box.className = a ? 'c-' + a.color : '';
    box.hidden = false;
    wake(true);
    enter();
    clearInterval(tick); tick = setInterval(update, 200);
  }
  function close() {
    clearInterval(tick); tick = null;
    wake(false);
    const box = el();
    box.classList.add('out');
    setTimeout(() => { box.hidden = true; box.classList.remove('out'); box.innerHTML = ''; P = null; }, 280);
  }

  function cur() { return P.seq[P.i]; }
  function enter() {
    const it = cur();
    P.run = false; P.left = 0;
    if (it && it.kind === 'rest') { P.left = it.sec; P.end = Date.now() + it.sec * 1000; P.run = true; }
    else if (it && it.inf.type === 'time') { P.left = it.inf.sec; }
    draw();
  }
  function next() { if (P.i < P.seq.length - 1) { P.i++; enter(); } else finish(); }
  function prev() { if (P.i > 0) { P.i--; while (P.i > 0 && cur().kind === 'rest') P.i--; enter(); } }

  function ringHtml(total, left) {
    const C = 2 * Math.PI * 54, f = total ? Math.max(0, left / total) : 0;
    return '<svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54" stroke-width="9"/><circle class="fg" cx="60" cy="60" r="54" stroke-width="9" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - f)).toFixed(1) + '"/></svg>';
  }
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : String(s); };
  function nextName() {
    for (let j = P.i + 1; j < P.seq.length; j++) if (P.seq[j].kind === 'work') return P.seq[j];
    return null;
  }
  function draw() {
    const box = el(), it = cur();
    if (!it) return;
    const works = P.seq.filter(x => x.kind === 'work').length, doneW = P.seq.slice(0, P.i).filter(x => x.kind === 'work').length;
    const exIdx = it.kind === 'work' ? it.si + 1 : (nextName() ? nextName().si + 1 : P.r.steps.length);
    let h = '<div class="pl-top"><button class="ibtn neutral" data-pl="quit" aria-label="Beenden">' + icn('xmark') + '</button><div class="grow">' + escH(P.r.name) +
      '<small><span id="plEl">0:00</span> · Übung ' + exIdx + ' von ' + P.r.steps.length + '</small></div><span style="width:34px"></span></div>' +
      '<div class="pl-prog"><i style="width:' + (doneW / works * 100).toFixed(1) + '%"></i></div><div class="pl-main">';
    let acts = '';
    if (it.kind === 'rest') {
      const nx = nextName();
      h += '<div class="pl-kind">' + (it.sw ? 'Seite wechseln' : 'Pause') + '</div><div class="pl-ring pl-rest">' + ringHtml(it.sec, P.left) + '<div class="num"><div><span id="plNum">' + mmss(P.left) + '</span><small>Sekunden</small></div></div></div>' +
        (nx ? '<div class="pl-set">Gleich: <b>' + escH(nx.inf.name) + '</b>' + (nx.side ? ' (' + nx.side + ')' : '') + ' · Satz ' + nx.set + '/' + nx.inf.sets + '</div>' : '');
      acts = '<button class="btn" data-pl="more">+15 s</button><button class="btn primary" data-pl="next">' + icn('skip') + 'Weiter</button>';
    } else {
      const inf = it.inf;
      h += '<div class="pl-kind">' + escH(inf.group || (P.r.kind === 'back' ? 'Rückenübung' : 'Übung')) + '</div><h2 class="pl-name">' + escH(inf.name) + '</h2>' +
        '<div class="pl-set">Satz ' + it.set + ' von ' + inf.sets + (it.side ? ' · <b>' + it.side + '</b>' : inf.side ? ' · je Seite' : '') + '</div>';
      if (inf.type === 'time') {
        h += '<div class="pl-ring">' + ringHtml(inf.sec, P.left) + '<div class="num"><div><span id="plNum">' + mmss(P.left) + '</span><small>' + (P.run ? 'läuft' : 'bereit') + '</small></div></div></div>';
        acts = '<button class="btn" data-pl="prev"' + (P.i ? '' : ' disabled') + '>' + icn('back') + '</button>' +
          (P.run ? '<button class="btn primary" data-pl="pause">' + icn('pause') + 'Pause</button>' : '<button class="btn primary" data-pl="go">' + icn('play') + (P.left < inf.sec ? 'Weiter' : 'Start') + '</button>') +
          '<button class="btn" data-pl="next">' + icn('skip') + '</button>';
      } else {
        h += '<div class="pl-reps">' + escH(inf.reps === 'max' ? 'max.' : inf.reps) + '<small>Wiederholungen' + (inf.reps === 'max' ? ' – so viele sauber gehen' : '') + '</small></div>';
        if (inf.load) {
          const sg = P.sug[it.si], unit = inf.unit;
          h += '<div class="pl-load">' + (sg ? '<div class="sug">Letztes Mal: ' + sg.last.sets.map(x => (x.w !== '' && x.w != null ? x.w + (unit === 'kg' ? ' kg' : '') + '×' : '') + (x.r || '–')).join(', ') + (sg.up ? ' → <b>heute ' + sg.next + ' kg probieren</b>' : '') + '</div>' : '') +
            (unit === 'kg' ? '<span class="stepper"><button data-pl="w" data-v="-1">' + icn('minus') + '</button><span>' + P.w[it.si] + ' kg</span><button data-pl="w" data-v="1">' + icn('plus') + '</button></span>'
              : '<input type="text" id="plBand" value="' + escH(P.w[it.si] || '') + '" placeholder="Band (z. B. rot)" style="height:34px;border:0;border-radius:999px;background:var(--fill);padding:0 12px;width:150px;text-align:center">') +
            '<span class="stepper"><button data-pl="r" data-v="-1">' + icn('minus') + '</button><span>' + P.reps[it.si] + ' Wdh.</span><button data-pl="r" data-v="1">' + icn('plus') + '</button></span></div>';
        } else if (it.st.ex !== 'warmup') {
          h += '<div class="pl-load"><span class="stepper"><button data-pl="r" data-v="-1">' + icn('minus') + '</button><span>' + P.reps[it.si] + ' geschafft</span><button data-pl="r" data-v="1">' + icn('plus') + '</button></span></div>';
        }
        acts = '<button class="btn" data-pl="prev"' + (P.i ? '' : ' disabled') + '>' + icn('back') + '</button><button class="btn primary" data-pl="done" style="flex:2">' + icn('check') + 'Satz fertig</button>';
      }
      if (inf.cues.length) h += '<ul class="pl-cues">' + inf.cues.slice(0, 3).map(c => '<li>' + escH(c) + '</li>').join('') + '</ul>';
      if (inf.note) h += '<div class="pl-note">' + escH(inf.note) + '</div>';
    }
    h += '</div><div class="pl-acts">' + acts + '</div>';
    const nx = it.kind === 'work' ? nextName() : null;
    h += '<div class="pl-next">' + (nx ? 'Danach: ' + escH(nx.inf.name) + (nx.si === it.si ? ' · Satz ' + nx.set : '') + (nx.side ? ' · ' + nx.side : '') : it.kind === 'work' ? 'Letzter Satz' : '') + '</div>';
    box.innerHTML = h;
    update();
  }
  function update() {
    if (!P) return;
    const e = document.getElementById('plEl');
    if (e) { const s = Math.floor((Date.now() - P.t0) / 1000); e.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    const it = cur();
    if (!it || !P.run) return;
    const left = (P.end - Date.now()) / 1000;
    const prevLeft = P.left; P.left = Math.max(0, left);
    const n = document.getElementById('plNum'); if (n) n.textContent = mmss(P.left);
    const total = it.kind === 'rest' ? it.sec : it.inf.sec;
    const fg = el().querySelector('.pl-ring .fg');
    if (fg) { const C = 2 * Math.PI * 54; fg.style.strokeDashoffset = (C * (1 - P.left / total)).toFixed(1); }
    if (Math.ceil(prevLeft) !== Math.ceil(P.left) && P.left > 0 && P.left <= 3) beep(660, 0.12, 0.12);
    if (P.left <= 0) {
      P.run = false; beep(990, 0.35, 0.22);
      if (it.kind === 'work') rec(it, null);
      next();
    }
  }
  function rec(it, reps) {
    const arr = P.rec[it.si] = P.rec[it.si] || [];
    const inf = it.inf;
    if (it.side === 'rechts') return;   /* zeitbasierte Seiten zählen als ein Satz */
    arr.push({ ex: it.st.ex || null, name: inf.name, w: inf.load ? P.w[it.si] : null, r: inf.type === 'time' ? inf.sec + ' s' : reps });
  }
  function finish() {
    clearInterval(tick); tick = setInterval(update, 1000);
    P.run = false;
    const min = Math.max(1, Math.round((Date.now() - P.t0) / 60000));
    P.min = min;
    const nSets = Object.values(P.rec).reduce((s, a) => s + a.length, 0);
    const a = P.a;
    el().innerHTML = '<div class="pl-top"><span style="width:34px"></span><div class="grow">' + escH(P.r.name) + '</div><span style="width:34px"></span></div><div class="pl-main"><div class="pl-done"><div class="big">' + icn('check') + '</div>' +
      '<h2 class="pl-name">Geschafft!</h2><div class="pl-set">' + nSets + ' Sätze · ' + min + ' Min.' + (a ? ' · zählt für ' + escH(a.name) : '') + '</div>' +
      '<span class="stepper" style="margin-top:8px"><button data-pl="min" data-v="-1">' + icn('minus') + '</button><span id="plMin">' + min + ' Min.</span><button data-pl="min" data-v="1">' + icn('plus') + '</button></span></div></div>' +
      '<div class="pl-acts"><button class="btn" data-pl="discard">Verwerfen</button><button class="btn primary" data-pl="save" style="flex:2">' + icn('check') + 'Speichern</button></div>';
    beep(523, 0.15); setTimeout(() => beep(784, 0.25), 160);
  }
  function saveLog() {
    const a = P.a, t = todayStr();
    if (!a) { toast('Keine Aktivität für diese Routine – unter „Ich“ zuordnen'); close(); return; }
    const sets = [];
    Object.keys(P.rec).forEach(k => P.rec[k].forEach(x => sets.push(x)));
    const l = addLog(a.id, t, P.min, { rt: P.r.id, sets });
    const ws = weekOf(t), plan = planOf(ws);
    if (plan && P.slot) { const s = plan.slots.find(x => x.id === P.slot); if (s && !s.done) { s.done = l.id; if (s.date !== t) { s.was = s.was || s.date; s.date = t; } put(plan); } }
    runReconcile(); save(); close(); render(true);
    toast(celebrate(a, ws, P.min) || (a.freq === 'daily' ? a.name + ' erledigt – Serie: ' + streak(a) + (streak(a) === 1 ? ' Tag' : ' Tage') : 'Training gespeichert 💪'));
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pl]');
    if (!b || !P) return;
    const it = cur(), v = +b.dataset.v;
    switch (b.dataset.pl) {
      case 'quit':
        if (P.i === 0 && !Object.keys(P.rec).length) { close(); break; }
        if (confirm('Training beenden? Bisherige Sätze kannst du speichern.')) finish();
        break;
      case 'go': if (audio && audio.state === 'suspended') audio.resume(); beep(880, 0.05, 0.05); P.end = Date.now() + P.left * 1000; P.run = true; draw(); break;
      case 'pause': P.run = false; draw(); break;
      case 'next':
        if (it.kind === 'work' && it.inf.type === 'time' && P.left < it.inf.sec) rec(it, null);
        next(); break;
      case 'prev': prev(); break;
      case 'more': P.end += 15000; P.left += 15; update(); break;
      case 'done': { const bi = document.getElementById('plBand'); if (bi) P.w[it.si] = bi.value.trim(); rec(it, P.reps[it.si]); next(); break; }
      case 'w': { const cw = +P.w[it.si] || 0, step = cw >= 10 ? 2 : 1; P.w[it.si] = Math.max(0, Math.round((cw + v * step) * 2) / 2); draw(); break; }
      case 'r': P.reps[it.si] = Math.max(0, (P.reps[it.si] || 0) + v); draw(); break;
      case 'min': P.min = Math.max(1, P.min + v); document.getElementById('plMin').textContent = P.min + ' Min.'; break;
      case 'save': saveLog(); break;
      case 'discard': if (confirm('Training verwerfen?')) close(); break;
    }
  });
  /* Bildschirmsperre verhindern: iOS gibt die Sperre beim Wechsel in den Hintergrund frei */
  document.addEventListener('visibilitychange', () => { if (!document.hidden && P && !el().hidden) { wake(true); update(); } });
  document.addEventListener('keydown', e => {
    if (!P || el().hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); const q = el().querySelector('[data-pl=quit]'); if (q) q.click(); }
    if (e.key === ' ' || e.key === 'Enter') { const p = el().querySelector('.pl-acts .btn.primary'); if (p && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); p.click(); } }
  });
  return { start, close, active: () => !!P };
})();
