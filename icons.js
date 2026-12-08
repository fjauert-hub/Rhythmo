'use strict';
/* Symbol-Icons im Stil von SF Symbols (24er-Raster, Linien mit runden Enden) */
const Icons = (() => {
  const dot = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 1.4) + '" fill="currentColor" stroke="none"/>';
  const P = {
    today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    rings: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="5.4"/><circle cx="12" cy="12" r="2.2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    dumbbell: '<path d="M6.5 8v8M17.5 8v8M4 10v4M20 10v4M6.5 12h11"/>',
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.8-3.8 3.6-6 7.2-6s6.4 2.2 7.2 6"/>',
    bike: '<circle cx="6" cy="16" r="3.6"/><circle cx="18" cy="16" r="3.6"/><path d="M6 16l3.5-7h6L18 16M9.5 9 12 16h-2M14 6.5h2.5"/>',
    spine: '<rect x="9" y="2.8" width="6" height="3.4" rx="1.5"/><rect x="8.4" y="7.6" width="7.2" height="3.4" rx="1.5"/><rect x="8.4" y="12.4" width="7.2" height="3.4" rx="1.5"/><rect x="9" y="17.2" width="6" height="3.4" rx="1.5"/>',
    walk: '<circle cx="13" cy="4.6" r="1.9"/><path d="M10 21l2.2-6.2L15 17v4M12.2 14.8l.8-5.8-3.5 2-1.3 3.4M13 9l2.2 2.6 2.8.9"/>',
    run: '<circle cx="15.5" cy="4.6" r="1.9"/><path d="M5 20.5l3.6-1 2.2-3.4M10.8 16.1l2.7 1.6.5 3.8M13 8.5l-3.8 1-1.7 3M13 8.5l-2.2 7.6M13 8.5l2.3 3 3.2.7"/>',
    swim: '<circle cx="16.5" cy="7" r="1.9"/><path d="M3 17c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1M5 13.5l5-2.5 2.5 2.4M10 11l2-3.5 4 1.2"/>',
    mountain: '<path d="M2.5 19.5 9 8.5l3.8 6.2 2.2-3.2 6.5 8z"/><path d="M7.2 11.6 9 12.6l1.6-1"/>',
    stretch: '<circle cx="12" cy="4.8" r="1.9"/><path d="M4 9.5l8 1.2 8-1.2M12 10.7v4.3M12 15l-3.5 5.5M12 15l3.5 5.5"/>',
    figure: '<circle cx="12" cy="4.8" r="1.9"/><path d="M7 9.2h10M12 9.2v5.6M12 14.8l-3 6M12 14.8l3 6"/>',
    timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.6M10 2.8h4M18.5 6.5l1.3-1.3"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    band: '<path d="M5 6c0 5 14 7 14 12M5 6a1.6 1.6 0 1 1 0 .1M19 18a1.6 1.6 0 1 1 0 .1"/>',
    mat: '<rect x="3" y="9" width="15" height="7" rx="2"/><path d="M18 9a3 3 0 0 1 3 3.5 3 3 0 0 1-3 3.5"/>',
    building: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 7.5h2M13 7.5h2M9 11h2M13 11h2M10.5 20.5v-4h3v4"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3"/>',
    skip: '<path d="M6 5.5v13l9-6.5zM18 5.5v13"/>',
    back: '<path d="M18 5.5v13L9 12zM6 5.5v13"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16.2 9.5"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    xmark: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    pencil: '<path d="M4 20l1-4.2L15.6 5.2a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19 4 20zM14 6.8l3.2 3.2"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13M10 11v5.5M14 11v5.5"/>',
    sync: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4.5v4h-4"/>',
    warn: '<path d="M12 4 2.8 19.5h18.4zM12 10v4.5M12 17.2h.01"/>',
    chevRight: '<path d="M9.5 6l6 6-6 6"/>',
    chevLeft: '<path d="M14.5 6l-6 6 6 6"/>',
    chevDown: '<path d="M6 9.5l6 6 6-6"/>',
    arrowRight: '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.3 3.6-8.3.5 1.8 1.6 2.8 2.6 3.2.2-2.6 1.4-5.1 3.6-6.7-.2 3.2 3.2 5.6 3.2 11.1 0 4-2.6 6.9-6.5 6.9z"/><path d="M12 21c-1.7 0-2.8-1.2-2.8-2.8 0-1.8 1.6-2.6 2.2-4.2.9 1 3.4 2 3.4 4.4 0 1.5-1.2 2.6-2.8 2.6z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.4-9A5.8 5.8 0 0 1 17.8 10a4.3 4.3 0 0 1-.3 8.5z"/>',
    cloudSun: '<path d="M8.5 19.5a3.8 3.8 0 0 1-.3-7.6 5 5 0 0 1 9.6.8 3.5 3.5 0 0 1-.3 6.8z"/><path d="M6.2 9.2A3.4 3.4 0 0 1 11.5 6M8.3 2.8v1.4M3 8h1.4M4.4 4.2l1 1"/>',
    rain: '<path d="M7 15.5a4.3 4.3 0 0 1-.4-8.6A5.6 5.6 0 0 1 17.4 7.3a4 4 0 0 1-.3 8.2z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
    snow: '<path d="M7 15.5a4.3 4.3 0 0 1-.4-8.6A5.6 5.6 0 0 1 17.4 7.3a4 4 0 0 1-.3 8.2z"/>' + dot(8.5, 19) + dot(12, 20.5) + dot(15.5, 19),
    storm: '<path d="M7 15.5a4.3 4.3 0 0 1-.4-8.6A5.6 5.6 0 0 1 17.4 7.3a4 4 0 0 1-.3 8.2z"/><path d="M12.5 14.5 10.5 18h3l-2 3.5"/>',
    wind: '<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7"/>',
    locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6h.01"/>',
    sparkles: '<path d="M10 3.5l1.7 4.8 4.8 1.7-4.8 1.7L10 16.5l-1.7-4.8L3.5 10l4.8-1.7zM18 14l.8 2.2 2.2.8-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z"/>',
    undo: '<path d="M9 14 4.5 9.5 9 5M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/>' + dot(4.5, 6.5, 1.2) + dot(4.5, 12, 1.2) + dot(4.5, 17.5, 1.2),
    chart: '<path d="M4 20h16M7 16.5v-5M12 16.5V7M17 16.5v-8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    download: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16v2.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V16"/>',
    upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4.5 16v2.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V16"/>',
    move: '<path d="M4 12h16M15.5 7.5 20 12l-4.5 4.5M8.5 7.5 4 12l4.5 4.5"/>',
    wand: '<path d="M4 20 15 9M13.5 7.5l3 3M18 3.5v3M16.5 5h3M20 10v2M19 11h2M9 3.5v2M8 4.5h2"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    reorder: '<path d="M5 8h14M5 12h14M5 16h14"/>',
    book: '<path d="M12 6.5C10.3 5 7.8 4.5 4 4.5v14c3.8 0 6.3.5 8 2 1.7-1.5 4.2-2 8-2v-14c-3.8 0-6.3.5-8 2zM12 6.5v14"/>',
    more: dot(5.5, 12, 1.6) + dot(12, 12, 1.6) + dot(18.5, 12, 1.6)
  };
  function svg(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.circle) + '</svg>';
  }
  function hydrate(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(el => {
      if (!el.querySelector('.ic')) el.insertAdjacentHTML('afterbegin', svg(el.dataset.icon));
    });
  }
  return { svg, hydrate };
})();
