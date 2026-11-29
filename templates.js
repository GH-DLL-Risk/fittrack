'use strict';
/* FitTrack built-in program templates and the rule-based generator (F3, F7 — Phase 2a).
   Loaded on demand. A generated program is a normal FitTrack program and must pass sanitizeProgram (S14).
   Content is written from general training principles; nutrition values are approximate. */
(function () {
const L = (en, de) => ({en, de});
const WD = {en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']};

/* ---------- exercise names (German; English comes from the library) ---------- */
const DEX = {'s-back-squat': 'Kniebeuge', 's-front-squat': 'Front Squat', 's-goblet-squat': 'Goblet Squat', 's-leg-press': 'Beinpresse',
  's-bulgarian-split-squat': 'Bulgarian Split Squat', 's-walking-lunge': 'Ausfallschritte gehend', 's-reverse-lunge': 'Ausfallschritte rückwärts',
  's-romanian-deadlift': 'Rumänisches Kreuzheben', 's-deadlift': 'Kreuzheben', 's-hip-thrust': 'Hip Thrust', 's-glute-bridge': 'Glute Bridge',
  's-lying-leg-curl': 'Beinbeuger liegend', 's-standing-calf-raise': 'Wadenheben stehend', 's-barbell-bench-press': 'Bankdrücken',
  's-dumbbell-bench-press': 'KH-Bankdrücken', 's-incline-dumbbell-press': 'KH-Schrägbankdrücken', 's-push-up': 'Liegestütze',
  's-overhead-press-barbell': 'LH Military Press', 's-seated-dumbbell-press': 'KH-Schulterdrücken sitzend', 's-pull-up': 'Klimmzüge (Obergriff)',
  's-chin-up': 'Klimmzüge (Untergriff)', 's-lat-pulldown': 'Latzug', 's-barbell-row': 'Vorgebeugtes Rudern', 's-dumbbell-row': 'Einarmiges KH-Rudern',
  's-seated-cable-row': 'Rudern am Kabel', 's-face-pull': 'Face Pulls', 's-lateral-raise': 'Seitheben', 's-dumbbell-curl': 'KH-Bizepscurls',
  's-triceps-pushdown-rope': 'Trizepsdrücken am Seil', 's-plank': 'Unterarmstütz', 's-side-plank': 'Seitstütz', 's-farmer-s-walk': "Farmer's Walk",
  's-kettlebell-swing': 'KB-Swings', 's-box-jump': 'Box Jump', 's-push-press': 'Push Press', 's-hang-power-clean': 'Hang Power Clean',
  's-wall-ball': 'Wall Balls', 's-sled-push': 'Schlitten schieben', 's-sled-pull': 'Schlitten ziehen', 's-burpee': 'Burpees',
  's-burpee-broad-jump': 'Burpee-Weitsprünge', 's-dead-bug': 'Deadbugs', 's-hanging-leg-raise': 'Beinheben hängend', 's-chest-dip': 'Dips',
  's-ring-row': 'Ring-Rudern', 's-step-up': 'Step-ups', 's-sandbag-walking-lunge': 'Sandbag-Ausfallschritte'};
const exName = (ex, lang) => lang === 'de' && DEX[ex] ? DEX[ex] : exById(ex).name;

// equipment swaps (limited = dumbbells/machines, home = bodyweight/bands) and problem-area swaps; null = leave out
const SWAP_EQUIP = {
  limited: {'s-back-squat': 's-goblet-squat', 's-front-squat': 's-goblet-squat', 's-deadlift': 's-romanian-deadlift', 's-barbell-bench-press': 's-dumbbell-bench-press',
    's-overhead-press-barbell': 's-seated-dumbbell-press', 's-push-press': 's-seated-dumbbell-press', 's-barbell-row': 's-dumbbell-row',
    's-hang-power-clean': 's-kettlebell-swing', 's-sled-push': 's-walking-lunge', 's-sled-pull': 's-dumbbell-row'},
  home: {'s-back-squat': 's-bulgarian-split-squat', 's-front-squat': 's-bulgarian-split-squat', 's-goblet-squat': 's-bulgarian-split-squat', 's-leg-press': 's-bulgarian-split-squat',
    's-deadlift': 's-glute-bridge', 's-romanian-deadlift': 's-glute-bridge', 's-hip-thrust': 's-glute-bridge', 's-lying-leg-curl': 's-glute-bridge',
    's-barbell-bench-press': 's-push-up', 's-dumbbell-bench-press': 's-push-up', 's-incline-dumbbell-press': 's-push-up', 's-overhead-press-barbell': 's-push-up',
    's-seated-dumbbell-press': 's-push-up', 's-push-press': 's-push-up', 's-barbell-row': 's-ring-row', 's-dumbbell-row': 's-ring-row', 's-seated-cable-row': 's-ring-row',
    's-lat-pulldown': 's-ring-row', 's-pull-up': 's-ring-row', 's-chin-up': 's-ring-row', 's-face-pull': 's-ring-row', 's-triceps-pushdown-rope': 's-push-up',
    's-hang-power-clean': 's-box-jump', 's-kettlebell-swing': 's-burpee', 's-sled-push': 's-walking-lunge', 's-sled-pull': 's-ring-row', 's-wall-ball': 's-burpee',
    's-farmer-s-walk': 's-side-plank', 's-sandbag-walking-lunge': 's-walking-lunge', 's-chest-dip': 's-push-up', 's-dumbbell-curl': null, 's-lateral-raise': null},
};
const SWAP_PROBLEM = {
  shoulder: {'s-overhead-press-barbell': 's-incline-dumbbell-press', 's-push-press': 's-box-jump', 's-seated-dumbbell-press': 's-incline-dumbbell-press',
    's-barbell-bench-press': 's-dumbbell-bench-press', 's-chest-dip': null, 's-pull-up': 's-lat-pulldown', 's-chin-up': 's-lat-pulldown', 's-wall-ball': 's-kettlebell-swing'},
  knee: {'s-back-squat': 's-hip-thrust', 's-front-squat': 's-hip-thrust', 's-goblet-squat': 's-glute-bridge', 's-bulgarian-split-squat': 's-glute-bridge',
    's-walking-lunge': 's-glute-bridge', 's-reverse-lunge': 's-glute-bridge', 's-step-up': 's-glute-bridge', 's-leg-press': 's-hip-thrust', 's-box-jump': null,
    's-burpee-broad-jump': null, 's-sandbag-walking-lunge': 's-farmer-s-walk', 's-wall-ball': 's-kettlebell-swing'},
  back: {'s-deadlift': 's-hip-thrust', 's-back-squat': 's-leg-press', 's-front-squat': 's-leg-press', 's-romanian-deadlift': 's-lying-leg-curl',
    's-barbell-row': 's-seated-cable-row', 's-hang-power-clean': 's-box-jump', 's-kettlebell-swing': 's-glute-bridge', 's-farmer-s-walk': 's-side-plank'},
};

/* ---------- loads and rep schemes per phase ---------- */
// P1 hypertrophy/base · P2 strength/build · P3 max/power/specific · P4 peak · DL deload · TEST · TAPER
const SCH = {
  MAIN: {
    beg: {P1: ['3×12', '3×12', '3×10', '3×10', '3×10', '3×8'], P2: ['3×8', '4×8', '4×6', '4×6', '4×6', '4×5'], P3: ['4×6', '4×5', '5×5', '5×5', '5×5'], P4: ['4×5', '5×5', '5×4', '3×5']},
    int: {P1: ['12-10-10-8', '10-8-8-6', '10-8-8-6', '8-8-6-6', '10-8-8-6', '8-8-6-6'], P2: ['6-6-5-5', '5×5', '5-5-4-4-3', '5-3-3-2', '5×5', '5-4-3-3'],
      P3: ['4×4 @ 80%', '5×3 @ 85%', '4×3 @ 88%', '5×2 @ 90%', '3×2 @ 90%'], P4: ['3×3 @ 85%', '3×2 @ 90%', '2×2 @ 92%', '2×1 @ 90%']},
    adv: {P1: ['12-10-10-8', '10-8-8-6', '10-8-8-6', '8-8-6-6', '10-8-8-6', '8-8-6-6'], P2: ['5×5', '5-5-4-4-3', '5-3-3-2', '5×4', '5-3-3-2', '4×4'],
      P3: ['5×3 @ 85%', '4×3 @ 88%', '5×2 @ 90%', '4×2 @ 92%', '3×1 @ 95%'], P4: ['3×2 @ 90%', '2×2 @ 92%', '2×1 @ 95%', '2×1 @ 90%']},
    DL: '3×5 @ 60%', TAPER: '3×3 @ 70%'},
  ACC: {
    all: {P1: ['3×12', '3×12', '3×10', '3×10', '3×10', '3×10'], P2: ['4×8', '4×8', '4×6', '4×6', '4×8', '4×6'], P3: ['3×6', '4×6', '3×5', '3×5', '3×5'], P4: ['3×5', '2×5', '2×5', '2×4']},
    DL: '2×8', TAPER: '2×6'},
};
const pick = (arr, i) => arr[Math.min(i, arr.length - 1)];
function scheme(role, ctx) {
  const S = SCH[role];
  if (ctx.phase === 'DL' || ctx.phase === 'TEST') return S.DL;
  if (ctx.phase === 'TAPER') return S.TAPER;
  const tbl = role === 'MAIN' ? S[ctx.level] : S.all;
  return pick(tbl[ctx.phase], ctx.wi);
}
// free-text prescriptions that change by phase: {P1: L|[L...], ...}
function byPhase(t, ctx) {
  const v = t[ctx.phase] || t.DL || t.P1;
  const x = Array.isArray(v) ? pick(v, ctx.wi) : v;
  return typeof x === 'string' ? x : x[ctx.lang];
}

/* ---------- shared building blocks ---------- */
const ex = (id, role, load, extra = {}) => ({ex: id, role, load, ...extra});
const aux = (id, rx, extra = {}) => ({ex: id, rx, ...extra});
const free = (label, rx, extra = {}) => ({label, rx, ...extra});
const WARM = {h: L('Warm-up', 'Aufwärmen'), items: [free(L('Mobility round + activation', 'Mobility-Runde + Aktivierung'), L('8–10 min', '8–10 min'))]};
const neck = free(L('Neck harness or band, 4 directions', 'Nackengeschirr oder Band, 4 Richtungen'), {P1: L('2×15 each', '2×15 je Richtung'), P2: L('3×12 each', '3×12 je Richtung'), DL: L('2×10 each', '2×10 je Richtung')}, {neck: true});
const scrum = {h: L('Scrum', 'Scrum'), p: L('Back flat, hips just above the knees, short steps. 90 s rest.', 'Rücken flach, Hüfte knapp über den Knien, kurze Schritte. 90 s Pause.'),
  items: [free(L('Scrum isometric (machine, rack or wall)', 'Scrum-Isometrie (Maschine, Rack oder Wand)'), L('5×6 s max', '5×6 s maximal'), {neck: true}),
    free(L('Sled push in scrum position', 'Schlitten schieben in Scrum-Haltung'), {P1: L('4×10 m', '4×10 m'), P2: L('6×10 m', '6×10 m'), P3: L('6× hit & drive', '6× Hit & Drive'), DL: L('3×10 m', '3×10 m')}),
    free(L('Pallof press', 'Pallof Press'), L('3×10 per side', '3×10 pro Seite'))]};
const intervals = (on, off) => free(L('Row, air bike or SkiErg', 'Rudern, Airbike oder Ski-Erg'),
  {P1: [`${on} s / ${off} s ×6`, `${on} s / ${off} s ×7`, `${on} s / ${off} s ×8`], P2: [`${on} s / ${off} s ×8`, `${on} s / ${off} s ×9`, `${on} s / ${off} s ×10`],
    P3: [`${on} s / ${off} s ×10`, `${on} s / ${off} s ×11`, `${on} s / ${off} s ×12`], P4: `${on} s / ${off} s ×8`, DL: `${on} s / ${off} s ×5`, TAPER: `${on} s / ${off} s ×4`});
const core = {h: L('Core', 'Rumpf'), items: [aux('s-dead-bug', '3×10'), aux('s-side-plank', L('2×30 s per side', '2×30 s pro Seite'))]};

/* ---------- templates ---------- */
const STRENGTH_PHASES = {P1: L('Hypertrophy', 'Hypertrophie'), P2: L('Strength', 'Kraft'), P3: L('Max strength + power', 'Maximalkraft + Power'), P4: L('Peak', 'Peaking'),
  DL: L('Deload', 'Entlastung'), TEST: L('Tests', 'Tests'), TAPER: L('Taper + event', 'Taper + Wettkampf')};
const ENDURANCE_PHASES = {P1: L('Base', 'Grundlage'), P2: L('Build', 'Aufbau'), P3: L('Specific', 'Spezifisch'), P4: L('Peak', 'Peak'),
  DL: L('Easy week', 'Lockere Woche'), TEST: L('Tests', 'Tests'), TAPER: L('Taper + race', 'Taper + Wettkampf')};
const MAXES = {SQ: {label: L('Back squat', 'Kniebeuge'), ex: 's-back-squat', gain: 1.1}, BP: {label: L('Bench press', 'Bankdrücken'), ex: 's-barbell-bench-press', gain: 1.07},
  DL: {label: L('Deadlift', 'Kreuzheben'), ex: 's-deadlift', gain: 1.1}};

const T = {};
T['rugby-fwd'] = {
  group: 'rugby', name: L('Rugby forwards', 'Rugby Stürmer'), kind: 'strength', phases: STRENGTH_PHASES, goal: 'gain', protein: 2.0, hasMatch: true, team: true, neck: true,
  desc: L('Strength, scrum and neck work plus repeat-effort conditioning for props, hookers, locks and back row.', 'Kraft, Scrum- und Nackenarbeit plus Repeat-Effort-Conditioning für Props, Hooker, Lock und dritte Reihe.'),
  days: [2, 3, 4, 5], maxes: ['SQ', 'BP', 'DL'], tests: ['bw', 'sprint10', 'bronco'],
  split: {2: ['FA', 'FB'], 3: ['LOW', 'UP', 'RE'], 4: ['LOW', 'UP', 'LOW2', 'UP2'], 5: ['LOW', 'UP', 'SPD', 'LOW2', 'UP2']},
  sessions: {
    FA: {cat: 'strength', title: L('Full body A + scrum', 'Ganzkörper A + Scrum'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'MAIN', {max: 'SQ'}), ex('s-barbell-bench-press', 'MAIN', {max: 'BP'}), ex('s-romanian-deadlift', 'ACC', {max: 'DL', f: .7}), ex('s-barbell-row', 'ACC', {max: 'BP', f: .75})]}, scrum]},
    FB: {cat: 'strength', title: L('Full body B + neck', 'Ganzkörper B + Nacken'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-deadlift', 'MAIN', {max: 'DL'}), ex('s-overhead-press-barbell', 'ACC', {max: 'BP', f: .6}), ex('s-bulgarian-split-squat', 'ACC', {max: 'SQ', f: .18, hand: true}), ex('s-chin-up', 'ACC', {bwPlus: 0, refReps: 5})]}, {h: L('Neck', 'Nacken'), items: [neck]}, {h: L('Conditioning', 'Conditioning'), items: [intervals(40, 20)]}]},
    LOW: {cat: 'lower', title: L('Legs + scrum', 'Beine + Scrum'), blocks: [WARM, {h: L('Explosive', 'Explosiv'), items: [aux('s-box-jump', '4×5')]}, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'MAIN', {max: 'SQ'}), ex('s-romanian-deadlift', 'ACC', {max: 'DL', f: .7}), ex('s-bulgarian-split-squat', 'ACC', {max: 'SQ', f: .18, hand: true})]}, scrum]},
    UP: {cat: 'upper', title: L('Upper body + neck', 'Oberkörper + Nacken'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-barbell-bench-press', 'MAIN', {max: 'BP'}), ex('s-seated-dumbbell-press', 'ACC', {max: 'BP', f: .3, hand: true}), ex('s-chin-up', 'ACC', {bwPlus: 0, refReps: 5}), ex('s-barbell-row', 'ACC', {max: 'BP', f: .75}), aux('s-face-pull', '3×12')]}, {h: L('Neck', 'Nacken'), items: [neck]}, {h: L('Conditioning', 'Conditioning'), items: [intervals(60, 30)]}]},
    LOW2: {cat: 'lower', title: L('Legs 2 + carries', 'Beine 2 + Tragen'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-deadlift', 'MAIN', {max: 'DL'}), ex('s-front-squat', 'ACC', {max: 'SQ', f: .8}), ex('s-hip-thrust', 'ACC', {max: 'DL', f: .6}), aux('s-farmer-s-walk', L('3×30 m heavy', '3×30 m schwer'))]}, scrum]},
    UP2: {cat: 'upper', title: L('Upper body 2 + neck', 'Oberkörper 2 + Nacken'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-incline-dumbbell-press', 'ACC', {max: 'BP', f: .36, hand: true}), ex('s-overhead-press-barbell', 'ACC', {max: 'BP', f: .6}), ex('s-pull-up', 'ACC', {bwPlus: 0, refReps: 5}), ex('s-dumbbell-row', 'ACC', {max: 'BP', f: .35, hand: true}), ex('s-chest-dip', 'ACC', {bwPlus: 10, refReps: 8})]}, {h: L('Neck', 'Nacken'), items: [neck]}]},
    RE: {cat: 'cond', title: L('Repeat effort', 'Repeat Effort'), blocks: [{h: L('Speed', 'Schnelligkeit'), items: [free(L('Accelerations 10 m, full rest', 'Beschleunigung 10 m, volle Pause'), L('6×10 m', '6×10 m'))]},
      {h: L('Repeat effort', 'Repeat Effort'), p: L('25 s between reps, 3 min between series.', '25 s zwischen den Wiederholungen, 3 min zwischen den Serien.'), items: [free(L('10 m sprint → down/up → 5 m sled drive', '10 m Sprint → hinlegen/aufstehen → 5 m Schlitten-Drive'), {P1: L('2 series × 5', '2 Serien × 5'), P2: L('3 series × 6', '3 Serien × 6'), P3: L('3 series × 6', '3 Serien × 6'), P4: L('2 series × 6', '2 Serien × 6'), DL: L('1 series × 5', '1 Serie × 5')})]}]},
    SPD: {cat: 'cond', title: L('Speed + mobility', 'Speed + Mobility'), blocks: [{h: L('Speed', 'Schnelligkeit'), items: [free(L('A-skips + wall drill', 'A-Skips + Wall Drill'), L('2×20 m, 3×10 s', '2×20 m, 3×10 s')), free(L('Starts from prone, knee, 3-point', 'Starts aus Bauchlage, Knie, 3-Punkt'), L('8×10 m', '8×10 m'))]}, {h: L('Mobility', 'Mobility'), items: [free(L('Long mobility round + foam roller', 'Lange Mobility-Runde + Foam Roller'), L('25 min', '25 min'))]}]},
  },
};
T['rugby-back'] = {
  group: 'rugby', name: L('Rugby backs', 'Rugby Hintermannschaft'), kind: 'strength', phases: STRENGTH_PHASES, goal: 'keep', protein: 2.0, hasMatch: true, team: true,
  desc: L('Speed, acceleration and power with solid upper-body strength and repeat sprints for halves, centres, wings and full-backs.', 'Schnelligkeit, Beschleunigung und Power, solide Oberkörperkraft und Wiederholungssprints für Halbspieler, Center, Flügel und Schlussmann.'),
  days: [2, 3, 4, 5], maxes: ['SQ', 'BP', 'DL'], tests: ['bw', 'sprint10', 'bronco'],
  split: {2: ['BA', 'BB'], 3: ['SL', 'UP', 'RS'], 4: ['SL', 'UP', 'PL', 'UP2'], 5: ['SL', 'UP', 'RS', 'PL', 'UP2']},
  sessions: {
    BA: {cat: 'strength', title: L('Speed + full body A', 'Speed + Ganzkörper A'), blocks: [WARM, {h: L('Speed', 'Schnelligkeit'), items: [free(L('Accelerations, full rest', 'Beschleunigung, volle Pause'), L('6×15 m', '6×15 m'))]}, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'MAIN', {max: 'SQ'}), ex('s-barbell-bench-press', 'MAIN', {max: 'BP'}), ex('s-chin-up', 'ACC', {bwPlus: 0, refReps: 5})]}, core]},
    BB: {cat: 'strength', title: L('Power + full body B', 'Power + Ganzkörper B'), blocks: [WARM, {h: L('Power', 'Power'), items: [aux('s-hang-power-clean', '4×3'), aux('s-box-jump', '4×4')]}, {h: L('Strength', 'Kraft'), items: [ex('s-deadlift', 'MAIN', {max: 'DL'}), ex('s-push-press', 'ACC', {max: 'BP', f: .65}), ex('s-dumbbell-row', 'ACC', {max: 'BP', f: .35, hand: true})]}, {h: L('Conditioning', 'Conditioning'), items: [intervals(30, 30)]}]},
    SL: {cat: 'lower', title: L('Speed + legs', 'Speed + Beine'), blocks: [WARM, {h: L('Speed', 'Schnelligkeit'), items: [free(L('Accelerations, full rest', 'Beschleunigung, volle Pause'), {P1: L('6×10 m', '6×10 m'), P2: L('8×15 m', '8×15 m'), P3: L('6×20 m', '6×20 m'), P4: L('5×20 m', '5×20 m'), DL: L('4×10 m', '4×10 m')})]}, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'MAIN', {max: 'SQ'}), ex('s-romanian-deadlift', 'ACC', {max: 'DL', f: .7}), ex('s-bulgarian-split-squat', 'ACC', {max: 'SQ', f: .18, hand: true}), aux('s-lying-leg-curl', '3×10')]}]},
    UP: {cat: 'upper', title: L('Upper body', 'Oberkörper'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-barbell-bench-press', 'MAIN', {max: 'BP'}), ex('s-chin-up', 'ACC', {bwPlus: 0, refReps: 5}), ex('s-push-press', 'ACC', {max: 'BP', f: .65}), ex('s-dumbbell-row', 'ACC', {max: 'BP', f: .35, hand: true})]}, core]},
    PL: {cat: 'lower', title: L('Power legs', 'Power Beine'), blocks: [WARM, {h: L('Power', 'Power'), items: [aux('s-hang-power-clean', '4×3'), aux('s-box-jump', '4×4')]}, {h: L('Strength', 'Kraft'), items: [ex('s-deadlift', 'MAIN', {max: 'DL'}), ex('s-hip-thrust', 'ACC', {max: 'DL', f: .6}), ex('s-step-up', 'ACC', {max: 'SQ', f: .15, hand: true})]}]},
    UP2: {cat: 'upper', title: L('Upper body 2', 'Oberkörper 2'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-incline-dumbbell-press', 'ACC', {max: 'BP', f: .36, hand: true}), ex('s-pull-up', 'ACC', {bwPlus: 0, refReps: 5}), ex('s-overhead-press-barbell', 'ACC', {max: 'BP', f: .6}), aux('s-face-pull', '3×12')]}, {h: L('Conditioning', 'Conditioning'), items: [intervals(30, 30)]}]},
    RS: {cat: 'cond', title: L('Repeat sprints', 'Wiederholungssprints'), blocks: [{h: L('Repeat sprints', 'Wiederholungssprints'), p: L('Jog back, 20 s rest; 3 min between series.', 'Zurücktraben, 20 s Pause; 3 min zwischen den Serien.'), items: [free(L('Sprint 30–40 m', 'Sprint 30–40 m'), {P1: L('2 series × 6', '2 Serien × 6'), P2: L('3 series × 6', '3 Serien × 6'), P3: L('3 series × 8', '3 Serien × 8'), P4: L('2 series × 6', '2 Serien × 6'), DL: L('1 series × 6', '1 Serie × 6')})]}]},
  },
};
const FB_A = {cat: 'strength', title: L('Full body A', 'Ganzkörper A'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'MAIN', {max: 'SQ'}), ex('s-barbell-bench-press', 'MAIN', {max: 'BP'}), ex('s-seated-cable-row', 'ACC'), aux('s-lateral-raise', '3×12–15')]}, {h: L('Core', 'Rumpf'), items: [aux('s-plank', L('3×30–45 s', '3×30–45 s'))]}]};
const FB_B = {cat: 'strength', title: L('Full body B', 'Ganzkörper B'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-deadlift', 'MAIN', {max: 'DL'}), ex('s-overhead-press-barbell', 'ACC', {max: 'BP', f: .6}), ex('s-lat-pulldown', 'ACC'), ex('s-walking-lunge', 'ACC')]}, core]};
const FB_C = {cat: 'strength', title: L('Full body C', 'Ganzkörper C'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-goblet-squat', 'ACC'), ex('s-incline-dumbbell-press', 'ACC', {max: 'BP', f: .36, hand: true}), ex('s-dumbbell-row', 'ACC', {max: 'BP', f: .35, hand: true}), ex('s-hip-thrust', 'ACC', {max: 'DL', f: .6}), aux('s-dumbbell-curl', '3×12'), aux('s-triceps-pushdown-rope', '3×12')]}]};
T['fullbody'] = {
  group: 'strength', name: L('Strength + muscle: full body', 'Kraft + Muskelaufbau: Ganzkörper'), kind: 'strength', phases: STRENGTH_PHASES, goal: 'gain', protein: 2.0,
  desc: L('2–3 full-body sessions a week. A great start for beginners and a time-efficient plan for everyone.', '2–3 Ganzkörper-Einheiten pro Woche. Ideal für den Einstieg und zeitsparend für alle.'),
  days: [2, 3], maxes: ['SQ', 'BP', 'DL'], tests: [], split: {2: ['A', 'B'], 3: ['A', 'B', 'C']}, sessions: {A: FB_A, B: FB_B, C: FB_C},
};
T['upperlower'] = {
  group: 'strength', name: L('Strength + muscle: upper/lower', 'Kraft + Muskelaufbau: Ober-/Unterkörper'), kind: 'strength', phases: STRENGTH_PHASES, goal: 'gain', protein: 2.0,
  desc: L('Upper/lower split for experienced lifters: more volume per muscle, 3–5 days.', 'Ober-/Unterkörper-Split für Erfahrene: mehr Volumen pro Muskel, 3–5 Tage.'),
  days: [3, 4, 5], maxes: ['SQ', 'BP', 'DL'], tests: [],
  split: {3: ['U1', 'L1', 'FB'], 4: ['U1', 'L1', 'U2', 'L2'], 5: ['U1', 'L1', 'C', 'U2', 'L2']},
  sessions: {
    U1: {cat: 'upper', title: L('Upper 1', 'Oberkörper 1'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-barbell-bench-press', 'MAIN', {max: 'BP'}), ex('s-barbell-row', 'ACC', {max: 'BP', f: .75}), ex('s-seated-dumbbell-press', 'ACC', {max: 'BP', f: .3, hand: true}), ex('s-lat-pulldown', 'ACC'), aux('s-dumbbell-curl', '3×10–12'), aux('s-triceps-pushdown-rope', '3×10–12')]}]},
    L1: {cat: 'lower', title: L('Lower 1', 'Unterkörper 1'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'MAIN', {max: 'SQ'}), ex('s-romanian-deadlift', 'ACC', {max: 'DL', f: .7}), ex('s-leg-press', 'ACC'), aux('s-lying-leg-curl', '3×12'), aux('s-standing-calf-raise', '4×12')]}]},
    U2: {cat: 'upper', title: L('Upper 2', 'Oberkörper 2'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-overhead-press-barbell', 'ACC', {max: 'BP', f: .6}), ex('s-incline-dumbbell-press', 'ACC', {max: 'BP', f: .36, hand: true}), ex('s-pull-up', 'ACC', {bwPlus: 0, refReps: 5}), ex('s-dumbbell-row', 'ACC', {max: 'BP', f: .35, hand: true}), aux('s-lateral-raise', '3×15'), aux('s-face-pull', '3×15')]}]},
    L2: {cat: 'lower', title: L('Lower 2', 'Unterkörper 2'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-deadlift', 'MAIN', {max: 'DL'}), ex('s-front-squat', 'ACC', {max: 'SQ', f: .8}), ex('s-bulgarian-split-squat', 'ACC', {max: 'SQ', f: .18, hand: true}), ex('s-hip-thrust', 'ACC', {max: 'DL', f: .6}), aux('s-hanging-leg-raise', '3×10')]}]},
    FB: FB_C,
    C: {cat: 'cond', title: L('Conditioning', 'Conditioning'), blocks: [{h: L('Intervals', 'Intervalle'), items: [intervals(30, 60)]}, core]},
  },
};
const COND_FL = {cat: 'cond', title: L('Intervals + core', 'Intervalle + Rumpf'), blocks: [{h: L('Intervals', 'Intervalle'), p: L('Hard but controlled; you should be able to repeat every interval.', 'Hart, aber kontrolliert – jedes Intervall sollte wiederholbar sein.'), items: [intervals(30, 60)]}, {h: L('Circuit', 'Zirkel'), items: [aux('s-kettlebell-swing', '3×15'), aux('s-burpee', '3×8'), aux('s-dead-bug', '3×10')]}]};
const Z2_FL = {cat: 'recovery', title: L('Zone 2 cardio', 'Zone-2-Ausdauer'), blocks: [{h: L('Cardio', 'Ausdauer'), p: L('Zone 2 = you can still speak in full sentences.', 'Zone 2 = du kannst noch ganze Sätze sprechen.'), items: [free(L('Bike, cross-trainer, brisk walk or easy run', 'Velo, Crosstrainer, zügig gehen oder locker laufen'), {P1: L('30 min', '30 min'), P2: L('40 min', '40 min'), P3: L('45 min', '45 min'), P4: L('40 min', '40 min'), DL: L('25 min', '25 min')})]}]};
T['fatloss'] = {
  group: 'fitness', name: L('Fat loss + fitness', 'Fettabbau + Fitness'), kind: 'strength', phases: STRENGTH_PHASES, goal: 'lose', protein: 2.2,
  desc: L('Keep your strength while losing fat: 2–3 strength sessions, intervals and zone 2 cardio with a moderate calorie deficit.', 'Kraft halten und Fett verlieren: 2–3 Krafteinheiten, Intervalle und Zone-2-Ausdauer mit moderatem Kaloriendefizit.'),
  days: [2, 3, 4, 5], maxes: ['SQ', 'BP', 'DL'], tests: ['bw'],
  split: {2: ['A', 'B'], 3: ['A', 'C', 'B'], 4: ['A', 'C', 'B', 'Z'], 5: ['A', 'C', 'B', 'Z', 'D']}, sessions: {A: FB_A, B: FB_B, D: FB_C, C: COND_FL, Z: Z2_FL},
};
const RUN = (en, de, t) => free(L(en, de), t);
T['hyrox'] = {
  group: 'endurance', name: L('HYROX race prep', 'HYROX-Vorbereitung'), kind: 'endurance', phases: ENDURANCE_PHASES, goal: 'keep', protein: 1.8, matchLabel: L('Race day', 'Wettkampftag'),
  desc: L('Running and the 8 HYROX stations: intervals, station work, strength and race simulations. Uses the timed HYROX stations for tests.', 'Laufen und die 8 HYROX-Stationen: Intervalle, Stationstraining, Kraft und Rennsimulationen. Tests mit den HYROX-Zeitstationen.'),
  days: [3, 4, 5], maxes: [], tests: [{m: 'time', id: 'run5k', label: L('5 km run (time)', '5 km Lauf (Zeit)')}, {m: 'time', id: 'hyroxsim', label: L('HYROX half simulation (time)', 'HYROX-Halbsimulation (Zeit)')}],
  split: {3: ['INT', 'ST', 'LONG'], 4: ['INT', 'STR', 'ST', 'LONG'], 5: ['INT', 'STR', 'EASY', 'ST', 'LONG']},
  sessions: {
    INT: {cat: 'cond', title: L('Run intervals', 'Lauf-Intervalle'), blocks: [{h: L('Intervals', 'Intervalle'), items: [RUN('Intervals at 5 km pace, 90 s jog', 'Intervalle im 5-km-Tempo, 90 s Trab', {P1: ['6×400 m', '7×400 m', '8×400 m'], P2: ['5×800 m', '6×800 m', '6×800 m'], P3: ['5×1 km', '6×1 km'], P4: '4×1 km', DL: '4×400 m', TAPER: '3×400 m'})]}]},
    ST: {cat: 'strength', title: L('Station work', 'Stationstraining'), blocks: [{h: L('Stations', 'Stationen'), p: L('Between stations 400 m run at race pace.', 'Zwischen den Stationen 400 m Lauf im Wettkampftempo.'),
      items: [free(L('SkiErg', 'SkiErg'), {P1: '2×500 m', P2: '3×500 m', P3: '1000 m', DL: '500 m'}), aux('s-sled-push', '4×20 m'), aux('s-sled-pull', '4×20 m'), aux('s-burpee-broad-jump', L('3×10 m', '3×10 m')),
        free(L('Rowing', 'Rudern'), {P1: '2×500 m', P2: '3×500 m', P3: '1000 m', DL: '500 m'}), aux('s-farmer-s-walk', '3×50 m'), aux('s-sandbag-walking-lunge', '3×20 m'), aux('s-wall-ball', {P1: '3×15', P2: '4×20', P3: '2×50', DL: '2×15'})]}]},
    STR: {cat: 'strength', title: L('Strength for HYROX', 'Kraft für HYROX'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-back-squat', 'ACC'), ex('s-romanian-deadlift', 'ACC'), ex('s-pull-up', 'ACC'), ex('s-push-press', 'ACC'), aux('s-kettlebell-swing', '3×15')]}, core]},
    EASY: {cat: 'cond', title: L('Easy run', 'Lockerer Lauf'), blocks: [{h: L('Run', 'Lauf'), items: [RUN('Easy run (conversational pace)', 'Lockerer Lauf (Gesprächstempo)', {P1: '30 min', P2: '35 min', P3: '40 min', P4: '35 min', DL: '25 min', TAPER: '20 min'})]}]},
    LONG: {cat: 'cond', title: L('Long run', 'Langer Lauf'), blocks: [{h: L('Run', 'Lauf'), items: [RUN('Long easy run', 'Langer lockerer Lauf', {P1: ['40 min', '45 min', '50 min'], P2: ['55 min', '60 min', '60 min'], P3: ['60 min', '70 min'], P4: '60 min', DL: '35 min', TAPER: '30 min'})]}]},
  },
};
T['running'] = {
  group: 'endurance', name: L('Running 5 km / 10 km', 'Laufen 5 km / 10 km'), kind: 'endurance', phases: ENDURANCE_PHASES, goal: 'keep', protein: 1.8, matchLabel: L('Race day', 'Wettkampftag'),
  desc: L('Easy runs, intervals, tempo and a long run, plus short strength work to stay injury-free. Choose 5 or 10 km.', 'Lockere Läufe, Intervalle, Tempo und ein langer Lauf, dazu kurzes Krafttraining gegen Verletzungen. 5 oder 10 km wählbar.'),
  days: [3, 4, 5], maxes: [], variants: [['5k', L('5 km', '5 km')], ['10k', L('10 km', '10 km')]],
  tests: [{m: 'time', id: 'run5k', label: L('5 km time trial', '5 km Zeitlauf')}],
  split: {3: ['EASY', 'INT', 'LONG'], 4: ['EASY', 'INT', 'STR', 'LONG'], 5: ['EASY', 'INT', 'EASY2', 'TEMPO', 'LONG']},
  sessions: {
    EASY: {cat: 'cond', title: L('Easy run', 'Lockerer Lauf'), blocks: [{h: L('Run', 'Lauf'), items: [RUN('Easy run (conversational pace) + 4 strides', 'Lockerer Lauf (Gesprächstempo) + 4 Steigerungen', {P1: '30 min', P2: '35 min', P3: '40 min', P4: '35 min', DL: '25 min', TAPER: '20 min'})]}]},
    EASY2: {cat: 'cond', title: L('Easy run + strength', 'Lockerer Lauf + Kraft'), blocks: [{h: L('Run', 'Lauf'), items: [RUN('Easy run', 'Lockerer Lauf', {P1: '25 min', P2: '30 min', P3: '30 min', DL: '20 min'})]}, {h: L('Strength', 'Kraft'), items: [aux('s-bulgarian-split-squat', '2×8'), aux('s-standing-calf-raise', '3×15'), aux('s-side-plank', L('2×30 s per side', '2×30 s pro Seite'))]}]},
    INT: {cat: 'cond', title: L('Intervals', 'Intervalle'), blocks: [{h: L('Intervals', 'Intervalle'), p: L('Warm up 15 min easy, cool down 10 min.', '15 min locker einlaufen, 10 min auslaufen.'), items: [RUN('Intervals at goal pace or faster, 90 s jog', 'Intervalle im Zieltempo oder schneller, 90 s Trab', {P1: ['6×400 m', '8×400 m', '6×600 m'], P2: ['5×800 m', '6×800 m', '5×1 km'], P3: ['4×1.2 km', '5×1 km'], P4: '4×1 km', DL: '4×400 m', TAPER: '3×400 m'})]}]},
    TEMPO: {cat: 'cond', title: L('Tempo run', 'Tempolauf'), blocks: [{h: L('Tempo', 'Tempo'), items: [RUN('Tempo run (comfortably hard)', 'Tempolauf (angenehm hart)', {P1: '15 min', P2: '20 min', P3: '25 min', P4: '20 min', DL: '10 min'})]}]},
    STR: {cat: 'strength', title: L('Runner strength', 'Kraft für Läufer'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-bulgarian-split-squat', 'ACC'), ex('s-romanian-deadlift', 'ACC'), ex('s-step-up', 'ACC'), aux('s-standing-calf-raise', '3×15'), aux('s-plank', L('3×40 s', '3×40 s'))]}]},
    LONG: {cat: 'cond', title: L('Long run', 'Langer Lauf'), blocks: [{h: L('Run', 'Lauf'), items: [RUN('Long easy run', 'Langer lockerer Lauf', {P1: ['40 min', '45 min', '50 min'], P2: ['55 min', '60 min', '65 min'], P3: ['70 min', '75 min'], P4: '60 min', DL: '35 min', TAPER: '30 min'})]}]},
  },
};
T['racket'] = {
  group: 'racket', name: L('Padel / squash conditioning', 'Padel / Squash Kondition'), kind: 'endurance', phases: ENDURANCE_PHASES, goal: 'keep', protein: 1.8, team: true,
  teamLabel: L('Play days', 'Spieltage (Padel/Squash)'), teamTitle: L('Play padel / squash', 'Padel / Squash spielen'),
  desc: L('Two short sessions next to your play days: footwork, agility, intervals and injury prevention for shoulders, knees and ankles.', 'Zwei kurze Einheiten neben deinen Spieltagen: Beinarbeit, Agilität, Intervalle und Verletzungsprävention für Schulter, Knie und Sprunggelenk.'),
  days: [2, 3], maxes: [], tests: [],
  split: {2: ['AG', 'PR'], 3: ['AG', 'PR', 'AG2']},
  sessions: {
    AG: {cat: 'cond', title: L('Footwork + intervals', 'Beinarbeit + Intervalle'), blocks: [WARM, {h: L('Agility', 'Agilität'), items: [free(L('Ladder drills', 'Koordinationsleiter'), L('6 runs', '6 Durchgänge')), free(L('Lateral shuffles', 'Seitliche Sidesteps'), L('4×20 s', '4×20 s')), free(L('Split step + first step to the corners', 'Split-Step + erster Schritt in die Ecken'), L('6×5', '6×5'))]},
      {h: L('Court intervals', 'Platz-Intervalle'), items: [free(L('Court sprints (15 s on / 45 s off)', 'Platzsprints (15 s an / 45 s ab)'), {P1: '8×', P2: '10×', P3: '12×', P4: '10×', DL: '6×'})]}]},
    AG2: {cat: 'cond', title: L('Speed endurance', 'Schnelligkeitsausdauer'), blocks: [{h: L('Intervals', 'Intervalle'), items: [intervals(20, 40)]}, core]},
    PR: {cat: 'strength', title: L('Strength + prevention', 'Kraft + Prävention'), blocks: [WARM, {h: L('Strength', 'Kraft'), items: [ex('s-goblet-squat', 'ACC'), ex('s-step-up', 'ACC'), ex('s-romanian-deadlift', 'ACC'), ex('s-dumbbell-row', 'ACC'), aux('s-push-up', '3×10')]},
      {h: L('Prevention', 'Prävention'), items: [free(L('Band external rotation (shoulder)', 'Aussenrotation mit Band (Schulter)'), L('3×15', '3×15')), aux('s-side-plank', L('2×30 s per side', '2×30 s pro Seite')), aux('s-standing-calf-raise', '3×15'), free(L('Single-leg balance, eyes closed', 'Einbeinstand mit geschlossenen Augen'), L('3×30 s per side', '3×30 s pro Seite'))]}]},
  },
};

/* ---------- layouts by duration ---------- */
function split(total, parts) { // proportional, min 1 each
  const sum = parts.reduce((a, b) => a + b, 0), out = parts.map(p => Math.max(1, Math.floor(total * p / sum)));
  let rest = total - out.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0; i = (i + 1) % out.length, rest--) out[i]++;
  for (let i = out.length - 1; rest < 0; i = (i - 1 + out.length) % out.length) if (out[i] > 1) { out[i]--; rest++; }
  return out;
}
const rep = (k, n) => Array(n).fill(k);
function layout(dur, weeks) {
  let seq;
  if (dur === '1') seq = [...rep('P1', 3), 'TEST'];
  else if (dur === '3') seq = [...rep('P1', 4), 'DL', ...rep('P2', 4), 'DL', ...rep('P3', 2), 'TEST'];
  else if (dur === '6') seq = [...rep('P1', 6), 'DL', ...rep('P2', 6), 'DL', ...rep('P3', 5), 'DL', ...rep('P4', 4), 'TEST', 'TEST'];
  else { // until an event: the last week is the taper with the event in it
    const N = weeks;
    if (N < 4) seq = [...rep('P2', N - 1), 'TAPER'];
    else if (N <= 6) seq = [...rep('P1', N - 1), 'TAPER'];
    else if (N <= 16) { const [a, b, c] = split(N - 3, [4, 4, 2]); seq = [...rep('P1', a), 'DL', ...rep('P2', b), 'DL', ...rep('P3', c), 'TAPER']; }
    else { const [a, b, c, d] = split(N - 5, [6, 6, 5, 4]); seq = [...rep('P1', a), 'DL', ...rep('P2', b), 'DL', ...rep('P3', c), 'DL', ...rep('P4', d), 'TEST', 'TAPER']; }
  }
  // safety (S2/S14): never more than 7 hard weeks in a row
  let run = 0;
  for (let i = 0; i < seq.length; i++) { if (['DL', 'TEST', 'TAPER'].includes(seq[i])) run = 0; else if (++run > 7) { seq[i] = 'DL'; run = 0; } }
  return seq;
}

/* ---------- weekly placement ---------- */
function placeDays(n, busy) {
  const pref = {2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5]}[n] || [0, 2, 4];
  const free = [0, 1, 2, 3, 4, 5, 6].filter(d => !busy.has(d)), chosen = [];
  for (const p of pref) {
    if (chosen.length >= Math.min(n, free.length)) break;
    for (let k = 0; k < 7; k++) { const c = [p + k, p - k].find(d => d >= 0 && d <= 6 && free.includes(d) && !chosen.includes(d)); if (c != null) { chosen.push(c); break; } }
  }
  return chosen.sort((a, b) => a - b);
}

/* ---------- item and session resolution ---------- */
function swapEx(id, a) {
  let cur = id;
  for (const p of a.problems) { const m = SWAP_PROBLEM[p]; if (m && cur in m) { cur = m[cur]; if (cur == null) return null; } }
  const e = SWAP_EQUIP[a.equip];
  if (e && cur in e) cur = e[cur];
  return cur;
}
function mkItem(it, ctx, a) {
  if (it.neck && a.problems.includes('neck')) return null;
  const tx = v => typeof v === 'string' ? v : v[a.lang];
  let id = it.ex, load = it.load;
  if (id) { const s = swapEx(id, a); if (s == null) return null; if (s !== id) { id = s; load = undefined; } }
  if (id && !LIB_MAP[id]) throw new Error('Unknown exercise ' + id);
  let rx;
  if (it.role) rx = scheme(it.role, ctx);
  else if (it.rx && typeof it.rx === 'object' && !('en' in it.rx)) rx = byPhase(it.rx, ctx);
  else rx = it.rx ? tx(it.rx) : '';
  if (ctx.phase === 'DL' && !it.role && /^\d+×\d+$/.test(rx)) rx = rx.replace(/^(\d+)/, n => Math.max(2, +n - 1));
  const o = {label: id ? exName(id, a.lang) : tx(it.label), rx};
  if (id) { o.ex = id; o.log = true; }
  if (load && it.role && (load.bwPlus != null || a.maxKeys.includes(load.max))) o.load = {...load};
  return o;
}
function mkSession(def, ctx, a) {
  const tx = v => v[a.lang];
  const blocks = def.blocks.map(b => ({h: tx(b.h), ...(b.p ? {p: tx(b.p)} : {}), items: b.items.map(it => mkItem(it, ctx, a)).filter(Boolean)})).filter(b => b.items.length);
  return {cat: def.cat, code: '', title: tx(def.title), sub: '', blocks};
}
function testSession(tpl, a, kind) {
  const tx = v => v[a.lang], items = [];
  if (kind === 'rm') {
    items.push({label: tx(L('Warm-up', 'Aufwärmen')), rx: '50%×5 · 70%×3 · 80%×2 · 90%×1'});
    for (const k of a.maxKeys) items.push({label: `${exName(MAXES[k].ex, a.lang)} 3RM`, rx: tx(L('clean, with a spotter', 'sauber, mit Spotter')), test: {m: 'rm', max: k, reps: 3}});
  } else for (const t of tpl.tests) {
    if (t === 'bw') items.push({label: tx(L('Body weight (morning)', 'Körpergewicht (morgens)')), rx: 'kg', test: {m: 'bw'}});
    else if (t === 'sprint10') items.push({label: tx(L('10 m sprint, best of 3', '10 m Sprint, beste von 3')), rx: 's', test: {m: 'sprint10'}});
    else if (t === 'bronco') items.push({label: tx(L('Bronco test 1200 m', 'Bronco-Test 1200 m')), rx: 'm:ss', test: {m: 'bronco'}});
    else if (t.m === 'time') {
      const lab = a.variant === '10k' && t.id === 'run5k' ? L('10 km time trial', '10 km Zeitlauf') : t.label;
      items.push({label: tx(lab), rx: 'h:mm:ss', test: {m: 'time', id: a.variant === '10k' && t.id === 'run5k' ? 'run10k' : t.id}});
    }
  }
  if (!items.length) return null;
  return {cat: 'test', code: 'TEST', title: kind === 'rm' ? tx(L('Strength tests', 'Kraft-Tests')) : tx(L('Field tests', 'Feldtests')), sub: '',
    blocks: [{h: tx(L('Tests', 'Tests')), p: kind === 'rm' ? tx(L('1RM ≈ 3RM × 1.1. FitTrack updates your 1RM from the result.', '1RM ≈ 3RM × 1,1. FitTrack übernimmt dein 1RM aus dem Ergebnis.')) : undefined, items}]};
}

/* ---------- nutrition (S15, S16) ---------- */
// per 100 g/ml, or per piece/tbsp/slice: [p, c, f]; allergens: la lactose, gl gluten, nu nuts, fi fish, eg eggs; kind: m meat, f fish
const ING = {
  oats: [L('Oats', 'Haferflocken'), 'g', 'pan', [13, 60, 7], ['gl']], milk: [L('Milk', 'Milch'), 'ml', 'dai', [3.4, 4.8, 2], ['la']],
  banana: [L('Bananas', 'Bananen'), 'pc', 'pro', [1.3, 27, .4], []], apple: [L('Apples', 'Äpfel'), 'pc', 'pro', [.4, 25, .3], []],
  berries: [L('Berries (frozen)', 'Beeren (TK)'), 'g', 'pro', [1, 10, .3], []], veg: [L('Vegetables (fresh/frozen)', 'Gemüse (frisch und TK)'), 'g', 'pro', [2, 6, .3], []],
  salad: [L('Salad, peppers, tomatoes', 'Salat, Peperoni, Tomaten'), 'g', 'pro', [1, 4, .2], []], potato: [L('Potatoes', 'Kartoffeln'), 'g', 'pro', [2, 17, .1], []],
  sweetpot: [L('Sweet potatoes', 'Süsskartoffeln'), 'g', 'pro', [1.6, 20, .1], []], avocado: [L('Avocados', 'Avocados'), 'pc', 'pro', [3, 4, 22], []],
  eggs: [L('Eggs', 'Eier'), 'pc', 'dai', [6.5, .5, 5], ['eg']], quark: [L('Low-fat quark', 'Magerquark'), 'g', 'dai', [12, 4, .3], ['la']],
  skyr: [L('Skyr', 'Skyr'), 'g', 'dai', [11, 4, .2], ['la']], yogurt: [L('Greek yogurt (low fat)', 'Griechischer Joghurt (mager)'), 'g', 'dai', [10, 4, .4], ['la']],
  cottage: [L('Cottage cheese', 'Hüttenkäse'), 'g', 'dai', [12, 3, 4], ['la']], cheese: [L('Cheese', 'Käse'), 'g', 'dai', [25, 1, 28], ['la']],
  parm: [L('Parmesan', 'Parmesan'), 'g', 'dai', [35, 0, 28], ['la']], butter: [L('Butter', 'Butter'), 'g', 'oth', [.7, .6, 81], ['la']],
  whey: [L('Whey protein', 'Whey'), 'g', 'vpr', [78, 8, 6], ['la']], pprot: [L('Plant protein powder', 'Pflanzliches Proteinpulver'), 'g', 'vpr', [75, 6, 7], []],
  chicken: [L('Chicken breast', 'Pouletbrust'), 'g', 'mea', [23, 0, 1.5], [], 'm'], beef: [L('Beef steak', 'Rindsteak'), 'g', 'mea', [22, 0, 5], [], 'm'],
  turkey: [L('Turkey breast', 'Trutenbrust'), 'g', 'mea', [23, 0, 1.5], [], 'm'], salmon: [L('Salmon', 'Lachs'), 'g', 'mea', [20, 0, 13], ['fi'], 'f'],
  tuna: [L('Tuna (can, in water)', 'Thunfisch (Dose, in Wasser)'), 'g', 'mea', [26, 0, 1], ['fi'], 'f'], tofu: [L('Tofu', 'Tofu nature'), 'g', 'vpr', [13, 2, 7], []],
  tempeh: [L('Tempeh', 'Tempeh'), 'g', 'vpr', [19, 9, 11], []], lentils: [L('Red lentils (dry)', 'Rote Linsen (trocken)'), 'g', 'vpr', [24, 50, 1.5], []],
  chickpeas: [L('Chickpeas (can)', 'Kichererbsen (Dose)'), 'g', 'vpr', [7, 14, 2.5], []], kidney: [L('Kidney beans (can)', 'Kidneybohnen (Dose)'), 'g', 'vpr', [7, 13, .5], []],
  soy: [L('Soy mince (dry)', 'Sojaschnetzel (trocken)'), 'g', 'vpr', [50, 30, 1], []], rice: [L('Rice (dry)', 'Reis (roh)'), 'g', 'pan', [7, 78, .6], []],
  pasta: [L('Wholegrain pasta (dry)', 'Vollkornpasta (roh)'), 'g', 'pan', [13, 64, 2.5], ['gl']], quinoa: [L('Quinoa (dry)', 'Quinoa (roh)'), 'g', 'pan', [14, 64, 6], []],
  bread: [L('Wholegrain bread', 'Vollkornbrot'), 'slice', 'pan', [4, 18, 1], ['gl']], tortilla: [L('Wholegrain tortillas', 'Vollkorn-Tortillas'), 'pc', 'pan', [5, 28, 4], ['gl']],
  ricecake: [L('Rice cakes', 'Reiswaffeln'), 'pc', 'pan', [.6, 6.5, .2], []], muesli: [L('Muesli', 'Müsli'), 'g', 'pan', [10, 62, 7], ['gl', 'nu']],
  granola: [L('Granola', 'Granola'), 'g', 'pan', [9, 60, 17], ['gl', 'nu']], passata: [L('Tomato passata', 'Tomaten passiert'), 'g', 'pan', [1.5, 5, .2], []],
  coconut: [L('Coconut milk light', 'Kokosmilch light'), 'ml', 'pan', [.8, 2.5, 7], []], oj: [L('Orange juice', 'Orangensaft'), 'ml', 'pan', [.7, 10, .2], []],
  nuts: [L('Nuts', 'Nüsse'), 'g', 'oth', [18, 12, 55], ['nu']], almondb: [L('Almond butter', 'Mandelmus'), 'g', 'oth', [21, 10, 55], ['nu']],
  pb: [L('Peanut butter', 'Erdnussbutter'), 'g', 'oth', [25, 16, 50], ['nu']], oil: [L('Olive or rapeseed oil', 'Oliven- oder Rapsöl'), 'tbsp', 'oth', [0, 0, 10], []],
  honey: [L('Honey', 'Honig'), 'tbsp', 'oth', [0, 17, 0], []], curry: [L('Curry paste', 'Currypaste'), 'tbsp', 'oth', [.3, 2, 1], []],
};
const GROUPS = {mea: L('Meat & fish', 'Fleisch und Fisch'), vpr: L('Plant protein & powders', 'Vegi-Protein und Pulver'), dai: L('Dairy & eggs', 'Milchprodukte und Eier'),
  pro: L('Fruit & vegetables', 'Früchte und Gemüse'), pan: L('Bread & pantry', 'Brot und Vorrat'), oth: L('Nuts, oil & other', 'Nüsse, Öl und Sonstiges')};
const UNIT = {g: L('g', 'g'), ml: L('ml', 'ml'), pc: L('pc', 'Stk'), tbsp: L('tbsp', 'EL'), slice: L('slice', 'Scheibe')};
const M = (slot, en, de, ing) => ({slot, d: L(en, de), ing});
const MEALS = [
  M('fr', 'Porridge + eggs', 'Haferbrei und Rührei', [['oats', 90], ['milk', 400], ['banana', 1], ['nuts', 20], ['eggs', 2]]),
  M('fr', 'Bread, eggs + avocado', 'Brot, Eier und Avocado', [['bread', 3], ['eggs', 3], ['cheese', 30], ['avocado', .5], ['oj', 200]]),
  M('fr', 'Overnight oats', 'Overnight Oats', [['oats', 80], ['yogurt', 250], ['berries', 150], ['honey', 1], ['nuts', 20]]),
  M('fr', 'Protein pancakes', 'Protein-Pancakes', [['oats', 80], ['eggs', 2], ['quark', 150], ['banana', 1], ['honey', 1]]),
  M('fr', 'Tofu scramble + potatoes', 'Tofu-Rührei mit Kartoffeln', [['tofu', 200], ['potato', 300], ['veg', 150], ['oil', 1], ['oj', 200]]),
  M('zn', 'Quark + muesli', 'Quark-Müsli', [['quark', 250], ['muesli', 40], ['honey', 1]]),
  M('zn', 'Skyr + berries', 'Skyr mit Beeren', [['skyr', 250], ['berries', 150], ['oats', 30]]),
  M('zn', 'Cottage cheese + apple', 'Hüttenkäse mit Apfel', [['cottage', 200], ['apple', 1], ['ricecake', 2]]),
  M('zn', 'Plant shake + banana', 'Pflanzen-Shake mit Banane', [['pprot', 30], ['banana', 1], ['ricecake', 3]]),
  M('vt', 'Bread + cottage cheese', 'Brot mit Hüttenkäse', [['bread', 2], ['cottage', 200], ['apple', 1]]),
  M('vt', 'Rice cakes, peanut butter + banana', 'Reiswaffeln, Erdnussbutter und Banane', [['ricecake', 4], ['pb', 25], ['banana', 1]]),
  M('vt', 'Rice cakes, banana + honey', 'Reiswaffeln, Banane und Honig', [['ricecake', 4], ['banana', 1], ['honey', 1]]),
  M('zv', 'Yogurt + granola', 'Joghurt mit Granola', [['yogurt', 200], ['granola', 30]]),
  M('zv', 'Skyr + nuts', 'Skyr mit Nüssen', [['skyr', 200], ['berries', 100], ['nuts', 15]]),
  M('zv', 'Apple + almond butter', 'Apfel mit Mandelmus', [['apple', 1], ['almondb', 20]]),
  M('zv', 'Rice cakes + banana', 'Reiswaffeln mit Banane', [['ricecake', 3], ['banana', 1], ['honey', 1]]),
  M('main', 'Chicken + rice', 'Poulet mit Reis', [['chicken', 180], ['rice', 100], ['veg', 200], ['oil', 1]]),
  M('main', 'Tuna pasta', 'Thunfisch-Pasta', [['tuna', 150], ['pasta', 100], ['passata', 150], ['veg', 100], ['oil', 1]]),
  M('main', 'Beef + potatoes', 'Rindsteak mit Kartoffeln', [['beef', 160], ['potato', 400], ['veg', 200], ['butter', 10]]),
  M('main', 'Salmon + quinoa', 'Lachs mit Quinoa', [['salmon', 150], ['quinoa', 90], ['veg', 200], ['oil', 1]]),
  M('main', 'Turkey wraps', 'Truten-Wraps', [['tortilla', 2], ['turkey', 150], ['salad', 150], ['cheese', 30], ['yogurt', 100]]),
  M('main', 'Lentil bolognese', 'Linsen-Bolognese', [['pasta', 80], ['lentils', 70], ['passata', 200], ['veg', 200], ['parm', 20], ['oil', 1]]),
  M('main', 'Chili sin carne', 'Chili sin Carne', [['soy', 60], ['kidney', 200], ['passata', 200], ['rice', 90], ['oil', 1]]),
  M('main', 'Tofu chickpea curry', 'Tofu-Kichererbsen-Curry', [['tofu', 200], ['chickpeas', 120], ['veg', 200], ['coconut', 100], ['curry', 1], ['rice', 90]]),
  M('main', 'Tempeh quinoa bowl', 'Tempeh-Quinoa-Bowl', [['tempeh', 150], ['quinoa', 90], ['veg', 200], ['avocado', .25]]),
  M('main', 'Sweet potato + bean bowl', 'Süsskartoffel-Bohnen-Bowl', [['sweetpot', 350], ['kidney', 200], ['salad', 150], ['avocado', .25], ['oil', 1]]),
  M('shake', 'Protein shake', 'Protein-Shake', [['whey', 30], ['milk', 300], ['banana', 1]]),
  M('shake', 'Plant protein shake', 'Pflanzlicher Protein-Shake', [['pprot', 30], ['oats', 40], ['banana', 1]]),
  M('shake', 'Plant protein shake (gluten-free)', 'Pflanzlicher Protein-Shake (glutenfrei)', [['pprot', 30], ['ricecake', 3], ['banana', 1]]),
];
const allergensOf = m => [...new Set(m.ing.flatMap(([k]) => ING[k][4]))];
const kindOf = m => m.ing.some(([k]) => ING[k][5] === 'm') ? 'meat' : m.ing.some(([k]) => ING[k][5] === 'f') ? 'fish' : 'veg';
const macro = (ing, f = 1) => ing.reduce((a, [k, q]) => { const n = ING[k][3], u = ING[k][1], m = (u === 'g' || u === 'ml' ? q / 100 : q) * f; return [a[0] + n[0] * m, a[1] + n[1] * m, a[2] + n[2] * m]; }, [0, 0, 0]);
const kcalOf = x => x[0] * 4 + x[1] * 4 + x[2] * 9;
const roundQ = (u, q) => u === 'g' || u === 'ml' ? Math.max(5, Math.round(q / 5) * 5) : Math.max(.25, Math.round(q * 4) / 4);

function buildNutrition(tpl, a, warn) {
  const tx = v => v[a.lang];
  const age = a.age, w = a.kg, bmr = 10 * w + 6.25 * a.height - 5 * age + (a.sex === 'm' ? 5 : -161);
  const base = bmr * 1.5;                                                     // daily life + regular training
  const delta = {gain: 400, keep: 0, lose: -450}[a.goal];
  let target = base + 250 + delta;                                            // strength-day target
  target = Math.max(target, bmr, (base + 250) * 0.75);                         // S15: never below BMR, deficit ≤ 25 %
  const ok = m => !allergensOf(m).some(x => a.excl.includes(x)) && (a.diet !== 'veg' || kindOf(m) === 'veg');
  const pool = s => MEALS.filter(m => m.slot === s && ok(m));
  const mains = pool('main'), meatM = mains.filter(m => kindOf(m) !== 'veg'), vegM = mains.filter(m => kindOf(m) === 'veg');
  const shakes = pool('shake');
  const slotsUsed = {fr: pool('fr'), zn: pool('zn'), vt: pool('vt'), zv: pool('zv')};
  for (const [s, l] of Object.entries(slotsUsed)) if (!l.length) warn.push(tx(L(`No meal fits your exclusions for one snack slot (${s}); choose your own there.`, `Für eine Zwischenmahlzeit (${s}) passt kein Gericht zu deinen Ausschlüssen – dort selbst wählen.`)));
  if (!mains.length) { warn.push(tx(L('No main meal fits your exclusions; nutrition plan left out.', 'Kein Hauptgericht passt zu deinen Ausschlüssen – Ernährungsplan weggelassen.'))); return null; }
  const pickN = (l, i) => l.length ? l[i % l.length] : null;
  const menus = [];
  for (let k = 0; k < 4; k++) {
    let lunch, dinner;
    if (a.diet === 'flex' && meatM.length && vegM.length) { lunch = k % 2 ? pickN(vegM, k) : pickN(meatM, k); dinner = k % 2 ? pickN(meatM, k + 1) : pickN(vegM, k + 1); }
    else { lunch = pickN(mains, 2 * k); dinner = pickN(mains, 2 * k + 1); if (dinner === lunch && mains.length > 1) dinner = pickN(mains, 2 * k + 2); }
    menus.push({fr: pickN(slotsUsed.fr, k), zn: pickN(slotsUsed.zn, k), mi: lunch, vt: pickN(slotsUsed.vt, k), zv: pickN(slotsUsed.zv, k), ab: dinner});
  }
  const shake = shakes[0] || null;
  if (!shake) warn.push(tx(L('No protein shake fits your exclusions; add your own post-workout protein.', 'Kein Protein-Shake passt zu deinen Ausschlüssen – nach dem Training eigenes Protein ergänzen.')));
  const shakeM = shake ? macro(shake.ing) : [0, 0, 0];
  const toMeal = (m, f, extra = {}) => {
    const ing = m.ing.map(([k, q]) => [k, roundQ(ING[k][1], q * f)]), x = macro(ing);
    const kind = kindOf(m);
    return {d: tx(m.d), w: ing.map(([k, q]) => `${fmt(q, 2)} ${tx(UNIT[ING[k][1]])} ${tx(ING[k][0])}`).join(', '),
      ...(kind !== 'veg' ? {tag: tx(kind === 'meat' ? L('Meat', 'Fleisch') : L('Fish', 'Fisch'))} : {tag: tx(L('Veg', 'Vegi'))}),
      p: Math.round(x[0]), c: Math.round(x[1]), f: Math.round(x[2]), ing, ...extra};
  };
  const strengthSlots = ['fr', 'zn', 'mi', 'vt', 'ab'];
  const outMenus = menus.map((m, k) => {
    const sum = strengthSlots.reduce((s, sl) => s + (m[sl] ? kcalOf(macro(m[sl].ing)) : 0), 0) + kcalOf(shakeM);
    const f = Math.min(1.6, Math.max(0.7, (target - kcalOf(shakeM)) / (sum - kcalOf(shakeM))));   // S15: scale factor 0.7–1.6
    if (Math.abs(f - (target - kcalOf(shakeM)) / (sum - kcalOf(shakeM))) > .01 && k === 0) warn.push(tx(L('Your calorie target is far from typical portions; meals were scaled as far as is sensible — use the extra shake or smaller portions.', 'Dein Kalorienziel weicht stark von üblichen Portionen ab; die Mahlzeiten wurden so weit wie sinnvoll angepasst – Extra-Shake oder kleinere Portionen nutzen.')));
    return {id: 'ABCD'[k], meals: Object.fromEntries(Object.entries(m).filter(([, v]) => v).map(([sl, v]) => [sl, toMeal(v, f)]))};
  });
  const common = {};
  if (shake) { common.nt = toMeal(shake, 1); common.ns = toMeal(shake, 1); }
  if (a.goal === 'gain' && shake) common.sh = toMeal(shake, 1.5, {opt: true, d: tx(L('Extra shake (if you need more)', 'Extra-Shake (wenn du mehr brauchst)'))});
  const used = new Set();
  for (const mm of [...outMenus.map(x => Object.values(x.meals)), Object.values(common)].flat()) for (const [k] of mm.ing) used.add(k);
  const hasShake = !!shake;
  const meals = (arr) => arr.filter(s => s !== 'nt' && s !== 'ns' && s !== 'sh' || (s === 'sh' ? !!common.sh : hasShake));
  const exclNames = {la: L('lactose', 'Laktose'), gl: L('gluten', 'Gluten'), nu: L('nuts', 'Nüsse'), fi: L('fish', 'Fisch'), eg: L('eggs', 'Eier')};
  const rules = [
    tx(L('Four weekly menus (A–D) rotate. Swap foods within a group freely (e.g. chicken ↔ turkey, rice ↔ potatoes ↔ pasta, tofu ↔ tempeh).', 'Vier Wochenmenüs (A–D) wechseln sich ab. Lebensmittel innerhalb einer Gruppe frei tauschen (z. B. Poulet ↔ Trute, Reis ↔ Kartoffeln ↔ Pasta, Tofu ↔ Tempeh).')),
    tx(L('Vegetables or berries with every meal; protein and carbohydrates after training.', 'Zu jeder Mahlzeit Gemüse oder Beeren; nach dem Training Protein und Kohlenhydrate.')),
    tx(L('Weigh yourself 3–4 mornings a week; after 2 weeks without the planned change adjust by about 150 kcal a day.', '3–4× pro Woche morgens wiegen; nach 2 Wochen ohne geplante Veränderung um etwa 150 kcal pro Tag anpassen.')),
  ];
  if (a.excl.length) rules.push(tx(L(`Food filter (${a.excl.map(x => exclNames[x].en).join(', ')}) is best effort: always check labels — not suitable for severe allergies without your own checks.`,
    `Lebensmittel-Filter (${a.excl.map(x => exclNames[x].de).join(', ')}) nach bestem Wissen: Etiketten immer selbst prüfen – bei schweren Allergien nicht ohne eigene Kontrolle verwenden.`)));
  return {
    slots: {fr: tx(L('Breakfast', 'Frühstück')), zn: tx(L('Morning snack', 'Znüni')), mi: tx(L('Lunch', 'Mittagessen')), vt: tx(L('Before training', 'Vor dem Training')),
      zv: tx(L('Afternoon snack', 'Zvieri')), nt: tx(L('After training', 'Nach dem Training')), ab: tx(L('Dinner', 'Abendessen')), ns: tx(L('After the match', 'Nach dem Spiel')), sh: tx(L('Extra shake', 'Extra-Shake'))},
    dayTypes: {
      kraft: {name: tx(L('Strength day', 'Krafttag')), meals: meals(['fr', 'zn', 'mi', 'vt', 'nt', 'ab', 'sh']), tip: tx(L('Snack 60–90 min before training, shake right after.', 'Snack 60–90 min vor dem Training, Shake direkt danach.'))},
      leicht: {name: tx(L('Light training', 'Training leicht')), meals: meals(['fr', 'zn', 'mi', 'zv', 'nt', 'ab', 'sh']), tip: tx(L('Speed, conditioning or team training: a lighter afternoon snack.', 'Speed, Conditioning oder Teamtraining: leichterer Zvieri.'))},
      ruhe: {name: tx(L('Rest day', 'Ruhetag')), meals: meals(['fr', 'zn', 'mi', 'zv', 'ab', 'sh']), tip: tx(L('No pre-training snack; keep protein high.', 'Ohne Snack vor dem Training; Protein bleibt hoch.'))},
      spiel: {name: tx(tpl.matchLabel || L('Match day', 'Spieltag')), meals: meals(['fr', 'zn', 'mi', 'vt', 'ns', 'ab']), tip: tx(L('Lunch 3–4 h before, rather pasta or rice and little fat; snack 60–90 min before.', 'Mittagessen 3–4 h vorher, eher Pasta oder Reis und wenig Fett; Snack 60–90 min vorher.'))},
    },
    dayTypeByCat: {upper: 'kraft', lower: 'kraft', strength: 'kraft', test: 'kraft', cond: 'leicht', team: 'leicht', recovery: 'leicht', rest: 'ruhe'}, defaultDayType: 'leicht',
    menus: outMenus, common,
    ingredients: Object.fromEntries([...used].map(k => [k, [tx(ING[k][0]), a.lang === 'de' ? {g: 'g', ml: 'ml', pc: 'Stk', tbsp: 'EL', slice: 'Scheibe'}[ING[k][1]] : ING[k][1], tx(GROUPS[ING[k][2]])]])),
    groupOrder: ['mea', 'vpr', 'dai', 'pro', 'pan', 'oth'].map(g => tx(GROUPS[g])),
    swaps: [], rules,
    alcohol: {unit: tx(L('drinks', 'Getränke')), unitHelp: tx(L('1 = 5 dl beer, 1 glass of wine or 1 shot', '1 = 5 dl Bier, 1 Glas Wein oder 1 Shot')), kcal: 180, maxPerWeek: 2},
    supplements: [], water: `${fmt(w * .035, 1)}–${fmt(w * .045, 1)}`, cheatMeal: true,
    weightGoal: {...(a.targetKg ? {targetKg: a.targetKg} : {}), ...{gain: {rateMin: .25, rateMax: .5}, keep: {rateMin: 0, rateMax: .2}, lose: {rateMin: .3, rateMax: .7}}[a.goal]},
    kcalAdjStep: 150,
  };
}

/* ---------- generator ---------- */
const MOBILITY = {title: L('Daily mobility (10 min)', 'Mobility jeden Tag (10 min)'), items: [[L('90/90 hip rotation', '90/90 Hüftrotation'), L('2×8 per side', '2×8 pro Seite')],
  [L('Couch stretch', 'Couch Stretch'), L('2×45 s per side', '2×45 s pro Seite')], [L('Knee to wall (ankle)', 'Knie zur Wand (Sprunggelenk)'), L('2×10 per side', '2×10 pro Seite')],
  [L('Deep squat hold', 'Tiefe Hocke halten'), L('2×45 s', '2×45 s')], [L('Open book (thoracic spine)', 'Open Book (Brustwirbelsäule)'), L('2×8 per side', '2×8 pro Seite')],
  [L('Band shoulder dislocates', 'Schulter-Dislocates mit Band'), L('2×15', '2×15')], [L("World's greatest stretch", "World's Greatest Stretch"), L('2×5 per side', '2×5 pro Seite')]]};

function generate(tplId, a) {
  const tpl = T[tplId], warn = [], tx = v => v[a.lang];
  if (!tpl) throw new Error('Unknown template');
  a.maxKeys = a.equip === 'gym' ? tpl.maxes.filter(k => swapEx(MAXES[k].ex, a) === MAXES[k].ex) : [];
  const weeks = a.duration === 'event' ? Math.floor(diffDays(a.start, a.eventDate) / 7) + 1 : {1: 4, 3: 13, 6: 26}[a.duration];
  if (!(weeks >= 1 && weeks <= 52)) throw new Error(tx(L('The event must be 1–52 weeks after the start.', 'Der Wettkampf muss 1–52 Wochen nach dem Start liegen.')));
  if (a.duration === 'event' && weeks < 4) warn.push(tx(L('Less than 4 weeks to the event: a short maintenance block instead of a full program.', 'Weniger als 4 Wochen bis zum Wettkampf: kurzer Erhaltungsblock statt vollem Programm.')));
  const seq = layout(a.duration, weeks);
  const busy = new Set([...(tpl.team ? a.team : []), ...(tpl.hasMatch && a.match != null ? [a.match] : [])]);
  const n = Math.min(a.days, 7 - busy.size);
  if (n < a.days) warn.push(tx(L(`Only ${n} free days next to your team days; the plan uses ${n} sessions a week.`, `Neben deinen Teamtagen sind nur ${n} Tage frei; der Plan nutzt ${n} Einheiten pro Woche.`)));
  const days = placeDays(n, busy), order = tpl.split[n] || tpl.split[Math.max(...Object.keys(tpl.split).map(Number).filter(k => k <= n))];
  if (!order) throw new Error(tx(L('Too few free training days for this template.', 'Zu wenige freie Trainingstage für diese Vorlage.')));
  // the day before a match gets the lightest session: upper body if there is one, never legs (S14)
  const slotDef = days.map((d, i) => order[i]);
  const before = tpl.hasMatch && a.match != null ? (a.match + 6) % 7 : null, bi = days.indexOf(before);
  if (bi >= 0 && tpl.sessions[slotDef[bi]].cat !== 'upper') {
    const j = [slotDef.findIndex(k => tpl.sessions[k].cat === 'upper'), slotDef.findIndex((k, i) => i !== bi && tpl.sessions[k].cat !== 'lower')].find(x => x >= 0 && x !== bi);
    if (j != null) [slotDef[bi], slotDef[j]] = [slotDef[j], slotDef[bi]];
  }
  const testDays = days.filter(d => d !== before), testDay = i => testDays[Math.min(i, testDays.length - 1)] ?? days[0];
  const sessions = {}, ids = new Map(), schedule = [];
  const add = s => { if (!s) return null; const k = JSON.stringify(s); if (!ids.has(k)) { const id = 'S' + (ids.size + 1); ids.set(k, id); sessions[id] = s; } return ids.get(k); };
  const teamS = {cat: 'team', code: 'TEAM', title: tx(tpl.teamTitle || L('Team training', 'Teamtraining')), sub: '', blocks: []};
  const matchS = {cat: 'test', code: 'MATCH', title: tx(tpl.matchLabel || L('Match day', 'Spieltag')), sub: '', dayType: 'spiel', blocks: [{h: tx(L('Activation', 'Aktivierung')), items: [{label: tx(L('Activation before the warm-up', 'Aktivierung vor dem Einlaufen')), rx: '10 min'}]}]};
  const recS = {cat: 'recovery', code: 'REC', title: tx(L('Recovery', 'Erholung')), sub: '', blocks: [{h: tx(L('Recovery', 'Erholung')), items: [{label: tx(L('Easy bike or walk', 'Velo locker oder Spaziergang')), rx: '20 min'}, {label: tx(MOBILITY.title), rx: '15 min'}]}]};
  const eventWd = a.duration === 'event' ? (parseD(a.eventDate).getDay() + 6) % 7 : null;
  const phaseCount = {}, phases = [], deloadWeeks = [], weekNotes = {};
  seq.forEach((ph, w) => {
    const wi = phaseCount[ph] = (phaseCount[ph] == null ? 0 : phaseCount[ph] + 1);
    if (!w || seq[w - 1] !== ph) phases.push({from: w + 1, label: tx(tpl.phases[ph])});
    if (['DL', 'TEST', 'TAPER'].includes(ph)) deloadWeeks.push(w + 1);
    const ctx = {phase: ph, wi, level: a.level, lang: a.lang};
    const row = Array(7).fill(null);
    for (const d of busy) row[d] = add(a.match === d && tpl.hasMatch ? matchS : teamS);
    if (tpl.hasMatch && a.match != null && !busy.has((a.match + 1) % 7) && !days.includes((a.match + 1) % 7)) row[(a.match + 1) % 7] = add(recS);
    days.forEach((d, i) => { row[d] = add(mkSession(tpl.sessions[slotDef[i]], ctx, a)); });
    // tests: start (week 1), middle (deload after strength block, 26 weeks) and test weeks
    const fieldT = tpl.tests.length ? testSession(tpl, a, 'field') : null, rmT = a.maxKeys.length ? testSession(tpl, a, 'rm') : null;
    if (w === 0 && weeks >= 13 && fieldT) row[testDay(testDays.length - 1)] = add(fieldT);
    if (ph === 'TEST' && phaseCount.TEST === 0 || (ph === 'DL' && seq.length >= 26 && (phaseCount.DL === 1))) {
      if (rmT) row[testDay(0)] = add(rmT);
      if (fieldT && (testDays.length > 1 || !rmT)) row[testDay(rmT ? 1 : 0)] = add(fieldT);
    }
    if (ph === 'TAPER') { if (days.length > 2) for (const d of days.slice(2)) row[d] = null; if (eventWd != null) { row[eventWd] = add({...matchS, title: tx(L('Event day', 'Wettkampftag')) + (tpl.hasMatch ? '' : '')}); } }
    schedule.push(row);
    if (!w || seq[w - 1] !== ph) weekNotes[String(w + 1)] = tx({P1: L('New block: start with the suggested loads and keep 1–2 reps in reserve.', 'Neuer Block: mit den vorgeschlagenen Gewichten starten, 1–2 Wiederholungen in Reserve.'),
      P2: L('Heavier now: enter new maxes if you tested; clean technique before more weight.', 'Jetzt schwerer: neue Maximalwerte eintragen, falls getestet; saubere Technik vor mehr Gewicht.'),
      P3: L('Intense block: full rest between heavy sets, sleep 8 h+.', 'Intensiver Block: volle Pausen zwischen schweren Sätzen, 8 h+ Schlaf.'),
      P4: L('Peak: low volume, high quality.', 'Peak: wenig Volumen, hohe Qualität.'), DL: L('Lighter week: fewer sets, ~60 % loads. Let your body adapt.', 'Leichtere Woche: weniger Sätze, ~60 % Gewichte. Der Körper passt sich an.'),
      TEST: L('Test week: test fresh, then FitTrack updates your maxes.', 'Testwoche: ausgeruht testen, danach übernimmt FitTrack deine Maximalwerte.'), TAPER: L('Taper: stay fresh, no new exercises, sleep well.', 'Taper: frisch bleiben, keine neuen Übungen, gut schlafen.')}[ph]);
  });
  const durName = a.duration === 'event' ? tx(L(`until ${fmtD(a.eventDate)}`, `bis ${fmtD(a.eventDate)}`)) : tx({1: L('1 month', '1 Monat'), 3: L('3 months', '3 Monate'), 6: L('6 months', '6 Monate')}[a.duration]);
  const p = {
    format: 'fittrack-program', v: 1, lang: a.lang, weeks, startDate: a.start,
    id: 'gen-' + tplId + '-' + Date.now().toString(36), name: `${a.variant ? tx(tpl.name).replace(/\s*5 km \/ 10 km/, '') + ' ' + a.variant.replace('k', ' km') : tx(tpl.name)} · ${durName}`,
    author: 'FitTrack', description: tx(tpl.desc),
    catLabels: {upper: tx(L('Upper body', 'Oberkörper')), lower: tx(L('Legs', 'Beine')), strength: tx(L('Strength', 'Kraft')), cond: tx(L('Speed / conditioning', 'Speed / Conditioning')),
      team: tx(tpl.teamTitle || L('Team training', 'Teamtraining')), recovery: tx(L('Recovery', 'Erholung')), test: tx(L('Tests / match', 'Tests / Spiel')), rest: tx(L('Rest', 'Frei'))},
    phases, weekNotes, deloadWeeks,
    guidance: [{h: tx(L('How the suggestions work', 'So funktionieren die Vorschläge')), text: tx(L('Weights come from your 1RM (or are estimated from your logs). Log your sets: clearly stronger than planned → +5 % at most; more than 10 % weaker → lowered. Last set with 1–2 reps in reserve unless a % is given.', 'Die Gewichte kommen aus deinem 1RM (oder werden aus deinen Einträgen geschätzt). Trag deine Sätze ein: klar stärker als geplant → höchstens +5 %; mehr als 10 % schwächer → gesenkt. Letzter Satz mit 1–2 Wiederholungen Reserve, ausser es ist ein % angegeben.'))},
      {h: tx(L('Safety', 'Sicherheit')), text: tx(L('Pain is a stop signal. Talk to your coach or physio about anything that hurts; problem-area answers already swap the riskiest exercises.', 'Schmerz ist ein Stoppsignal. Sprich mit Coach oder Physio über alles, was wehtut; deine Angaben zu Problemzonen tauschen die riskantesten Übungen bereits aus.'))}],
    maxes: a.maxKeys.map(k => ({key: k, label: tx(MAXES[k].label), ex: MAXES[k].ex, gain: MAXES[k].gain})),
    mobility: {title: tx(MOBILITY.title), items: MOBILITY.items.map(([x, y]) => [tx(x), tx(y)])},
    sessions, schedule,
  };
  if (a.duration === 'event') p.event = {date: a.eventDate, label: tx(L('Event', 'Wettkampf'))};
  if (a.nutrition) { const N = buildNutrition(tpl, a, warn); if (N) p.nutrition = N; }
  return {program: p, warnings: warn};
}

window.FT_TPL = {T, generate, ING, MEALS, WD, L, version: 1};
})();
