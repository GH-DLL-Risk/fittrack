'use strict';
/* FitTrack programs: format validation (F5), engine (F2), nutrition plan (F4) and their views.
   Loaded before app.js; only declarations at top level, everything runs when app.js calls in.
   Design: docs/design/programs.md · Security: docs/SECURITY.md (S1, S2, S9). */

/* ---------- validation (S1: data only, strict shape; S2: safety limits) ---------- */
const PG_CATS = ['upper', 'lower', 'strength', 'cond', 'team', 'recovery', 'test', 'rest'];
const PG_CAT_COLOR = {upper: 'var(--lift)', lower: 'var(--weight)', strength: 'var(--accent)', cond: 'var(--cardio)',
  team: 'var(--gold)', recovery: 'var(--sleep)', test: 'var(--food)', rest: 'var(--faint)'};
const PG_TESTS = ['bw', 'sprint10', 'bronco', 'rm', 'time'];
const PG_UNITS = ['g', 'ml', 'Stk', 'EL', 'Scheibe', 'pc', 'tbsp', 'slice'];
const PG_MAX_BYTES = 500000;
const RE_PKEY = /^[A-Za-z0-9_-]{1,24}$/;
// own-property check: program keys such as "constructor" must never resolve to built-in properties
const hasKey = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const RE_ITEMKEY = /^[\p{L}\p{N} '’.+-]{1,40}$/u;   // per-exercise adjustment keys (exercise names); no "_" so never "__proto__"

function sanitizeProgram(raw) {
  const errors = [];
  const err = m => { errors.push(m); return undefined; };
  const txt = (v, max, what, optional) => {
    if (v == null || v === '') return optional ? undefined : err(`${what} is missing`);
    if (typeof v !== 'string') return err(`${what} must be text`);
    return v.slice(0, max);
  };
  const n = (v, lo, hi, what, optional) => {
    if (v == null) return optional ? undefined : err(`${what} is missing`);
    return inRange(v, lo, hi) ? v : err(`${what} must be a number between ${lo} and ${hi}`);
  };
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const keys = (o, what) => obj(o) ? Object.keys(o).filter(k => (RE_PKEY.test(k) && !(k in Object.prototype)) || err(`${what}: invalid key`)) : [];

  try { if (JSON.stringify(raw).length > PG_MAX_BYTES) return {errors: ['The file is too large for a program (max 500 KB)']}; }
  catch (e) { return {errors: ['Not a valid program']}; }
  if (!obj(raw) || raw.format !== 'fittrack-program' || raw.v !== 1) return {errors: ['This is not a FitTrack program file']};

  const p = {format: 'fittrack-program', v: 1};
  p.id = typeof raw.id === 'string' && /^[a-z0-9-]{3,40}$/.test(raw.id) ? raw.id : err('Program id is invalid');
  p.name = txt(raw.name, 80, 'Name');
  p.lang = typeof raw.lang === 'string' && /^[a-z]{2}$/.test(raw.lang) ? raw.lang : 'en';
  p.author = txt(raw.author, 40, 'Author', true);
  p.description = txt(raw.description, 600, 'Description', true);
  p.weeks = n(raw.weeks, 1, 52, 'Number of weeks');
  if (raw.startDate != null) p.startDate = isDate(raw.startDate) && parseD(raw.startDate).getDay() === 1 ? raw.startDate : err('Start date must be a Monday (YYYY-MM-DD)');
  if (raw.firstDate != null) p.firstDate = isDate(raw.firstDate) ? raw.firstDate : err('First day is not a date');
  if (raw.event != null) p.event = obj(raw.event) && isDate(raw.event.date) ? {date: raw.event.date, label: txt(raw.event.label, 40, 'Event label')} : err('Event is invalid');

  p.catLabels = {};
  for (const c of PG_CATS) p.catLabels[c] = txt(obj(raw.catLabels) ? raw.catLabels[c] : null, 40, 'Category', true) || c;
  p.phases = list(raw.phases, ph => ({from: n(ph.from, 1, 52, 'Phase start'), label: txt(ph.label, 80, 'Phase label')}), 20);
  p.weekNotes = {};
  if (obj(raw.weekNotes)) for (const k of Object.keys(raw.weekNotes)) if (/^\d{1,2}$/.test(k)) p.weekNotes[k] = txt(raw.weekNotes[k], 600, 'Week note');
  p.deloadWeeks = Array.isArray(raw.deloadWeeks) ? raw.deloadWeeks.filter(w => Number.isInteger(w) && w >= 1 && w <= 52).slice(0, 30).sort((a, b) => a - b) : [];
  p.guidance = list(raw.guidance, g => ({h: txt(g.h, 60, 'Guidance title'), text: txt(g.text, 1500, 'Guidance text')}), 12);
  p.maxes = list(raw.maxes, m => /^[A-Z]{2,4}$/.test(m.key) ? {key: m.key, label: txt(m.label, 40, 'Max label'),
    ex: isEx(m.ex) ? m.ex : undefined, gain: n(m.gain, 1, 1.5, 'Planned gain', true)} : err('Max key is invalid'), 10);
  if (raw.mobility != null) p.mobility = obj(raw.mobility) ? {title: txt(raw.mobility.title, 60, 'Mobility title'),
    items: list(raw.mobility.items, it => typeof it === 'string' ? null : [txt(it[0], 100, 'Mobility item'), txt(it[1], 60, 'Mobility item', true) || ''], 20)} : err('Mobility is invalid');

  // sessions
  p.sessions = {};
  for (const id of keys(raw.sessions, 'Sessions')) {
    const s = raw.sessions[id];
    if (!obj(s)) { err('Session is invalid'); continue; }
    p.sessions[id] = {
      cat: PG_CATS.includes(s.cat) ? s.cat : err(`Session ${id}: unknown category`),
      code: txt(s.code, 8, 'Session code', true) || '',
      title: txt(s.title, 60, 'Session title'),
      sub: txt(s.sub, 120, 'Session subtitle', true) || '',
      off: s.off === true,
      dayType: typeof s.dayType === 'string' && RE_PKEY.test(s.dayType) ? s.dayType : undefined,
      blocks: list(s.blocks, b => ({h: txt(b.h, 60, 'Block title'), p: txt(b.p, 400, 'Block note', true),
        items: list(b.items, it => sanitizeItem(it, err), 25)}), 10),
    };
  }
  if (Object.keys(p.sessions).length > 400) err('Too many sessions');

  // schedule: one row per week, 7 days, each a session id, null (rest) or "pre" (before the first day)
  p.schedule = [];
  if (!Array.isArray(raw.schedule) || raw.schedule.length !== p.weeks) err('Schedule must have one row per week');
  else for (const row of raw.schedule) {
    if (!Array.isArray(row) || row.length !== 7) { err('Each schedule week needs 7 days'); continue; }
    p.schedule.push(row.map(c => c === null || c === 'pre' ? c : (typeof c === 'string' && hasKey(p.sessions, c) ? c : err('Schedule refers to an unknown session'))));
  }

  // S2: regular deloads in longer programs
  if (p.weeks > 8) {
    let last = 0;
    for (const w of [...p.deloadWeeks, p.weeks + 1]) { if (w - last - 1 > 8) { err('Programs longer than 8 weeks need a deload (lighter) week at least every 8 weeks'); break; } last = w; }
  }
  if (raw.nutrition != null) p.nutrition = sanitizeNutrition(raw.nutrition, err, txt, n, obj, keys);
  return errors.length ? {errors: [...new Set(errors)].slice(0, 12)} : {program: p};
}

function sanitizeItem(it, err) {
  if (!it || typeof it !== 'object') return null;
  const o = {label: typeof it.label === 'string' ? it.label.slice(0, 120) : err('Item without name'),
    rx: typeof it.rx === 'string' ? it.rx.slice(0, 160) : ''};
  if (isEx(it.ex)) o.ex = it.ex;
  if (it.log === true && o.ex) o.log = true;
  if (it.load && typeof it.load === 'object') {
    const L = it.load, l = {};
    if (L.max != null) l.max = /^[A-Z]{2,4}$/.test(L.max) ? L.max : err('Load refers to an invalid max');
    if (L.f != null) l.f = inRange(L.f, 0.05, 1.5) ? L.f : err('Load factor out of range (S2 limit 0.05–1.5)');
    if (L.own != null) l.own = inRange(L.own, 0, 500) ? L.own : err('Load weight out of range');
    if (L.bwPlus != null) l.bwPlus = inRange(L.bwPlus, 0, 100) ? L.bwPlus : err('Load out of range');
    if (L.refReps != null) l.refReps = inRange(L.refReps, 1, 20) ? L.refReps : err('Load reps out of range');
    for (const f of ['hand', 'one', 'fixed', 'main']) if (L[f] === true) l[f] = true;
    o.load = l;
  }
  // S2: never prescribe more than 110 % of a 1-rep max
  const pcts = [...o.rx.matchAll(/(\d+(?:[.,]\d+)?)\s?%/g)].map(m => parseFloat(m[1].replace(',', '.')));
  if (o.load && pcts.some(x => x > 110)) err(`"${o.label}": more than 110 % of 1RM is not allowed`);
  if (it.test && typeof it.test === 'object' && PG_TESTS.includes(it.test.m)) {
    o.test = {m: it.test.m};
    if (it.test.m === 'time') o.test.id = typeof it.test.id === 'string' && /^[a-z0-9]{2,12}$/.test(it.test.id) ? it.test.id : err('Time test id is invalid');
    if (it.test.m === 'rm') { o.test.max = /^[A-Z]{2,4}$/.test(it.test.max) ? it.test.max : err('Test max is invalid');
      o.test.reps = [1, 3].includes(it.test.reps) ? it.test.reps : err('Max test must be 1 or 3 reps'); }
  }
  return o;
}

function sanitizeNutrition(r, err, txt, n, obj, keys) {
  if (!obj(r)) return err('Nutrition plan is invalid');
  const meal = (m, what) => obj(m) ? {d: txt(m.d, 60, what), w: txt(m.w, 300, what, true) || '', tag: txt(m.tag, 12, what, true),
    p: n(m.p, 0, 300, 'Protein'), c: n(m.c, 0, 400, 'Carbs'), f: n(m.f, 0, 200, 'Fat'), opt: m.opt === true,
    ing: list(m.ing, x => Array.isArray(x) && RE_PKEY.test(x[0]) && inRange(x[1], 0, 5000) ? [x[0], x[1]] : null, 15)} : err(`${what} is invalid`);
  const o = {slots: {}, dayTypes: {}, menus: [], common: {}, ingredients: {}};
  for (const k of keys(r.slots, 'Meal slots')) o.slots[k] = txt(r.slots[k], 40, 'Meal slot');
  for (const k of keys(r.dayTypes, 'Day types')) {
    const d = r.dayTypes[k];
    o.dayTypes[k] = {name: txt(d && d.name, 30, 'Day type'), tip: txt(d && d.tip, 300, 'Day tip', true) || '',
      meals: list(d && d.meals, s => hasKey(o.slots, s) ? s : err('Day type uses an unknown meal slot'), 10)};
  }
  o.dayTypeByCat = {};
  if (obj(r.dayTypeByCat)) for (const c of PG_CATS) if (hasKey(o.dayTypes, r.dayTypeByCat[c])) o.dayTypeByCat[c] = r.dayTypeByCat[c];
  o.defaultDayType = hasKey(o.dayTypes, r.defaultDayType) ? r.defaultDayType : Object.keys(o.dayTypes)[0] || err('No day types');
  o.menus = list(r.menus, m => obj(m) && /^[A-Z0-9]{1,3}$/.test(m.id) ? {id: m.id,
    meals: Object.fromEntries(keys(m.meals, 'Menu').filter(s => hasKey(o.slots, s)).map(s => [s, meal(m.meals[s], 'Meal')]))} : err('Menu is invalid'), 8);
  for (const s of keys(r.common, 'Common meals')) if (hasKey(o.slots, s)) o.common[s] = meal(r.common[s], 'Meal');
  for (const k of keys(r.ingredients, 'Ingredients')) {
    const v = r.ingredients[k];
    o.ingredients[k] = Array.isArray(v) && PG_UNITS.includes(v[1]) ? [txt(v[0], 60, 'Ingredient'), v[1], txt(v[2], 40, 'Ingredient group')] : err('Ingredient is invalid');
  }
  o.groupOrder = list(r.groupOrder, g => typeof g === 'string' ? g.slice(0, 40) : null, 12);
  o.swaps = list(r.swaps, s => ({h: txt(s.h, 40, 'Swap group'), items: list(s.items, i => typeof i === 'string' ? i.slice(0, 120) : null, 12)}), 8);
  o.rules = list(r.rules, x => typeof x === 'string' ? x.slice(0, 300) : null, 20);
  if (obj(r.alcohol)) o.alcohol = {unit: txt(r.alcohol.unit, 20, 'Alcohol unit'), unitHelp: txt(r.alcohol.unitHelp, 120, 'Alcohol help', true) || '',
    kcal: n(r.alcohol.kcal, 0, 400, 'Alcohol kcal'), maxPerWeek: n(r.alcohol.maxPerWeek, 0, 20, 'Alcohol limit')};
  o.supplements = list(r.supplements, s => RE_PKEY.test(s.id) ? {id: s.id, label: txt(s.label, 60, 'Supplement')} : null, 6);
  if (r.water != null) o.water = txt(r.water, 20, 'Water target');
  o.cheatMeal = r.cheatMeal === true;
  // S2: weight change ≤ 1 kg/week here, and ≤ 1 % of body weight per week in the engine
  if (obj(r.weightGoal)) o.weightGoal = {targetKg: n(r.weightGoal.targetKg, 40, 200, 'Target weight', true),
    rateMin: n(r.weightGoal.rateMin, 0, 1, 'Weekly weight change (S2 limit 1 kg)'), rateMax: n(r.weightGoal.rateMax, 0, 1, 'Weekly weight change (S2 limit 1 kg)')};
  o.kcalAdjStep = n(r.kcalAdjStep, 0, 400, 'Calorie step', true) || 200;
  if (!o.menus.length && !Object.keys(o.common).length) err('Nutrition plan has no meals');
  return o;
}

// The enrollment (the user's run of a program) stored in db.enroll
function sanitizeEnroll(e, programs) {
  if (!e || typeof e !== 'object' || !programs.some(p => p.id === e.pid) || !isDate(e.start) || parseD(e.start).getDay() !== 1) return null;
  const nums = (o, lo, hi, re = RE_PKEY) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => re.test(k) && inRange(v, lo, hi)));
  const byDate = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => isDate(k)).map(([k, v]) => [k, f(v)]).filter(([, v]) => v));
  return {
    pid: e.pid, start: e.start,
    maxes: nums(e.maxes, 0, 600), base: nums(e.base, 0, 600), adj: nums(e.adj, 0.5, 1.5, RE_ITEMKEY),
    targetKg: inRange(e.targetKg, 40, 200) ? e.targetKg : undefined,
    kcalAdj: inRange(e.kcalAdj, -600, 600) ? e.kcalAdj : 0,
    done: byDate(e.done, v => v === 1 ? 1 : null),
    mob: byDate(e.mob, v => Array.isArray(v) ? v.filter(i => Number.isInteger(i) && i >= 0 && i < 30) : null),
    tests: byDate(e.tests, v => { const o = nums(v, 0, 40000); return Object.keys(o).length ? o : null; }),
    answers: sanitizeAnswers(e.answers),
    food: byDate(e.food, v => v && typeof v === 'object' ? {
      m: Array.isArray(v.m) ? v.m.filter(s => RE_PKEY.test(s)).slice(0, 12) : [],
      x: nums(v.x, 0, 2000), al: inRange(v.al, 0, 30) ? v.al : undefined,
      sup: Array.isArray(v.sup) ? v.sup.filter(s => RE_PKEY.test(s)).slice(0, 6) : [],
      wa: inRange(v.wa, 0, 15) ? v.wa : undefined, ch: v.ch === true || undefined,
      t: typeof v.t === 'string' && RE_PKEY.test(v.t) ? v.t : undefined} : null),
    shop: Object.fromEntries(Object.entries(e.shop && typeof e.shop === 'object' ? e.shop : {})
      .filter(([k, v]) => /^\d{1,2}$/.test(k) && Array.isArray(v)).map(([k, v]) => [k, v.filter(s => RE_PKEY.test(s)).slice(0, 80)])),
  };
}

/* ---------- engine (F2) ---------- */
const activeProgram = () => db.enroll && db.programs.find(p => p.id === db.enroll.pid) || null;
const pgDate = (w, d) => addDays(db.enroll.start, w * 7 + d);
function pgDay(date) {
  const p = activeProgram();
  if (!p) return null;
  const i = diffDays(db.enroll.start, date);
  if (i < 0 || i >= p.weeks * 7) return null;
  const w = Math.floor(i / 7), d = i % 7, sid = p.schedule[w][d];
  const pre = sid === 'pre' || (p.firstDate && date < p.firstDate);
  return {p, w, d, sid, pre, s: pre || !sid ? null : p.sessions[sid]};
}
const pgPhase = (p, w) => { let l = ''; for (const ph of p.phases) if (w + 1 >= ph.from) l = ph.label; return l; };
const r25 = x => Math.round(x / 2.5) * 2.5, r2 = x => Math.round(x / 2) * 2;
const PG_REPPCT = {1: 1, 2: .91, 3: .88, 4: .86, 5: .83, 6: .80, 7: .775, 8: .75, 9: .725, 10: .70, 11: .675, 12: .65, 15: .6};
const itemKey = it => it.label.replace(/\s*\(.*?\)\s*/g, ' ').replace(/[^\p{L}\p{N} '’.+-]/gu, '').trim().slice(0, 40) || 'item';

// 1RM for a max key: explicit (setup, tests, adjustments) or estimated from logged sets of the linked exercise
function pgMax(key) {
  if (key === 'BW') return null;
  if (db.enroll.maxes[key]) return db.enroll.maxes[key];
  const m = (activeProgram().maxes || []).find(x => x.key === key);
  return m && m.ex ? estimate1rm(m.ex) : null;
}
function estimate1rm(ex, days = 120) {
  const from = addDays(today(), -days);
  let best = 0;
  for (const l of db.lifts) if (l.ex === ex && l.date >= from) for (const s of l.sets) if (s.kg > 0 && s.reps > 0 && s.reps <= 12) best = Math.max(best, e1rm(s.kg, s.reps));
  return best ? r25(best) : null;
}
function parsePct(rx) {
  const s = rx.replace(/(\d+)–(\d+)\s?%/g, (x, a, c) => { const o = []; for (let q = +a; q < +c; q += 10) o.push(q + '%'); o.push(c + '%'); return o.join(' '); });
  const out = [], re = /(\d+(?:,\d+)?)\s?%(?:\s?×(\d+))?/g;
  let m;
  while ((m = re.exec(s))) out.push({p: parseFloat(m[1].replace(',', '.')), reps: m[2] ? +m[2] : null});
  const fb = +((rx.match(/je ×(\d+)/) || [])[1] || (rx.match(/^\d+×(\d+)/) || [])[1] || (rx.match(/%\s?(\d+)\+\d+/) || [])[1] || (rx.match(/(\d)-\d-\d-\d/) || [])[1] || 3);
  for (let i = out.length - 1; i >= 0; i--) if (out[i].reps == null) out[i].reps = (i < out.length - 1 && out[i + 1].reps) || fb;
  const seen = new Set();
  return out.filter(o => !seen.has(o.p) && seen.add(o.p));
}
// Suggested loads for one item: {text, top: {kg, reps}, main, key} or {miss}
function pgSuggest(it, date) {
  const L = it.load;
  if (!L) return null;
  const bw = bodyKgOn(date);
  let ref;
  if (L.bwPlus != null) ref = (bw + L.bwPlus) * (1 + (L.refReps || 5) / 30);
  else if (L.own) ref = L.own;
  else if (L.max === 'BW') ref = bw * (L.f || 1);
  else {
    const m = pgMax(L.max);
    if (!m) return {miss: `Enter your ${((activeProgram().maxes || []).find(x => x.key === L.max) || {label: L.max}).label} 1RM`};
    ref = m * (L.f || 1);
  }
  const main = L.max && L.max !== 'BW' && L.bwPlus == null && (L.main === true || (L.f || 1) === 1);
  if (!main) ref *= db.enroll.adj[itemKey(it)] || 1;
  let rows;
  if (L.fixed) rows = [{lab: '≈', kg: ref, reps: null}];
  else if (/%/.test(it.rx)) rows = parsePct(it.rx).map(o => ({lab: fmt(o.p, 1) + '%', kg: ref * o.p / 100, reps: o.reps}));
  else {
    let reps;
    const m = it.rx.match(/^(\d+)×(\d+)/);
    if (m) reps = [+m[2]];
    else if (/^\d+(-\d+)+/.test(it.rx)) reps = it.rx.match(/^[\d-]+/)[0].split('-').map(Number);
    else if (/^\d+\s?\+/.test(it.rx)) reps = [+it.rx.match(/^(\d+)/)[1]];
    else return null;
    reps = [...new Set(reps)];
    rows = reps.map(r => ({lab: reps.length > 1 ? r + '×' : '', kg: ref * (PG_REPPCT[r] || .6), reps: r}));
  }
  if (!rows.length) return null;
  const rnd = L.hand || L.one ? r2 : r25;
  const show = x => L.bwPlus != null ? (x - bw <= 1.25 ? 'BW' : '+' + fmt(r25(x - bw), 1) + ' kg') : fmt(rnd(x), 1);
  const unit = L.bwPlus != null ? '' : L.hand ? ' kg/hand' : L.one ? ' kg (1 DB)' : ' kg';
  const top = rows.reduce((a, b) => b.kg >= a.kg ? b : a);
  return {main, key: main ? L.max : itemKey(it), top, kgTop: L.bwPlus != null ? Math.max(0, r25(top.kg - bw)) : rnd(top.kg),
    text: rows.map(r => (r.lab ? r.lab + ' ' : '') + show(r.kg)).join(' · ') + unit};
}

/* ---------- double progression (2c, S20) ---------- */
// target reps per set from a prescription: "3×12" → [12,12,12]; "12-10-10-8"; "3×8–12" → bottom 8, top 12; "5×2 @ 90%"
function pgTargets(rx) {
  let m = rx.match(/^(\d+)×(\d+)[–-](\d+)(?!\d|\s?%|\s?(m|s|km|min|sec)\b)/);
  if (m && +m[1] <= 10) return {n: +m[1], reps: Array(+m[1]).fill(+m[3]), lo: +m[2], hi: +m[3]};
  m = rx.match(/^(\d+)×(\d+)(?![\d–-]|\s?(m|s|km|min|sec)\b)/);
  if (m && +m[1] <= 10) return {n: +m[1], reps: Array(+m[1]).fill(+m[2])};
  m = rx.match(/^(\d+(?:-\d+)+)(?!\s?(m|s|km|min)\b)/);
  if (m) { const r = m[1].split('-').map(Number); if (r.length <= 10) return {n: r.length, reps: r}; }
  return null;
}
// prescription of the same exercise on an earlier program day (to know whether the scheme changed)
function pgRxOn(date, ex) {
  const d = pgDay(date);
  if (!d || !d.s) return null;
  for (const b of d.s.blocks) for (const it of b.items) if (it.ex === ex) return it.rx;
  return null;
}
const PG_DP_GAP = 4;
// Progression hint for a logged exercise: {kg, reps, why, step} or null
function pgDouble(it, date, sg) {
  if (!it.ex || !it.log || !db.enroll) return null;
  const ex = exById(it.ex);
  if (ex.time || ex.sec) return null;
  const T = pgTargets(it.rx);
  if (!T) return null;
  const day = pgDay(date);
  if (!day) return null;
  const p = day.p, deload = (p.deloadWeeks || []).includes(day.w + 1);
  let last = null;
  for (const l of db.lifts) if (l.ex === it.ex && l.date < date && l.date >= db.enroll.start && l.sets.length && (!last || l.date > last.date)) last = l;
  if (!last) return null;
  const lastRx = pgRxOn(last.date, it.ex);
  if (lastRx != null && lastRx !== it.rx) return null;          // new scheme → plan decides (off-plan days count as same)
  const sets = last.sets.slice(-T.n), lastKg = Math.max(...sets.map(s => s.kg || 0)), minReps = Math.min(...sets.map(s => s.reps || 0));
  const hit = sets.length >= T.n && sets.every((s, i) => (s.reps || 0) >= T.reps[i]) && (!last.plan || lastKg >= last.plan.kg - 0.01);
  const lastTxt = `last ${fmtD(last.date)}: ${sets.map(s => (s.kg ? fmt(s.kg, 1) + '×' : '') + s.reps).join(', ')}`;
  if (deload) return null;
  if (diffDays(last.date, date) < PG_DP_GAP) return {kg: lastKg, why: `same as ${lastTxt} (next step after ${PG_DP_GAP} days)`};
  // bodyweight (no added kg): +1 rep per set up to the top of the range
  if (!(lastKg > 0)) {
    if (!ex.bw && !(sg && sg.kgTop === 0)) return null;
    const top = T.hi || T.reps[0];
    if (!hit && T.lo && minReps >= T.lo) return {kg: 0, reps: Math.min(top, minReps + 1), why: `+1 rep — ${lastTxt}`};
    if (!hit) return {kg: 0, why: `same — finish all reps first (${lastTxt})`};
    return {kg: 0, why: `all reps done — add load or a harder variant (${lastTxt})`};
  }
  if (!hit) {
    if (T.lo && minReps >= T.lo && minReps < T.hi) return {kg: lastKg, reps: minReps + 1, why: `+1 rep — ${lastTxt}`};
    return {kg: lastKg, why: `same weight — finish all reps first (${lastTxt})`};
  }
  // one step, never more than 10 % of the weight (S20)
  const L = it.load || {}, db1 = L.hand || L.one || /dumbbell|kettlebell/i.test(ex.name);
  const std = db1 ? 2 : 2.5, cap10 = lastKg * 0.1;
  const step = std <= cap10 ? std : Math.floor(cap10);
  if (step < 1) return {kg: lastKg, reps: (T.hi || T.reps[0]) + 1, why: `+1 rep — weight too light for a 10 % step (${lastTxt})`};
  let kg = lastKg + step;
  if (sg && !sg.miss && sg.kgTop > 0) {
    if (sg.kgTop >= kg) return null;                              // the plan is already heavier
    if (sg.main) kg = Math.min(kg, Math.max(lastKg, Math.floor(sg.kgTop * 1.05 / 2.5) * 2.5)); // ≤ 5 % above the 1RM-based weight
    if (kg <= lastKg) return {kg: lastKg, why: `same weight — at the limit of your 1RM (${lastTxt})`};
  }
  return {kg, reps: T.lo ? T.lo : null, step: kg - lastKg, why: `+${fmt(kg - lastKg, 1)} kg — all reps ${T.lo ? 'at the top of the range ' : ''}last time (${lastTxt})`};
}

// what the card shows: with a plan weight, only steps or rep goals; without one, every hint
function pgShownDouble(it, date, sg) {
  const dp = pgDouble(it, date, sg);
  if (!dp) return null;
  if (sg && !sg.miss && !dp.step && !dp.reps) return null;
  return dp;
}
/* ---------- pace targets (2c, S21) ---------- */
const PG_ZONES = {easy: [1.20, 1.30], long: [1.20, 1.30], tempo: [1.06, 1.10], short: [0.96, 0.98], mid: [0.99, 1.02], hyrox: [1.08, 1.15]};
const riegel5 = (sec, km) => sec * Math.pow(5 / km, 1.06);
const isRunAct = a => a.kind === 'c' && /\b(run|jog|running|lauf)/i.test(a.name);
// 5 km reference pace (s/km) on a date: latest time trial, improved by faster logged runs (≥ 3 km, last 60 days)
function pgPaceRef(date) {
  if (!db.enroll) return null;
  const tests = [];
  for (const [d, t] of Object.entries(db.enroll.tests || {})) {
    if (d > date) continue;
    if (inRange(t.t_run5k, 720, 3600)) tests.push({d, s: t.t_run5k, src: `5 km ${fmtDur(t.t_run5k)}`});
    if (inRange(t.t_run10k, 1500, 7200)) tests.push({d, s: riegel5(t.t_run10k, 10), src: `10 km ${fmtDur(t.t_run10k)}`});
  }
  tests.sort((a, b) => a.d < b.d ? -1 : 1);
  let ref = null;
  const cap = (n, old) => n.s < old.s * 0.97 ? {...n, s: old.s * 0.97, capped: true} : n;   // at most 3 % faster per new result
  for (const t of tests) ref = ref ? cap(t, ref) : t;
  const from = addDays(date, -60);
  let best = null;
  for (const c of db.cardio) {
    if (c.date > date || c.date < from || (ref && c.date <= ref.d) || !(c.dist >= 3) || !(c.min > 0) || !isRunAct(exById(c.act))) continue;
    const pace = c.min * 60 / c.dist;
    if (pace < 150 || pace > 720) continue;
    const s = riegel5(c.min * 60, c.dist);
    if (!best || s < best.s) best = {d: c.date, s, src: `run ${fmt(c.dist, 1)} km ${fmtDur(Math.round(c.min * 60))}`};
  }
  if (best && (!ref || best.s < ref.s)) ref = ref ? cap(best, ref) : best;
  return ref && {pace: ref.s / 5, src: ref.src + (ref.capped ? ', max. 3 % faster per result' : ''), d: ref.d};
}
// which zone a run item belongs to (generated templates; works for older programs too)
function pgRunKind(it) {
  if (it.ex || it.test) return null;
  const l = it.label;
  if (/bike|velo|row|rudern|ski/i.test(l)) return null;
  if (/^(intervals?|intervalle)\b/i.test(l)) {
    const m = it.rx.match(/×\s?(\d+(?:[.,]\d+)?)\s?(m|km)\b/);
    if (!m) return null;
    const meters = parseFloat(m[1].replace(',', '.')) * (m[2] === 'km' ? 1000 : 1);
    return meters <= 600 ? 'short' : 'mid';
  }
  if (/^(tempo run|tempolauf)/i.test(l)) return 'tempo';
  if (/^(long|langer)/i.test(l)) return 'long';
  if (/^(easy run|lockerer lauf)/i.test(l)) return 'easy';
  return null;
}
const fmtPaceS = s => { const r = Math.round(s); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };
function pgPaceText(kind, date) {
  const R = kind && pgPaceRef(date);
  if (!R) return null;
  let [a, b] = PG_ZONES[kind];
  if (kind === 'easy' || kind === 'long') a = Math.max(a, 1.15);                  // easy never faster than 5 km pace × 1.15
  return `Target ${fmtPaceS(R.pace * a)}–${fmtPaceS(R.pace * b)} /km (from ${R.src}, ${fmtD(R.d)}) · or by feel`;
}

// After a logged set on a planned exercise: adjust like the prop plan (S2: +5 % at most per entry)
function pgAfterSet(l, set) {
  if (!db.enroll || !l.plan || l.plan.dp || !(set.reps > 0)) return null;   // dp: progression-only plan, no 1RM link
  const P = l.plan, planned = e1rm(P.kg + (P.bw || 0), P.reps || 1), actual = e1rm(set.kg + (P.bw || 0), set.reps);
  if (!(planned > 0)) return null;
  let ratio = Math.min(1.5, Math.max(.5, actual / planned));
  if (ratio > .9 && ratio < 1.05) return null;
  if (ratio >= 1.05) ratio = 1.05;
  if (P.main) {
    const old = pgMax(P.key);
    if (!old) return null;
    // round toward the old value so an increase never exceeds the +5 % cap (S2)
    db.enroll.maxes[P.key] = ratio > 1 ? Math.max(old, Math.floor(old * ratio / 2.5) * 2.5) : r25(old * ratio);
    return `${P.key} 1RM ${fmt(old, 1)} → ${fmt(db.enroll.maxes[P.key], 1)} kg, plan updated`;
  }
  db.enroll.adj[P.key] = Math.min(1.5, Math.max(.5, (db.enroll.adj[P.key] || 1) * ratio));
  return `${exById(l.ex).name}: suggestions now ${signed((db.enroll.adj[P.key] - 1) * 100, 0)} %`;
}

/* ---------- nutrition (F4) ---------- */
const pgNut = () => { const p = activeProgram(); return p && p.nutrition || null; };
function pgDayType(date) {
  const f = db.enroll.food[date];
  return f && f.t && hasKey(pgNut().dayTypes, f.t) ? f.t : pgPlannedType(date);
}
function pgPlannedType(date) {
  const N = pgNut(), day = pgDay(date);
  if (!day || day.pre || !day.s || day.s.off) return N.dayTypes.ruhe ? 'ruhe' : N.defaultDayType;
  if (day.s.dayType && hasKey(N.dayTypes, day.s.dayType)) return day.s.dayType;
  return N.dayTypeByCat[day.s.cat] || N.defaultDayType;
}
const pgMenu = date => { const N = pgNut(); return N.menus.length ? N.menus[Math.max(0, Math.floor(diffDays(db.enroll.start, date) / 7)) % N.menus.length] : null; };
const pgMeal = (date, slot) => { const N = pgNut(), m = pgMenu(date); return N.common[slot] || (m && m.meals[slot]) || null; };
const mealKcal = m => m.p * 4 + m.c * 4 + m.f * 9;
function pgTarget(date) {
  const N = pgNut();
  let p = 0, c = 0, f = 0;
  for (const s of N.dayTypes[pgDayType(date)].meals) { const m = pgMeal(date, s); if (m && !m.opt) { p += m.p; c += m.c; f += m.f; } }
  c += (db.enroll.kcalAdj || 0) / 4;
  let kcal = p * 4 + c * 4 + f * 9, floored = false;
  const b = bmr(date);                                   // S2: never below resting metabolism
  if (b && kcal < b) { c += (b - kcal) / 4; kcal = b; floored = true; }
  return {p, c, f, kcal, floored};
}
function pgIntake(date) {
  const N = pgNut(), e = db.enroll.food[date];
  if (!e) return null;
  let p = 0, c = 0, f = 0, k = 0;
  for (const s of e.m) { const m = pgMeal(date, s); if (m) { p += m.p; c += m.c; f += m.f; } }
  p += e.x.p || 0; c += e.x.c || 0; f += e.x.f || 0;
  k = p * 4 + c * 4 + f * 9 + (e.al || 0) * (N.alcohol ? N.alcohol.kcal : 0);
  return {p, c, f, kcal: k, any: e.m.length || e.x.p || e.x.c || e.x.f || e.al};
}
function pgFoodSet(date, fn) {
  const e = db.enroll.food[date] || {m: [], x: {}, sup: []};
  fn(e);
  const empty = !e.m.length && !Object.keys(e.x).length && e.al === undefined && !e.sup.length && !e.wa && !e.ch && !e.t;
  if (empty) delete db.enroll.food[date]; else db.enroll.food[date] = e;
  // keep the Log's "calories eaten" and "protein" in step with the checked meals
  const I = pgIntake(date);
  if (I && I.any) { db.days[date] = db.days[date] || {}; db.days[date].eat = Math.round(I.kcal); db.days[date].prot = Math.round(I.p); }
  save(); render();
}
const pgAlcWeek = date => { const ws = weekStart(date); let n = 0; for (let i = 0; i < 7; i++) { const e = db.enroll.food[addDays(ws, i)]; if (e && e.al) n += e.al; } return n; };
function pgWeightAdvice() {
  const N = pgNut(), goal = N && N.weightGoal;
  if (!goal) return null;
  const pts = keysOf('kg').filter(k => k >= addDays(today(), -21)).map(k => ({x: k, y: db.days[k].kg}));
  const s = slopePerDay(pts), target = db.enroll.targetKg || goal.targetKg;
  const bw = bodyKgOn(today()), cap = bw * 0.01;              // S2: at most 1 % of body weight per week
  const lo = Math.min(goal.rateMin, cap), hi = Math.min(goal.rateMax, cap);
  if (s == null) return {msg: 'Weigh yourself 3–4 mornings a week. After about 10 days the trend shows whether the calories fit.'};
  const rate = s * 7, gaining = target == null || target >= bw;
  const r = gaining ? rate : -rate;
  if (r < lo) return {msg: `Trend ${signed(rate, 2)} kg/week – slower than planned (${fmt(lo, 2)}–${fmt(hi, 2)}).`, adj: gaining ? N.kcalAdjStep : -N.kcalAdjStep};
  if (r > hi) return {msg: `Trend ${signed(rate, 2)} kg/week – faster than planned (${fmt(lo, 2)}–${fmt(hi, 2)}).`, adj: gaining ? -N.kcalAdjStep : N.kcalAdjStep};
  return {msg: `Trend ${signed(rate, 2)} kg/week – on plan.`};
}
function pgShopping(w) {
  const N = pgNut(), tot = {};
  for (let d = 0; d < 7; d++) {
    const date = pgDate(w, d), day = pgDay(date);
    if (!day || day.pre) continue;
    for (const s of N.dayTypes[pgDayType(date)].meals) { const m = pgMeal(date, s); if (m && !m.opt) for (const [k, q] of m.ing) tot[k] = (tot[k] || 0) + q; }
  }
  return tot;
}
function fmtQty(unit, q) {
  if (unit === 'g') { const g = Math.ceil(q / 50) * 50; return g >= 1000 ? fmt(Math.ceil(g / 100) / 10, 1) + ' kg' : g + ' g'; }
  if (unit === 'ml') return fmt(Math.ceil(q / 500) / 2, 1) + ' l';
  return Math.ceil(q) + ' ' + unit;
}

/* ---------- import, start, end ---------- */
function pgImport(raw) {
  const res = sanitizeProgram(raw);
  if (res.errors) return sheet('Program not imported', `<div class="small muted" style="margin-bottom:8px">Nothing was imported. The file has these problems:</div>` +
    res.errors.map(e => `<div class="list-row small">${esc(e)}</div>`).join(''));
  const p = res.program, i = db.programs.findIndex(x => x.id === p.id);
  if (i >= 0 && !confirm(`Replace your copy of "${p.name}"? Your progress stays.`)) return;
  if (i >= 0) db.programs[i] = p; else db.programs.push(p);
  save(); S.tab = 'lib'; S.libTab = 'p'; render(); pgPreview(p.id);
}
function pgPreview(id) {
  const p = db.programs.find(x => x.id === id);
  const perWeek = avg(p.schedule.map(r => r.filter(c => c && c !== 'pre' && !p.sessions[c].off).length));
  const active = db.enroll && db.enroll.pid === id;
  sheet(p.name, `<div class="small muted" style="margin-bottom:10px">${p.weeks} weeks · ~${fmt(perWeek, 1)} sessions/week${p.nutrition ? ' · nutrition plan' : ''}${p.author ? ' · by ' + esc(p.author) : ''}${p.event ? ` · ${esc(p.event.label)} ${fmtLong(p.event.date)}` : ''}</div>
    ${p.description ? `<p class="small" style="margin-bottom:10px">${esc(p.description)}</p>` : ''}
    <div class="card" style="padding:4px 14px">${p.phases.map((ph, i) => `<div class="list-row small"><span class="grow">${esc(ph.label)}</span><span class="muted">week ${ph.from}${p.phases[i + 1] ? '–' + (p.phases[i + 1].from - 1) : '–' + p.weeks}</span></div>`).join('')}</div>
    ${p.guidance.map(g => `<details class="card" style="padding:10px 14px"><summary style="font-weight:600">${esc(g.h)}</summary><p class="small" style="margin-top:8px;white-space:pre-line">${esc(g.text)}</p></details>`).join('')}
    <div class="tiny muted">This program is a guide, not medical advice. Adjust it with your coach if something hurts.</div>`,
    `${active ? '' : `<button class="btn danger" id="pgdel">Remove</button>`}<button class="btn primary" id="pgstart">${active ? 'Active' : 'Start program'}</button>`, pnl => {
    pnl.classList.add('tall');
    if (!active) $('#pgdel', pnl).onclick = () => { if (!confirm(`Remove "${p.name}" from this phone?`)) return; db.programs = db.programs.filter(x => x.id !== id); save(); closeSheet(); render(); };
    $('#pgstart', pnl).onclick = () => { if (!active) pgSetup(id); };
  });
}
function pgSetup(id) {
  const p = db.programs.find(x => x.id === id);
  const start = p.startDate || addDays(today(), (8 - parseD(today()).getDay()) % 7);   // today if Monday, else next Monday
  const est = Object.fromEntries((p.maxes || []).map(m => [m.key, m.ex ? estimate1rm(m.ex) : null]));
  sheet('Start ' + p.name, `<div class="stack">
    ${p.startDate ? `<div class="small">Starts on <b>${fmtLong(p.startDate)}</b>${p.event ? ` and ends with ${esc(p.event.label)} on ${fmtLong(p.event.date)}` : ''}.</div>`
      : `<div><label class="field-label" for="pg-start">Start (Monday of week 1)</label><input id="pg-start" type="date" value="${start}"></div>`}
    ${(p.maxes || []).length ? `<div class="small muted">Your 1-rep max (kg). Leave empty to estimate it from your logged sets${Object.values(est).some(Boolean) ? ' (pre-filled where we have data)' : ''}; test days update them.</div>
      <div class="grid2">${p.maxes.map(m => field('pg-max-' + m.key, esc(m.label) + ' 1RM', est[m.key] || '', 'kg')).join('')}</div>` : ''}
    ${p.nutrition && p.nutrition.weightGoal ? field('pg-target', 'Target body weight (kg)', p.nutrition.weightGoal.targetKg || '', 'e.g. 80') : ''}
    <div class="tiny muted">Missed sessions don't shift the calendar: do them later that week or skip them.</div></div>`,
    `<button class="btn primary" id="pgok">Start</button>`, pnl => {
    $('#pgok', pnl).onclick = () => {
      const s = p.startDate || $('#pg-start', pnl).value;
      if (!isDate(s) || parseD(s).getDay() !== 1) return toast('Pick a Monday as the start');
      const maxes = {};
      for (const m of p.maxes || []) { const v = num($('#pg-max-' + m.key, pnl).value); if (v > 0 && v <= 600) maxes[m.key] = r25(v); }
      const t = $('#pg-target', pnl) ? num($('#pg-target', pnl).value) : NaN;
      if (db.enroll && !confirm('Replace your current program? Its progress on this phone is ended.')) return;
      db.enroll = {pid: p.id, start: s, maxes, base: {...maxes}, adj: {}, kcalAdj: 0, done: {}, mob: {}, tests: {}, food: {}, shop: {},
        targetKg: inRange(t, 40, 200) ? t : undefined};
      save(); closeSheet(); S.tab = 'log'; S.date = today() < s ? s : today(); render(); toast('Program started');
    };
  });
}

/* ---------- views ---------- */
function pgItemHtml(it, date, i, sess) {
  if (it.test) {
    const t = (db.enroll.tests[date] || {})[pgTestKey(it.test)];
    const val = it.test.m === 'bw' ? valOf('kg', date) : t;
    const timed = it.test.m === 'bronco' || it.test.m === 'time';
    const shown = val == null ? '' : timed ? fmtDur(val) : fmt(val, 2);
    const ph = timed ? (it.test.m === 'time' ? 'h:mm:ss' : 'm:ss') : it.test.m === 'sprint10' ? 's' : 'kg';
    return `<div class="list-row" style="gap:10px"><span class="grow small">${esc(it.label)}</span>
      <input style="width:96px;min-height:36px;padding:6px 8px;text-align:right" data-pgtest="${i}" data-sess="${esc(sess)}" type="text" inputmode="${timed ? 'text' : 'decimal'}" placeholder="${ph}" value="${esc(shown)}" aria-label="${esc(it.label)}"></div>`;
  }
  const sg = pgSuggest(it, date), dp = pgShownDouble(it, date, sg), pace = pgPaceText(pgRunKind(it), date);
  const line = (t, c) => `<span class="tiny${c ? '' : ' muted'}" style="display:block${c ? ';color:var(--accent)' : ''}">${esc(t)}</span>`;
  const dpTxt = dp && (dp.kg > 0 ? `${fmt(dp.kg, 1)} kg${dp.reps ? ' × ' + dp.reps : ''} · ` : dp.reps ? `${dp.reps} reps · ` : '') + dp.why;
  return `<div class="list-row" style="align-items:flex-start;gap:10px"><span class="grow small">${esc(it.label)}${sg && !sg.miss && !(dp && dp.step) ? line(sg.text, 1) : sg && sg.miss && !dp ? line(sg.miss) : ''}${dp ? line(dpTxt, dp.step || dp.reps) : ''}${pace ? line(pace, 1) : ''}</span>
    <span class="small num muted" style="text-align:right;max-width:45%">${esc(it.rx)}</span></div>`;
}
const pgTestKey = t => t.m === 'rm' ? `${t.max}${t.reps}rm` : t.m === 'time' ? 't_' + t.id : t.m;
// "m:ss", "h:mm:ss" or plain seconds → seconds
const parseTime = raw => /^\d+([:.]\d{1,2}){1,2}$/.test(raw) ? raw.split(/[:.]/).reduce((a, x) => a * 60 + +x, 0) : num(raw);
function pgSessionHtml(day, date) {
  const s = day.s, sid = day.sid;
  return s.blocks.map((b, bi) => `<div style="margin-top:8px"><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700">${esc(b.h)}</div>
    ${b.items.map((it, ii) => pgItemHtml(it, date, bi + ':' + ii, sid)).join('')}${b.p ? `<div class="tiny muted" style="margin-top:4px">${esc(b.p)}</div>` : ''}${b.p && /400 m (run|Lauf)/i.test(b.p) && pgPaceText('hyrox', date) ? `<div class="tiny" style="color:var(--accent)">Runs: ${esc(pgPaceText('hyrox', date))}</div>` : ''}</div>`).join('');
}
// "Today" card on the Log tab
function viewPgToday() {
  const day = pgDay(S.date);
  if (!day) return '';
  const p = day.p, date = S.date, done = db.enroll.done[date];
  const color = day.s ? PG_CAT_COLOR[day.s.cat] : 'var(--faint)';
  let h = secTitle(`Plan · week ${day.w + 1} of ${p.weeks}`, color, `<span class="tiny muted">${esc(pgPhase(p, day.w))}</span>`) + `<div class="card">`;
  if (day.pre) return h + `<div class="small muted">The program starts on ${fmtLong(p.firstDate)}.</div></div>`;
  if (!day.s || day.s.off) h += `<div style="font-weight:700">${esc(day.s ? day.s.title : 'Rest day')}</div><div class="small muted">${esc(day.s ? day.s.sub : 'Recover, walk, mobility')}</div>`;
  else {
    const loggable = day.s.blocks.some(b => b.items.some(it => it.log));
    h += `<div class="row" style="align-items:flex-start"><div class="grow"><div style="font-weight:700;font-size:16px">${esc(day.s.title)}</div><div class="small muted">${esc(p.catLabels[day.s.cat])}${day.s.sub ? ' · ' + esc(day.s.sub) : ''}</div></div>
      ${done ? '<span class="badge" style="color:var(--good)">done ✓</span>' : ''}</div>${pgSessionHtml(day, date)}
      <div class="btn-row" style="margin-top:12px">${loggable ? `<button class="btn sm primary" data-act="pg-startsess">Start session</button>` : ''}<button class="btn sm" data-act="pg-done">${done ? 'Mark not done' : 'Mark done'}</button></div>`;
  }
  const note = p.weekNotes[String(day.w + 1)];
  if (note && day.d === 0) h += `<div class="tiny muted" style="margin-top:10px">${esc(note)}</div>`;
  if (p.mobility) {
    const got = new Set(db.enroll.mob[date] || []);
    h += `<details style="margin-top:12px"><summary class="small" style="font-weight:600">${esc(p.mobility.title)} · ${got.size}/${p.mobility.items.length}</summary>
      ${p.mobility.items.map(([a, r], i) => `<button class="list-row" data-act="pg-mob" data-i="${i}"><span class="check ${got.has(i) ? 'on' : ''}">${got.has(i) ? '✓' : ''}</span><span class="grow small">${esc(a)}</span><span class="tiny muted">${esc(r)}</span></button>`).join('')}</details>`;
  }
  return h + `</div>` + viewPgNutrition(date);
}
function viewPgNutrition(date) {
  const N = pgNut(), day = pgDay(date);
  if (!N || !day || day.pre) return '';
  const e = db.enroll.food[date] || {m: [], x: {}, sup: []}, dt = pgDayType(date), Z = pgTarget(date), I = pgIntake(date) || {p: 0, c: 0, f: 0, kcal: 0};
  const bar = (l, a, b, u, color) => goalRow(l, `<b>${fmt(a)}</b> / ${fmt(b)} ${u}`, b ? a / b : 0, a > b * 1.05 ? 'var(--gold)' : color);
  const menu = pgMenu(date), on = new Set(e.m);
  let h = secTitle(`Nutrition plan${menu ? ' · menu ' + esc(menu.id) : ''}`, 'var(--food)') + `<div class="card">`;
  h += `<div class="chips" style="margin-bottom:6px">${Object.entries(N.dayTypes).map(([k, d]) => `<button class="chip ${k === dt ? 'on' : ''}" data-act="pg-daytype" data-k="${esc(k)}">${esc(d.name)}</button>`).join('')}</div>
    ${N.dayTypes[dt].tip ? `<div class="tiny muted" style="margin-bottom:4px">${esc(N.dayTypes[dt].tip)}</div>` : ''}
    ${bar('Calories', I.kcal, Z.kcal, 'kcal', 'var(--food)')}${bar('Protein', I.p, Z.p, 'g', 'var(--lift)')}${bar('Carbs', I.c, Z.c, 'g', 'var(--cardio)')}${bar('Fat', I.f, Z.f, 'g', 'var(--sleep)')}
    ${Z.floored ? '<div class="tiny muted">Target raised to your resting metabolism (safety limit).</div>' : ''}`;
  h += `<div style="margin-top:8px">${N.dayTypes[dt].meals.map(s => { const m = pgMeal(date, s); if (!m) return '';
    return `<button class="list-row" data-act="pg-meal" data-s="${esc(s)}" style="align-items:flex-start"><span class="check ${on.has(s) ? 'on' : ''}">${on.has(s) ? '✓' : ''}</span>
      <span class="grow"><span class="small" style="font-weight:600;display:block">${esc(N.slots[s])} · ${esc(m.d)}${m.tag ? ` <span class="badge">${esc(m.tag)}</span>` : ''}${m.opt ? ' <span class="badge">extra</span>' : ''}</span><span class="tiny muted">${esc(m.w)}</span></span>
      <span class="tiny muted num" style="text-align:right">${fmt(mealKcal(m))} kcal<br>${m.p} g P</span></button>`; }).join('')}</div>`;
  h += `<details style="margin-top:8px"><summary class="small" style="font-weight:600">Something else eaten</summary><div class="grid2" style="margin-top:8px;grid-template-columns:1fr 1fr 1fr">
    ${[['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fat g']].map(([k, l]) => field('pg-x-' + k, l, e.x[k] || '', '0')).join('')}</div><button class="btn sm" style="margin-top:8px" data-act="pg-extra">Save</button></details>`;
  if (N.alcohol) {
    const wk = pgAlcWeek(date), A = N.alcohol;
    h += `<div class="row" style="margin-top:12px"><span class="grow small" style="font-weight:600">Alcohol today</span>
      <div class="stepper" style="width:130px"><button type="button" data-act="pg-alc" data-d="-1" aria-label="Less">−</button><input readonly value="${e.al || 0}" aria-label="${esc(A.unit)}"><button type="button" data-act="pg-alc" data-d="1" aria-label="More">+</button></div></div>
      <div class="tiny muted">${esc(A.unit)}${A.unitHelp ? ' (' + esc(A.unitHelp) + ')' : ''} · this week <b style="color:${wk > A.maxPerWeek ? 'var(--bad)' : 'inherit'}">${wk} of max. ${A.maxPerWeek}</b></div>`;
  }
  if (N.supplements.length || N.water || N.cheatMeal) {
    const sup = new Set(e.sup);
    h += `<div style="margin-top:10px">${N.supplements.map(s => `<button class="list-row" data-act="pg-sup" data-s="${esc(s.id)}"><span class="check ${sup.has(s.id) ? 'on' : ''}">${sup.has(s.id) ? '✓' : ''}</span><span class="grow small">${esc(s.label)}</span></button>`).join('')}
      ${N.cheatMeal ? `<button class="list-row" data-act="pg-cheat"><span class="check ${e.ch ? 'on' : ''}">${e.ch ? '✓' : ''}</span><span class="grow small">Cheat meal today</span></button>` : ''}
      ${N.water ? `<div class="row" style="margin-top:6px"><span class="grow small">Water (litres, target ${esc(N.water)})</span><div style="width:130px">${stepper('pg-water', e.wa || '', 0.5, '', '0', 0)}</div></div>` : ''}</div>`;
  }
  const adv = pgWeightAdvice();
  if (adv) h += `<div class="tiny muted" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">${esc(adv.msg)}${db.enroll.kcalAdj ? ` Current adjustment ${signed(db.enroll.kcalAdj, 0)} kcal.` : ''}</div>
    ${adv.adj ? `<button class="btn sm" style="margin-top:6px" data-act="pg-kadj" data-v="${adv.adj}">${signed(adv.adj, 0)} kcal per day</button>` : ''}${db.enroll.kcalAdj ? ` <button class="btn sm" style="margin-top:6px" data-act="pg-kadj" data-v="0">Reset</button>` : ''}`;
  return h + `</div>`;
}

// Programs segment in the Exercises tab
function viewPrograms() {
  const p = activeProgram();
  let h = '';
  if (p) {
    const idx = diffDays(db.enroll.start, today()), wk = Math.min(p.weeks - 1, Math.max(0, Math.floor(idx / 7)));
    if (S.pgWeek == null) S.pgWeek = wk;
    const w = Math.min(p.weeks - 1, Math.max(0, S.pgWeek));
    let planned = 0, done = 0;
    for (let i = 0; i <= Math.min(idx, p.weeks * 7 - 1); i++) { const date = addDays(db.enroll.start, i), d = pgDay(date); if (d && d.s && !d.s.off) { planned++; if (db.enroll.done[date]) done++; } }
    h += `<div class="card"><div style="font-weight:700;font-size:17px">${esc(p.name)}</div>
      <div class="small muted">${idx < 0 ? `Starts ${fmtLong(db.enroll.start)}` : idx >= p.weeks * 7 ? 'Finished' : `Week ${wk + 1} of ${p.weeks} · ${esc(pgPhase(p, wk))}`}</div>
      ${goalRow('Sessions done so far', `<b>${done}</b> / ${planned}`, planned ? done / planned : 0, 'var(--accent)')}
      <div class="btn-row" style="margin-top:8px"><button class="btn sm" data-act="pg-maxes">1RM values</button>${p.nutrition ? '<button class="btn sm" data-act="pg-shop">Shopping list</button>' : ''}<button class="btn sm" data-act="pg-info" data-id="${esc(p.id)}">About</button><button class="btn sm danger" data-act="pg-end">End</button></div></div>`;
    h += `<div class="sec-title"><button class="icon-btn" data-act="pg-week" data-d="-1" aria-label="Previous week" ${w === 0 ? 'disabled' : ''}>${ICON.left}</button>
      <h2 class="grow" style="text-align:center">Week ${w + 1} · ${fmtD(pgDate(w, 0))} – ${fmtD(pgDate(w, 6))}</h2>
      <button class="icon-btn" data-act="pg-week" data-d="1" aria-label="Next week" ${w === p.weeks - 1 ? 'disabled' : ''}>${ICON.right}</button></div>
      <div class="tiny muted" style="margin:-6px 2px 8px;text-align:center">${esc(pgPhase(p, w))}</div>
      ${p.weekNotes[String(w + 1)] ? `<div class="tiny muted" style="margin:0 2px 8px">${esc(p.weekNotes[String(w + 1)])}</div>` : ''}
      <div class="card" style="padding:2px 14px">${[0, 1, 2, 3, 4, 5, 6].map(d => { const date = pgDate(w, d), day = pgDay(date), s = day && day.s;
        return `<button class="list-row" data-act="pg-day" data-date="${date}" ${!s || s.off ? 'disabled' : ''}><span class="dot" style="background:${s ? PG_CAT_COLOR[s.cat] : 'var(--faint)'};width:10px;height:10px"></span>
          <span class="grow"><span class="small" style="font-weight:600;display:block">${fmtD(date, {weekday: 'short'})} ${fmtD(date)}${date === today() ? ' · today' : ''}</span><span class="tiny muted">${esc(day && day.pre ? 'Before start' : s ? s.title : 'Rest')}</span></span>
          ${db.enroll.done[date] ? '<span style="color:var(--good)">✓</span>' : ''}</button>`; }).join('')}</div>`;
  }
  h += `<div class="sec-title"><h2>Recommended programs</h2></div>`;
  if (!window.FT_TPL) { loadTemplates().then(render, () => {}); h += `<div class="card"><div class="empty">Loading…</div></div>`; }
  else for (const [id, t] of Object.entries(FT_TPL.T)) h += `<button class="card list-row" style="display:block;padding:14px" data-act="pg-quiz" data-id="${esc(id)}"><div class="t">${esc(t.name[uiLang()])}</div><div class="s">${esc(t.desc[uiLang()])}</div></button>`;
  h += `<div class="sec-title"><h2>Programs on this phone</h2><button class="btn sm" data-act="pg-import">Import file</button></div>`;
  if (!db.programs.length) h += `<div class="card"><div class="empty">No programs yet. Import a FitTrack program file (.json) — e.g. one a teammate shared with you. Recommended templates and a questionnaire follow in the next update.</div></div>`;
  for (const q of db.programs) h += `<button class="card list-row" style="display:block;padding:14px" data-act="pg-info" data-id="${esc(q.id)}"><div class="t">${esc(q.name)}${db.enroll && db.enroll.pid === q.id ? '<span class="badge" style="color:var(--good)">active</span>' : ''}</div><div class="s">${q.weeks} weeks${q.nutrition ? ' · with nutrition plan' : ''}${q.author ? ' · ' + esc(q.author) : ''}</div></button>`;
  return h;
}

// Program section in the Progress tab
function viewPgProgress() {
  const p = activeProgram();
  if (!p) return '';
  const start = db.enroll.start, last = Math.min(p.weeks - 1, Math.floor(diffDays(start, today()) / 7));
  if (last < 0) return '';
  let h = secTitle('Program: ' + esc(p.name), 'var(--accent)');
  // sessions per week, done vs planned (up to today)
  const wk = [];
  for (let w = 0; w <= last; w++) { let pl = 0, dn = 0; for (let d = 0; d < 7; d++) { const date = pgDate(w, d); if (date > today()) continue; const day = pgDay(date); if (day && day.s && !day.s.off) { pl++; if (db.enroll.done[date]) dn++; } } wk.push({label: 'W' + (w + 1), y: dn, y2: pl}); }
  h += `<div class="card">${barChart(wk, 'var(--accent)', 0, 'var(--faint)')}<div class="legend"><span><span class="dot" style="background:var(--accent)"></span>Done</span><span><span class="dot" style="background:var(--faint)"></span>Planned</span></div></div>`;
  // 1RM: tests and logged sets vs the planned line
  const keys = (p.maxes || []).filter(m => m.ex || m.gain);
  if (keys.length) {
    if (!keys.some(m => m.key === S.pgLift)) S.pgLift = keys[0].key;
    const m = keys.find(x => x.key === S.pgLift), pts = [];
    for (const l of db.lifts) if (l.ex === m.ex && l.date >= start) { const b = Math.max(0, ...l.sets.filter(s => s.reps > 0 && s.reps <= 12).map(s => e1rm(s.kg, s.reps))); if (b) pts.push({x: l.date, y: b}); }
    for (const [d, t] of Object.entries(db.enroll.tests)) for (const r of [1, 3]) if (t[m.key + r + 'rm']) pts.push({x: d, y: t[m.key + r + 'rm'] * (r === 3 ? 1.1 : 1)});
    pts.sort((a, b) => a.x < b.x ? -1 : 1);
    const base = db.enroll.base[m.key] || (pts[0] && pts[0].y);
    const goal = base && m.gain ? r25(base * m.gain) : null;
    h += `<div class="card"><div class="chips" style="margin-bottom:8px">${keys.map(k => `<button class="chip ${k.key === S.pgLift ? 'on' : ''}" data-act="pg-lift" data-k="${k.key}">${esc(k.label)}</button>`).join('')}</div>
      ${lineChart(pts, 'var(--lift)', 1, goal)}<div class="tiny muted" style="margin-top:6px">Estimated 1RM from your logged sets and tests${goal ? ` · goal line ${fmt(goal, 1)} kg by the end (+${fmt((m.gain - 1) * 100)} %)` : ''}.</div></div>`;
  }
  // field tests, incl. timed tests (5 km, HYROX simulation, …) labelled from the program
  const timeLabels = {};
  for (const s of Object.values(p.sessions)) for (const b of s.blocks) for (const it of b.items) if (it.test && it.test.m === 'time') timeLabels['t_' + it.test.id] = it.label;
  for (const [k, l] of Object.entries(timeLabels)) {
    const pts = Object.entries(db.enroll.tests).filter(([, t]) => t[k]).map(([d, t]) => ({x: d, y: t[k]})).sort((a, b) => a.x < b.x ? -1 : 1);
    if (pts.length) h += `<div class="card"><div class="row"><span class="grow small" style="font-weight:600">${esc(l)} · lower is better</span><span class="small num">${fmtDur(pts[pts.length - 1].y)}</span></div>${lineChart(pts, 'var(--cardio)', 0)}</div>`;
  }
  for (const [k, l, f] of [['sprint10', '10 m sprint (s)', v => fmt(v, 2) + ' s'], ['bronco', 'Bronco test', fmtDur]]) {
    const pts = Object.entries(db.enroll.tests).filter(([, t]) => t[k]).map(([d, t]) => ({x: d, y: t[k]})).sort((a, b) => a.x < b.x ? -1 : 1);
    if (pts.length) h += `<div class="card"><div class="row"><span class="grow small" style="font-weight:600">${l} · lower is better</span><span class="small num">${f(pts[pts.length - 1].y)}</span></div>${lineChart(pts, 'var(--cardio)', 2)}</div>`;
  }
  // nutrition: last 21 days vs target, alcohol per week
  if (p.nutrition) {
    const days = [];
    for (let i = 20; i >= 0; i--) { const d = addDays(today(), -i); if (d < start) continue; const I = pgIntake(d), Z = pgTarget(d); days.push({label: fmtD(d), y: I ? I.kcal : 0, y2: Z.kcal, p: I ? I.p : 0, pz: Z.p}); }
    if (days.some(x => x.y)) h += `<div class="card"><div class="small" style="font-weight:600">Calories eaten vs target</div>${barChart(days, 'var(--food)', 0, 'var(--faint)')}
      <div class="small" style="font-weight:600;margin-top:8px">Protein (g) vs target</div>${barChart(days.map(x => ({label: x.label, y: x.p, y2: x.pz})), 'var(--lift)', 0, 'var(--faint)')}</div>`;
    if (p.nutrition.alcohol) {
      const al = [];
      for (let w = 0; w <= last; w++) al.push({label: 'W' + (w + 1), y: pgAlcWeek(pgDate(w, 0))});
      if (al.some(x => x.y)) h += `<div class="card"><div class="small" style="font-weight:600">Alcohol per week (${esc(p.nutrition.alcohol.unit)})</div>${barChart(al, 'var(--gold)', 0, null, p.nutrition.alcohol.maxPerWeek)}</div>`;
    }
  }
  return h;
}

/* ---------- actions ---------- */
const PG_ACT = {
  'pg-import': () => { $('#programFile').click(); },
  'pg-info': t => pgPreview(t.dataset.id),
  'pg-week': t => { S.pgWeek = (S.pgWeek || 0) + +t.dataset.d; render(); },
  'pg-day': t => {
    const date = t.dataset.date, day = pgDay(date);
    if (!day || !day.s) return;
    sheet(`${fmtD(date, {weekday: 'long', month: 'short', day: 'numeric'})} · ${day.s.title}`, `<div class="small muted">${esc(day.p.catLabels[day.s.cat])}${day.s.sub ? ' · ' + esc(day.s.sub) : ''}</div>${pgSessionHtml(day, date)}`,
      `<button class="btn primary" id="pgopen">Open in Log</button>`, pnl => { pnl.classList.add('tall'); $('#pgopen', pnl).onclick = () => { closeSheet(); S.tab = 'log'; S.date = date; render(); }; });
  },
  'pg-done': () => { const d = S.date; if (db.enroll.done[d]) delete db.enroll.done[d]; else db.enroll.done[d] = 1; save(); render(); },
  'pg-startsess': () => {
    const day = pgDay(S.date);
    let n = 0;
    for (const b of day.s.blocks) for (const it of b.items) if (it.log) {
      const l = addExercise(it.ex), sg = pgSuggest(it, S.date), dp = pgShownDouble(it, S.date, sg), T = pgTargets(it.rx);
      if (sg && !sg.miss) l.plan = {kg: dp && dp.step ? dp.kg : sg.kgTop, reps: dp && dp.reps || sg.top.reps || 1, main: sg.main, key: sg.key, bw: it.load && it.load.bwPlus != null ? bodyKgOn(S.date) : 0};
      else if (dp && (dp.kg > 0 || dp.reps)) l.plan = {kg: dp.kg, reps: dp.reps || (T ? T.reps[T.reps.length - 1] : 1), main: false, key: itemKey(it), bw: 0, dp: true};
      n++;
    }
    save(); render(); toast(`${n} exercise${n === 1 ? '' : 's'} added with suggested weights`);
  },
  'pg-mob': t => { const d = S.date, i = +t.dataset.i, s = new Set(db.enroll.mob[d] || []); s.has(i) ? s.delete(i) : s.add(i); if (s.size) db.enroll.mob[d] = [...s]; else delete db.enroll.mob[d]; save(); render(); },
  'pg-daytype': t => pgFoodSet(S.date, e => { const k = t.dataset.k; if (k === pgPlannedType(S.date)) delete e.t; else e.t = k; e.m = e.m.filter(s => pgNut().dayTypes[k].meals.includes(s)); }),
  'pg-meal': t => pgFoodSet(S.date, e => { const s = t.dataset.s, i = e.m.indexOf(s); i >= 0 ? e.m.splice(i, 1) : e.m.push(s); }),
  'pg-extra': () => pgFoodSet(S.date, e => { for (const k of ['p', 'c', 'f']) { const v = num($('#pg-x-' + k).value); if (v > 0 && v <= 2000) e.x[k] = v; else delete e.x[k]; } }),
  'pg-alc': t => pgFoodSet(S.date, e => { e.al = Math.min(30, Math.max(0, (e.al || 0) + +t.dataset.d)); }),
  'pg-sup': t => pgFoodSet(S.date, e => { const s = t.dataset.s, i = e.sup.indexOf(s); i >= 0 ? e.sup.splice(i, 1) : e.sup.push(s); }),
  'pg-cheat': () => pgFoodSet(S.date, e => { if (e.ch) delete e.ch; else e.ch = true; }),
  'pg-kadj': t => { const v = +t.dataset.v; db.enroll.kcalAdj = v === 0 ? 0 : Math.max(-600, Math.min(600, (db.enroll.kcalAdj || 0) + v)); save(); render(); toast(`Daily targets ${signed(db.enroll.kcalAdj, 0)} kcal`); },
  'pg-lift': t => { S.pgLift = t.dataset.k; render(); },
  'pg-maxes': () => {
    const p = activeProgram();
    sheet('1RM values', `<div class="small muted" style="margin-bottom:8px">Used for all suggested weights. Empty = estimated from your logged sets.</div>
      <div class="grid2">${(p.maxes || []).map(m => field('pg-m-' + m.key, esc(m.label), db.enroll.maxes[m.key] || '', pgMax(m.key) ? 'est. ' + fmt(pgMax(m.key), 1) : 'kg')).join('')}</div>`,
      `<button class="btn primary" id="pgmok">Save</button>`, pnl => {
      $('#pgmok', pnl).onclick = () => {
        for (const m of p.maxes || []) { const v = num($('#pg-m-' + m.key, pnl).value); if (v > 0 && v <= 600) { db.enroll.maxes[m.key] = r25(v); if (!db.enroll.base[m.key]) db.enroll.base[m.key] = r25(v); } else delete db.enroll.maxes[m.key]; }
        save(); closeSheet(); render(); toast('Saved');
      };
    });
  },
  'pg-shop': () => {
    const p = activeProgram(), N = p.nutrition;
    let w = Math.min(p.weeks - 1, Math.max(0, Math.floor(diffDays(db.enroll.start, today()) / 7)));
    const draw = () => {
      const tot = pgShopping(w), got = new Set(db.enroll.shop[w] || []), groups = {};
      for (const k of Object.keys(tot)) { const g = (hasKey(N.ingredients, k) ? N.ingredients[k] : [k, 'g', 'Other'])[2]; (groups[g] = groups[g] || []).push(k); }
      const order = [...N.groupOrder, ...Object.keys(groups).filter(g => !N.groupOrder.includes(g))];
      const menu = pgMenu(pgDate(w, 0));
      sheet(`Shopping list · week ${w + 1}`, `<div class="chips" style="margin-bottom:8px">${[-1, 0, 1].map(o => w + o >= 0 && w + o < p.weeks ? `<button class="chip ${o === 0 ? 'on' : ''}" data-shw="${w + o}">Week ${w + o + 1}</button>` : '').join('')}</div>
        <div class="small muted" style="margin-bottom:6px">${menu ? 'Menu ' + esc(menu.id) + ' · ' : ''}calculated from this week's training days, without optional extras.</div>
        ${order.filter(g => groups[g]).map(g => `<div class="tiny muted" style="margin-top:10px;font-weight:700;text-transform:uppercase">${esc(g)}</div>` +
          groups[g].map(k => { const I = hasKey(N.ingredients, k) ? N.ingredients[k] : [k, 'g']; return `<button class="list-row" data-buy="${esc(k)}"><span class="check ${got.has(k) ? 'on' : ''}">${got.has(k) ? '✓' : ''}</span><span class="grow small">${esc(I[0])}</span><span class="small num muted">${esc(fmtQty(I[1], tot[k]))}</span></button>`; }).join('')).join('')}
        ${N.swaps.length ? `<details style="margin-top:12px"><summary class="small" style="font-weight:600">Swaps and rules</summary>${N.swaps.map(s => `<div class="small" style="margin-top:6px"><b>${esc(s.h)}:</b> ${s.items.map(esc).join(', ')}</div>`).join('')}
          ${N.rules.map(r => `<div class="tiny muted" style="margin-top:4px">• ${esc(r)}</div>`).join('')}</details>` : ''}`, '', pnl => {
        pnl.classList.add('tall');
        pnl.addEventListener('click', e => {
          const c = e.target.closest('[data-shw]'), b = e.target.closest('[data-buy]');
          if (c) { w = +c.dataset.shw; draw(); }
          if (b) { const s = new Set(db.enroll.shop[w] || []), k = b.dataset.buy; s.has(k) ? s.delete(k) : s.add(k); db.enroll.shop[w] = [...s]; save(); draw(); }
        });
      });
    };
    draw();
  },
  'pg-end': () => { if (!confirm('End this program? Your logged sets and body data stay; the plan progress (done marks, tests, meal checks) is removed.')) return; db.enroll = null; S.pgWeek = null; save(); render(); toast('Program ended'); },
};

/* ---------- templates and questionnaire (Phase 2a) ---------- */
// templates.js is loaded only when needed (same-origin script, allowed by the CSP)
let tplPromise = null;
function loadTemplates() {
  if (window.FT_TPL) return Promise.resolve();
  return tplPromise = tplPromise || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'templates.js'; s.onload = res; s.onerror = () => { tplPromise = null; rej(new Error('offline')); };
    document.head.appendChild(s);
  });
}
const uiLang = () => (db.settings.lang || (navigator.language || 'en')).slice(0, 2) === 'de' ? 'de' : 'en';
const ANS_ENUM = {lang: ['en', 'de'], level: ['beg', 'int', 'adv'], equip: ['gym', 'limited', 'home'], goal: ['gain', 'keep', 'lose'], diet: ['omni', 'flex', 'veg'],
  duration: ['1', '3', '6', 'event'], variant: ['5k', '10k', '']};
// questionnaire answers are health data: kept only in the enrollment (S18), whitelisted fields
function sanitizeAnswers(a) {
  if (!a || typeof a !== 'object') return undefined;
  const o = {};
  for (const [k, vals] of Object.entries(ANS_ENUM)) if (vals.includes(a[k])) o[k] = a[k];
  if (typeof a.tpl === 'string' && /^[a-z-]{2,20}$/.test(a.tpl)) o.tpl = a.tpl;
  if (inRange(a.days, 1, 7)) o.days = a.days;
  if (inRange(a.match, 0, 6)) o.match = a.match;
  const wd = v => Array.isArray(v) ? [...new Set(v.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
  o.team = wd(a.team);
  o.problems = Array.isArray(a.problems) ? a.problems.filter(p => ['shoulder', 'knee', 'back', 'neck'].includes(p)) : [];
  o.excl = Array.isArray(a.excl) ? a.excl.filter(p => ['la', 'gl', 'nu', 'fi', 'eg'].includes(p)) : [];
  o.nutrition = a.nutrition === true;
  return o;
}
function pgQuiz(tplId) {
  const t = FT_TPL.T[tplId], prev = db.enroll && db.enroll.answers && db.enroll.answers.tpl === tplId ? db.enroll.answers : {};
  const s = db.settings, lang = uiLang();
  const q = {lang: prev.lang || lang, level: prev.level || 'int', days: t.days.includes(prev.days) ? prev.days : t.days[Math.min(1, t.days.length - 1)],
    team: prev.team || [], match: prev.match != null ? prev.match : (t.hasMatch ? 5 : null), equip: prev.equip || 'gym', problems: prev.problems || [],
    goal: prev.goal || t.goal, diet: prev.diet || 'omni', excl: prev.excl || [], duration: prev.duration || '3', variant: prev.variant || (t.variants ? t.variants[0][0] : ''),
    nutrition: prev.nutrition !== false};
  const chips = (key, opts, multi) => `<div class="chips" data-qkey="${key}" data-multi="${multi ? 1 : ''}" style="flex-wrap:wrap">${opts.map(([v, l]) => {
    const on = multi ? q[key].includes(v) : q[key] === v;
    return `<button class="chip ${on ? 'on' : ''}" data-v="${esc(JSON.stringify(v))}">${esc(l)}</button>`; }).join('')}</div>`;
  const wdays = FT_TPL.WD[lang].map((l, i) => [i, l]);
  const lbl = (txt) => `<div class="field-label" style="margin-top:12px">${txt}</div>`;
  const est = Object.fromEntries((t.maxes || []).map(k => [k, estimate1rm({SQ: 's-back-squat', BP: 's-barbell-bench-press', DL: 's-deadlift'}[k])]));
  const nextMon = addDays(today(), (8 - parseD(today()).getDay()) % 7);
  const body = `<div class="small muted">${esc(t.desc[lang])}</div>
    ${t.variants ? lbl('Distance') + chips('variant', t.variants.map(([v, l]) => [v, l[lang]])) : ''}
    ${lbl('Experience')}${chips('level', [['beg', 'Beginner'], ['int', 'Intermediate'], ['adv', 'Advanced']])}
    ${lbl('Training sessions per week (besides team training)')}${chips('days', t.days.map(d => [d, String(d)]))}
    ${t.team ? lbl(esc(t.teamLabel ? t.teamLabel[lang] : 'Team training days')) + chips('team', wdays, true) : ''}
    ${t.hasMatch ? lbl('Match day') + chips('match', [...wdays, [null, 'None']]) : ''}
    ${lbl('Equipment')}${chips('equip', [['gym', 'Full gym'], ['limited', 'Dumbbells / machines'], ['home', 'Home (bodyweight)']])}
    ${lbl('Problem areas (exercises are swapped)')}${chips('problems', [['shoulder', 'Shoulder'], ['knee', 'Knee'], ['back', 'Lower back'], ...(t.neck ? [['neck', 'Neck']] : [])], true)}
    ${(t.maxes || []).length ? lbl('Your 1RM (kg) — empty = estimate from your logs') + `<div class="grid2" style="grid-template-columns:1fr 1fr 1fr">${t.maxes.map(k => field('q-max-' + k, {SQ: 'Squat', BP: 'Bench', DL: 'Deadlift'}[k], db.enroll && db.enroll.maxes[k] || est[k] || '', 'kg')).join('')}</div>` : ''}
    ${lbl('About you (for calories)')}<div class="grid2">
      <div><label class="field-label" for="q-sex">Sex</label><select id="q-sex"><option value="m" ${s.sex !== 'f' ? 'selected' : ''}>Male</option><option value="f" ${s.sex === 'f' ? 'selected' : ''}>Female</option></select></div>
      ${field('q-year', 'Birth year', s.birthYear || '', 'e.g. 1998', 'numeric')}${field('q-height', 'Height (cm)', s.heightCm || '', 'e.g. 182', 'numeric')}${field('q-kg', 'Weight (kg)', bodyKgOn(today()), 'kg')}</div>
    ${lbl('Body goal')}${chips('goal', [['gain', 'Gain muscle'], ['keep', 'Keep weight'], ['lose', 'Lose fat']])}
    ${field('q-target', 'Target weight (kg, optional)', db.enroll && db.enroll.targetKg || '', 'kg')}
    ${lbl('Nutrition plan')}${chips('nutrition', [[true, 'Include'], [false, 'No thanks']])}
    ${lbl('Diet style')}${chips('diet', [['omni', 'Everything'], ['flex', 'Meat max. 1× a day'], ['veg', 'Vegetarian']])}
    ${lbl('Leave out (best effort — always check labels)')}${chips('excl', [['la', 'Lactose'], ['gl', 'Gluten'], ['nu', 'Nuts'], ['fi', 'Fish'], ['eg', 'Eggs']], true)}
    ${lbl('Duration')}${chips('duration', [['1', '1 month'], ['3', '3 months'], ['6', '6 months'], ['event', 'Until a date']])}
    <div class="grid2" style="margin-top:8px"><div><label class="field-label" for="q-start">Start (Monday)</label><input id="q-start" type="date" value="${nextMon}"></div>
      <div><label class="field-label" for="q-event">Event / match date</label><input id="q-event" type="date" value=""></div></div>
    ${lbl('Plan language')}${chips('lang', [['en', 'English'], ['de', 'Deutsch']])}
    <div class="err" id="q-err" style="margin-top:10px"></div>`;
  sheet(t.name[lang], body, `<button class="btn primary" id="q-go">Create my program</button>`, pnl => {
    pnl.classList.add('tall');
    pnl.addEventListener('click', e => {
      const c = e.target.closest('[data-v]'), g = c && c.closest('[data-qkey]');
      if (!g) return;
      const key = g.dataset.qkey, v = JSON.parse(c.dataset.v);
      if (g.dataset.multi) { const i = q[key].indexOf(v); i >= 0 ? q[key].splice(i, 1) : q[key].push(v); }
      else q[key] = v;
      $$('[data-v]', g).forEach(b => { const bv = JSON.parse(b.dataset.v); b.classList.toggle('on', g.dataset.multi ? q[key].includes(bv) : q[key] === bv); });
    });
    $('#q-go', pnl).onclick = () => {
      const err = m => { $('#q-err', pnl).textContent = m; };
      const start = $('#q-start', pnl).value, ev = $('#q-event', pnl).value;
      const year = num($('#q-year', pnl).value), height = num($('#q-height', pnl).value), kg = num($('#q-kg', pnl).value), tgt = num($('#q-target', pnl).value);
      if (!isDate(start) || parseD(start).getDay() !== 1) return err('Pick a Monday as the start.');
      if (q.duration === 'event' && (!isDate(ev) || ev <= start)) return err('Enter the event date (after the start).');
      if (!(kg > 30 && kg < 300)) return err('Enter your weight in kg.');
      if (q.nutrition && !(year > 1920 && year < new Date().getFullYear() - 10 && height >= 120 && height <= 230)) return err('Birth year and height are needed for the nutrition plan.');
      if (q.team.includes(q.match)) q.team = q.team.filter(d => d !== q.match);
      const maxes = {};
      for (const k of t.maxes || []) { const v = num($('#q-max-' + k, pnl).value); if (v > 0 && v <= 600) maxes[k] = r25(v); }
      const ans = {...q, tpl: tplId, start, eventDate: ev, kg, sex: $('#q-sex', pnl).value, age: parseD(start).getFullYear() - year, height, targetKg: tgt > 30 ? tgt : undefined};
      let res;
      try { res = FT_TPL.generate(tplId, ans); } catch (e) { return err(e.message); }
      const v = sanitizeProgram(res.program);                                  // S14: same checks as an imported file
      if (v.errors) return err('This combination does not pass the safety checks: ' + v.errors[0]);
      if (db.enroll && !confirm('Replace your current program? Its progress on this phone is ended.')) return;
      // profile used for calories
      Object.assign(db.settings, {sex: ans.sex, ...(year > 1920 ? {birthYear: year} : {}), ...(height >= 120 ? {heightCm: height} : {})});
      if (!valOf('kg', today())) { db.days[today()] = db.days[today()] || {}; db.days[today()].kg = Math.round(kg * 10) / 10; }
      db.programs = db.programs.filter(p => !(p.id.startsWith('gen-' + tplId + '-') && !(db.enroll && db.enroll.pid === p.id)));
      db.programs.push(v.program);
      db.enroll = {pid: v.program.id, start, maxes, base: {...maxes}, adj: {}, kcalAdj: 0, done: {}, mob: {}, tests: {}, food: {}, shop: {},
        targetKg: ans.targetKg, answers: sanitizeAnswers(ans)};
      save(); closeSheet(); S.tab = 'log'; S.date = today() < start ? start : today(); S.pgWeek = null; render();
      toast(res.warnings.length ? res.warnings[0] : 'Your program is ready', !!res.warnings.length);
    };
  });
}
PG_ACT['pg-quiz'] = t => loadTemplates().then(() => pgQuiz(t.dataset.id), () => toast('Could not load the templates — check your connection'));

// test inputs on the Today card (change event)
function pgTestChange(inp) {
  const day = pgDay(S.date), [bi, ii] = inp.dataset.pgtest.split(':').map(Number), it = day.s.blocks[bi].items[ii], T = it.test, date = S.date;
  const raw = inp.value.trim();
  let v = T.m === 'bronco' || T.m === 'time' ? parseTime(raw) : num(raw);
  const key = pgTestKey(T), t = db.enroll.tests[date] || {};
  if (!raw) { delete t[key]; if (T.m === 'bw' && db.days[date]) delete db.days[date].kg; }
  else if (T.m === 'bw') { if (!(v > 20 && v < 400)) return toast('Enter a weight in kg'); db.days[date] = db.days[date] || {}; db.days[date].kg = Math.round(v * 10) / 10; }
  else if (T.m === 'sprint10') { if (!(v > 0.5 && v < 10)) return toast('Enter seconds, e.g. 1.85'); t[key] = Math.round(v * 100) / 100; }
  else if (T.m === 'bronco') { if (!(v > 120 && v < 1200)) return toast('Enter the time as m:ss, e.g. 5:20'); t[key] = v; }
  else if (T.m === 'time') { if (!(v >= 30 && v <= 36000)) return toast('Enter the time as m:ss or h:mm:ss'); t[key] = v; }
  else { if (!(v > 0 && v < 600)) return toast('Enter kg'); t[key] = v; const old = pgMax(T.max); db.enroll.maxes[T.max] = r25(v * (T.reps === 3 ? 1.1 : 1)); if (!db.enroll.base[T.max]) db.enroll.base[T.max] = db.enroll.maxes[T.max];
    toast(`${T.max} 1RM ${old ? fmt(old, 1) + ' → ' : ''}${fmt(db.enroll.maxes[T.max], 1)} kg`); }
  if (Object.keys(t).length) db.enroll.tests[date] = t; else delete db.enroll.tests[date];
  save(); render();
}
