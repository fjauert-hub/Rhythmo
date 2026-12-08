'use strict';
/* Rhythmo – feste Daten: Übungsbibliothek, Vorlagen, Startprogramm, Tipps und Quellen.
   Alles hier ist nur Startmaterial: Ziele, Routinen und Übungen lassen sich in der App frei ändern. */

/* Ausrüstung: body = ohne Geräte, db = Kurzhanteln, band = Widerstandsbänder, mat = Matte, gym = Fitnessstudio */
const EQUIP = {
  body: { name: 'Körpergewicht', icon: 'figure' },
  db: { name: 'Kurzhanteln', icon: 'dumbbell' },
  band: { name: 'Widerstandsbänder', icon: 'band' },
  mat: { name: 'Matte', icon: 'mat' },
  gym: { name: 'Fitnessstudio', icon: 'building' }
};

/* Übungen. type: reps (Wiederholungen) oder time (Sekunden). side: pro Seite. load: Gewicht/Band wird protokolliert.
   cues: kurze Technikhinweise. */
const EXERCISES = {
  warmup: { name: 'Aufwärmen', group: 'Ganzkörper', equip: ['body'], type: 'time', sec: 300,
    cues: ['2 Min. lockere Bewegung (auf der Stelle gehen, Hampelmann ohne Sprung)', 'Katze-Kuh, Armkreisen, Hüftkreisen', '10 Kniebeugen und 5 Liegestütze ganz locker'] },

  goblet_squat: { name: 'Goblet Squat', group: 'Beine & Po', equip: ['db'], type: 'reps', load: true,
    cues: ['Hantel senkrecht eng vor der Brust halten', 'Knie zeigen in Richtung der Fußspitzen', 'Oberkörper aufrecht, so tief es schmerzfrei geht'] },
  split_squat: { name: 'Split Squat', group: 'Beine & Po', equip: ['db'], type: 'reps', side: true, load: true,
    cues: ['Großer Schritt, hinteres Knie senkt sich Richtung Boden', 'Gewicht über dem vorderen Fuß', 'Oberkörper aufrecht, Hanteln seitlich hängen lassen'] },
  rdl: { name: 'Rumänisches Kreuzheben', group: 'Po & Beinrückseite', equip: ['db'], type: 'reps', load: true,
    cues: ['Hüfte nach hinten schieben, Knie leicht gebeugt', 'Hanteln nah an den Beinen führen', 'Rücken bleibt lang und neutral – lieber leichter starten'],
    note: 'Bei Rückenbeschwerden mit wenig Gewicht beginnen und im Zweifel mit dem Orthopäden abstimmen.' },
  hip_thrust: { name: 'Hip Thrust', group: 'Po', equip: ['db'], type: 'reps', load: true,
    cues: ['Schulterblätter an Sofa oder Bettkante, Hantel auf der Hüfte', 'Hüfte strecken, bis Oberkörper und Oberschenkel eine Linie bilden', 'Oben kurz den Po anspannen, Rippen unten lassen'] },
  glute_bridge: { name: 'Beckenbrücke', group: 'Po & Rumpf', equip: ['mat'], type: 'reps',
    cues: ['Rückenlage, Füße hüftbreit aufgestellt', 'Becken anheben, bis Knie, Hüfte und Schultern eine Linie bilden', 'Langsam ablegen'] },
  calf_raise: { name: 'Wadenheben', group: 'Waden', equip: ['db'], type: 'reps', load: true,
    cues: ['Auf einer Stufe, Fersen tief absenken', 'Ganz nach oben auf die Zehenballen', 'Langsam und kontrolliert'] },

  floor_press: { name: 'Bodendrücken', group: 'Brust & Trizeps', equip: ['db', 'mat'], type: 'reps', load: true,
    cues: ['Rückenlage, Knie aufgestellt', 'Oberarme in ca. 45° zum Körper', 'Ellbogen kurz am Boden ablegen, dann kraftvoll drücken'] },
  pushup: { name: 'Liegestütze', group: 'Brust & Trizeps', equip: ['body'], type: 'reps',
    cues: ['Körper bildet eine Linie von Kopf bis Fuß', 'Zu schwer? Hände erhöht auf Tisch oder Sofa', 'Brust bis knapp über den Boden'] },
  ohp: { name: 'Schulterdrücken', group: 'Schultern', equip: ['db'], type: 'reps', load: true,
    cues: ['Sitzend oder stehend, Bauch und Po fest', 'Hanteln von Schulterhöhe nach oben drücken', 'Kein Hohlkreuz'] },
  lateral_raise: { name: 'Seitheben', group: 'Schultern', equip: ['db'], type: 'reps', load: true,
    cues: ['Leichtes Gewicht, Ellbogen minimal gebeugt', 'Arme bis Schulterhöhe heben', 'Langsam absenken'] },

  db_row: { name: 'Einarmiges Rudern', group: 'Rücken', equip: ['db'], type: 'reps', side: true, load: true,
    cues: ['Eine Hand und ein Knie auf Stuhl oder Bett abstützen', 'Hantel zur Hüfte ziehen, Ellbogen nah am Körper', 'Rücken bleibt flach'] },
  band_pulldown: { name: 'Latzug mit Band', group: 'Rücken', equip: ['band'], type: 'reps', load: true, loadUnit: 'band',
    cues: ['Band oben in der Tür verankern, kniend davor', 'Ellbogen nach unten zu den Hüften ziehen', 'Schulterblätter nach hinten-unten'] },
  band_row: { name: 'Rudern mit Band', group: 'Rücken', equip: ['band'], type: 'reps', load: true, loadUnit: 'band',
    cues: ['Sitzend, Band um die Füße oder in der Tür', 'Griffe zum Bauch ziehen, aufrecht bleiben', 'Kurz halten, langsam zurück'] },
  face_pull: { name: 'Face Pulls', group: 'Obere Rückenmuskulatur', equip: ['band'], type: 'reps', load: true, loadUnit: 'band',
    cues: ['Band auf Kopfhöhe verankern', 'Zum Gesicht ziehen, Hände auseinander', 'Gut für Haltung am Schreibtisch'] },
  pull_apart: { name: 'Band Pull-Aparts', group: 'Obere Rückenmuskulatur', equip: ['band'], type: 'reps', load: true, loadUnit: 'band',
    cues: ['Arme gestreckt vor der Brust', 'Band auseinanderziehen bis zur Brust', 'Schultern unten lassen'] },
  curl: { name: 'Bizepscurls', group: 'Arme', equip: ['db'], type: 'reps', load: true,
    cues: ['Ellbogen bleiben am Körper', 'Ohne Schwung nach oben', 'Langsam ablassen'] },
  triceps: { name: 'Trizepsdrücken über Kopf', group: 'Arme', equip: ['db'], type: 'reps', load: true,
    cues: ['Eine Hantel mit beiden Händen hinter dem Kopf', 'Oberarme bleiben neben den Ohren', 'Unterarme strecken'] },

  dead_bug: { name: 'Dead Bug', group: 'Rumpf', equip: ['mat'], type: 'reps', side: true,
    cues: ['Rückenlage, Arme und Beine in der Luft (90°)', 'Gegenüberliegenden Arm und Bein langsam strecken', 'Unterer Rücken bleibt am Boden'] },
  bird_dog: { name: 'Bird Dog', group: 'Rumpf', equip: ['mat'], type: 'reps', side: true,
    cues: ['Vierfüßlerstand', 'Gegenüberliegenden Arm und Bein strecken, kurz halten', 'Becken bleibt ruhig'] },
  side_plank: { name: 'Seitstütz', group: 'Rumpf', equip: ['mat'], type: 'time', sec: 25, side: true,
    cues: ['Ellbogen unter der Schulter', 'Körper in einer Linie, Hüfte oben', 'Leichter: Knie am Boden'] },
  plank: { name: 'Unterarmstütz', group: 'Rumpf', equip: ['mat'], type: 'time', sec: 30,
    cues: ['Ellbogen unter den Schultern', 'Po und Bauch fest, kein Durchhängen', 'Ruhig weiteratmen'] },
  pallof: { name: 'Pallof Press', group: 'Rumpf', equip: ['band'], type: 'reps', side: true, load: true, loadUnit: 'band',
    cues: ['Band seitlich auf Brusthöhe verankern', 'Griff vor die Brust nach vorn drücken', 'Nicht zur Seite ziehen lassen'] },
  suitcase_carry: { name: 'Koffertragen', group: 'Rumpf & Griff', equip: ['db'], type: 'time', sec: 30, side: true, load: true,
    cues: ['Eine schwere Hantel seitlich halten', 'Aufrecht gehen, nicht zur Seite neigen', 'Schultern gerade'] },

  /* Fitnessstudio (erscheinen nur, wenn „Fitnessstudio“ aktiviert ist) */
  leg_press: { name: 'Beinpresse', group: 'Beine & Po', equip: ['gym'], type: 'reps', load: true,
    cues: ['Rücken bleibt an der Lehne', 'Knie nicht ganz durchstrecken', 'Kontrolliert absenken'] },
  lat_machine: { name: 'Latzug am Kabel', group: 'Rücken', equip: ['gym'], type: 'reps', load: true,
    cues: ['Stange zur oberen Brust', 'Schulterblätter nach unten', 'Nicht zurücklehnen'] },
  cable_row: { name: 'Rudern am Kabel', group: 'Rücken', equip: ['gym'], type: 'reps', load: true,
    cues: ['Aufrecht sitzen', 'Griff zum Bauch ziehen', 'Langsam zurück'] },
  chest_press: { name: 'Brustpresse', group: 'Brust & Trizeps', equip: ['gym'], type: 'reps', load: true,
    cues: ['Griffe auf Brusthöhe', 'Gleichmäßig nach vorn drücken', 'Schultern unten'] },
  back_ext: { name: 'Rückenstrecker (45°)', group: 'Rücken & Po', equip: ['gym'], type: 'reps',
    cues: ['Bewegung aus der Hüfte', 'Nur bis zur Körperlinie hochkommen', 'Bei Beschwerden weglassen'] }
};

/* Vorlagen für die eigenen Rückenübungen – nur Namen und übliche Dosierung zum schnelleren Eintragen.
   Maßgeblich ist, was der Orthopäde verschrieben hat. */
const BACK_TEMPLATES = [
  { name: 'Katze-Kuh', type: 'reps', sets: 1, reps: '10' },
  { name: 'Bird Dog', type: 'reps', sets: 2, reps: '8', side: true },
  { name: 'Dead Bug', type: 'reps', sets: 2, reps: '8', side: true },
  { name: 'Beckenbrücke', type: 'reps', sets: 2, reps: '12' },
  { name: 'Seitstütz', type: 'time', sets: 2, sec: 20, side: true },
  { name: 'Knie zur Brust', type: 'time', sets: 1, sec: 30, side: true },
  { name: 'Beckenkippen', type: 'reps', sets: 2, reps: '10' },
  { name: 'Sphinx / Cobra', type: 'time', sets: 2, sec: 30 },
  { name: 'Kindhaltung', type: 'time', sets: 1, sec: 45 },
  { name: 'Curl-up (McGill)', type: 'reps', sets: 2, reps: '6' },
  { name: 'Hüftbeuger-Dehnung', type: 'time', sets: 1, sec: 30, side: true },
  { name: 'Unterarmstütz', type: 'time', sets: 2, sec: 30 }
];

/* Startprogramm: Ganzkörper A/B für zu Hause (Kurzhanteln, Bänder, Matte), ca. 30–35 Min.
   Doppelte Progression: im Wiederholungsbereich bleiben, erst wenn alle Sätze oben ankommen, Gewicht erhöhen. */
const STARTER_ROUTINES = [
  { id: 'r_back', name: 'Rückenübungen', kind: 'back', steps: [] },
  { id: 'r_fb_a', name: 'Ganzkörper A', kind: 'strength', rest: 75, steps: [
    { ex: 'warmup', sets: 1 },
    { ex: 'goblet_squat', sets: 3, reps: '8–12' },
    { ex: 'floor_press', sets: 3, reps: '8–12' },
    { ex: 'db_row', sets: 3, reps: '8–12' },
    { ex: 'rdl', sets: 3, reps: '10–12' },
    { ex: 'face_pull', sets: 2, reps: '12–15' },
    { ex: 'dead_bug', sets: 2, reps: '6–8' }
  ] },
  { id: 'r_fb_b', name: 'Ganzkörper B', kind: 'strength', rest: 75, steps: [
    { ex: 'warmup', sets: 1 },
    { ex: 'split_squat', sets: 3, reps: '8–12' },
    { ex: 'hip_thrust', sets: 3, reps: '10–15' },
    { ex: 'ohp', sets: 3, reps: '8–12' },
    { ex: 'band_pulldown', sets: 3, reps: '10–15' },
    { ex: 'pushup', sets: 2, reps: 'max' },
    { ex: 'side_plank', sets: 2, sec: 25 }
  ] }
];

/* Aktivitäten. freq: daily (Gewohnheit, jeden Tag) oder weekly (Wochenbudget in Minuten, auf Einheiten verteilt). */
const STARTER_ACTS = [
  { id: 'a_back', name: 'Rückenübungen', icon: 'spine', color: 'indigo', freq: 'daily', min: 10, routines: ['r_back'], anchor: '', order: 0 },
  { id: 'a_bike', name: 'Radfahren', icon: 'bike', color: 'green', freq: 'weekly', weekMin: 60, sessions: 2, outdoor: true, order: 1 },
  { id: 'a_str', name: 'Krafttraining', icon: 'dumbbell', color: 'orange', freq: 'weekly', weekMin: 60, sessions: 2, routines: ['r_fb_a', 'r_fb_b'], order: 2 }
];

/* Weitere Aktivitäten zum Hinzufügen */
const ACT_TEMPLATES = [
  { name: 'Spazieren', icon: 'walk', color: 'blue', freq: 'weekly', weekMin: 60, sessions: 3, outdoor: true, cardio: true },
  { name: 'Laufen', icon: 'run', color: 'pink', freq: 'weekly', weekMin: 60, sessions: 2, outdoor: true, cardio: true },
  { name: 'Schwimmen', icon: 'swim', color: 'teal', freq: 'weekly', weekMin: 45, sessions: 1, cardio: true },
  { name: 'Wandern', icon: 'mountain', color: 'brown', freq: 'weekly', weekMin: 120, sessions: 1, outdoor: true, cardio: true },
  { name: 'Yoga / Mobilität', icon: 'stretch', color: 'purple', freq: 'weekly', weekMin: 40, sessions: 2 },
  { name: 'Bewegungspausen', icon: 'timer', color: 'yellow', freq: 'daily', min: 9, note: '3 × 3 Minuten aufstehen und bewegen, verteilt über den Arbeitstag' },
  { name: 'Eigene Aktivität', icon: 'heart', color: 'red', freq: 'weekly', weekMin: 30, sessions: 1 }
];
const CARDIO_ICONS = ['bike', 'walk', 'run', 'swim', 'mountain'];
const ACT_ICONS = ['spine', 'bike', 'dumbbell', 'walk', 'run', 'swim', 'mountain', 'stretch', 'timer', 'heart', 'figure', 'band'];
const COLORS = ['indigo', 'green', 'orange', 'blue', 'pink', 'teal', 'purple', 'yellow', 'red', 'brown'];

/* Ideen, die gut in einen Informatiker-Alltag passen – mit Begründung */
const IDEAS = [
  { id: 'breaks', title: 'Bewegungspausen am Schreibtisch', icon: 'timer', tpl: 'Bewegungspausen',
    text: 'Alle 30 Minuten etwa 3 Minuten aufstehen und gehen. In Studien mit Büroangestellten hat das Blutzuckerspitzen und Rückenbeschwerden durch langes Sitzen verringert.', src: ['acu', 'columbia'] },
  { id: 'walk', title: 'Spaziergänge zählen mit', icon: 'walk', tpl: 'Spazieren',
    text: 'Die WHO empfiehlt 150–300 Minuten moderate Ausdauer pro Woche. Zügiges Gehen zählt dazu und braucht keine Vorbereitung – etwa in der Mittagspause oder bei einem Telefonat.', src: ['who'] },
  { id: 'anchor', title: 'Rückenübungen an etwas koppeln', icon: 'link', anchor: true,
    text: 'Wenn-Dann-Pläne („Nach dem Zähneputzen am Abend mache ich meine Rückenübungen“) erhöhen deutlich die Chance, dass man es wirklich tut. Lege dafür einen Anker fest.', src: ['gollwitzer'] }
];

/* Tipps für die Heute-Ansicht (rotieren täglich) */
const TIPS = [
  { text: 'Moderat Rad fahren heißt: Du kannst dich noch unterhalten, aber nicht mehr singen.', src: 'who' },
  { text: 'Eine verpasste Einheit ist kein Problem. In der Forschung zur Gewohnheitsbildung hat ein einzelner ausgelassener Tag den Aufbau kaum beeinflusst.', src: 'lally' },
  { text: 'Eine neue Gewohnheit braucht im Schnitt gut zwei Monate, bis sie automatisch läuft – bei manchen schneller, bei manchen langsamer. Dranbleiben lohnt sich.', src: 'lally' },
  { text: 'Schon eine Krafteinheit pro Woche bringt messbar mehr Kraft. Zwei Einheiten sind besser – aber eine ist viel mehr als keine.', src: 'mindose' },
  { text: 'Steigere das Gewicht erst, wenn du in allen Sätzen das obere Ende der Wiederholungen schaffst und noch 1–2 Wiederholungen übrig wären.', src: 'mindose' },
  { text: 'Die Rückenübungen direkt nach dem Radfahren machen: Die Muskulatur ist warm, und du musst nur an einen Termin denken.', src: null },
  { text: 'Langes Sitzen unterbrechen hilft: alle 30 Minuten kurz aufstehen und ein paar Minuten gehen.', src: 'acu' },
  { text: 'Jede Bewegung zählt – auch leichte Aktivität ist besser als Sitzen.', src: 'who' },
  { text: 'Lege deine Rückenübungen an eine feste Situation („nach dem Zähneputzen“). Das macht sie leichter zur Routine.', src: 'gollwitzer' }
];

const SOURCES = {
  who: { title: 'WHO-Leitlinien 2020 zu Bewegung und Sitzverhalten (Bull et al., Br J Sports Med)', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7719906/' },
  acu: { title: 'Alle 30 Minuten 3 Minuten bewegen gegen die Folgen langen Sitzens (Australian Catholic University, 2021)', url: 'https://acu.edu.au/about-acu/news/2021/september/move-for-three-minutes-every-half-hour-to-counteract-effects-of-sitting' },
  columbia: { title: '5 Minuten Gehen pro halbe Stunde Sitzen (Columbia University)', url: 'https://www.cuimc.columbia.edu/node/25711' },
  mindose: { title: 'Minimaldosis Krafttraining in der Allgemeinbevölkerung (Sports Medicine, 2024)', url: 'https://pubmed.ncbi.nlm.nih.gov/38509414/' },
  lally: { title: 'Wie Gewohnheiten entstehen (Lally et al., Eur J Soc Psychol 2010)', url: 'https://doi.org/10.1002/ejsp.674' },
  gollwitzer: { title: 'Wenn-Dann-Pläne und Zielerreichung, Metaanalyse (Gollwitzer & Sheeran, 2006)', url: 'https://doi.org/10.1016/S0065-2601(06)38002-1' },
  meteo: { title: 'Wetterdaten: Open-Meteo.com (CC BY 4.0)', url: 'https://open-meteo.com/' }
};

const LEVELS = {
  gut: { name: 'Gut', short: 'Zeit', icon: 'check', cls: 'lv-gut' },
  knapp: { name: 'Knapp', short: 'kurz', icon: 'clock', cls: 'lv-knapp' },
  nie: { name: 'Geht nicht', short: 'frei', icon: 'xmark', cls: 'lv-nie' }
};
const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const DAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
