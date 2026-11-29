# FitTrack — Security review

## Design review: Programs feature (2026-11-29)
Function and interface ids refer to [design/programs.md](design/programs.md).

| ID | Risk | Affects | Severity | Proposed mitigation | Decision |
|---|---|---|---|---|---|
| S1 | A program file or team program carries markup or script (e.g. an HTML plan, or JSON with `<img onerror>` in a name) and runs code inside the app, where it could read all health data | F5, I4, I7 | High — full data exposure from one shared file | Import JSON only (never HTML); strict schema with allow-listed fields, id patterns, length and size limits (e.g. 500 KB); every text rendered through the existing escaping; no `eval`; existing CSP stays (scripts only from the app, connections only to Supabase) | Accepted – implement |
| S2 | An imported, shared or template-generated program gives harmful advice: extreme calorie deficit, too-fast weight change, unsafe load jumps, no deloads | F3, F4, F5 | High — physical harm to a teammate | Hard limits enforced by the validator for every source (kcal never below estimated resting metabolism, weight change ≤ 1 % body weight per week, weekly load progression capped, deload at least every 4–7 weeks, max sessions per day); problem-area answers swap or remove exercises; short "check with your coach" note on the preview. (Health screening dropped by user decision 2026-11-29: users are active players.) | Accepted – implement |
| S3–S6 | AI service risks (API key exposure, cost abuse, health data to a third party, prompt injection) | — | — | Not applicable: AI generation dropped on 2026-11-29 (no F9, I8, I9) | Not applicable |
| S7 | Sharing a personal program leaks personal values (target weight, maxes, answers) to the team | F8, I7 | Medium — privacy | Share strips personal fields (template only); preview of exactly what is shared; author can delete; team-scoped access like rankings | Deferred (no team sharing in Phase 2, user decision 2026-11-29) |
| S8 | A teammate publishes a misleading or dangerous team program | F8, F5 | Medium — others may follow it | Same validator and safety limits as S2; shows author nickname and "community program" label; team owner can remove it | Deferred (no team sharing in Phase 2) |
| S9 | Programs, enrollments and answers lost or readable on a shared phone | F6 | Low — local only | Include in backups and in the app-lock encryption; delete answers with the enrollment | Accepted – implement |

Not security but worth noting: built-in programs must be our own content (no copying commercial programs), and the
converted prop plan needs the teammate's consent before it is shared as a template.

## Design review: Programs Phase 2 (2026-11-29)
Ids refer to [design/programs-phase2.md](design/programs-phase2.md).

| ID | Risk | Affects | Severity | Proposed mitigation | Decision |
|---|---|---|---|---|---|
| S14 | A template or a generator bug produces an unsafe program (too much volume, load jumps, no deloads) | F3, F7 | High — physical harm | Every generated program passes the same validator and S2 limits as an imported file; automated check of every template × duration × days-per-week combination before publishing | Implemented |
| S15 | Unsafe nutrition from scaling or goals (too large deficit/surplus) | F3, F4 | Medium — health | Target never below resting metabolism, deficit ≤ 25 % of daily need, surplus ≤ 500 kcal, scale factor 0.7–1.6 | Implemented |
| S16 | The food-exclusion filter misses an allergen (e.g. an ingredient not tagged) | F3, F4 | Medium — allergic reaction | Tag every template ingredient with allergen groups; drop whole meals that contain an excluded group; visible "best effort, check labels" note; no claim of being allergy-safe | Implemented |
| S17 | A translation string or template text ends up in the page as markup | F11, F1 | Low — our own static text | Translations are plain text; dynamic values still escaped; template text goes through the validator and escaping like imported programs | Implemented |
| S18 | Questionnaire answers (body data, problem areas, food exclusions) are health data | F6 | Low — stays on the phone | Stored only in the local store, so included in backups and app-lock encryption; deleted with the program | Implemented |

## Code review: Programs Phase 1 (2026-11-29)
| ID | Risk | Location | Severity | Proposed fix | Decision |
|---|---|---|---|---|---|
| S1 | Approved mitigation | programs.js `sanitizeProgram`, `sanitizeItem`, `sanitizeNutrition`; app.js `normalizePrograms`, `#programFile` handler | — | JSON only, allow-listed fields, length/size limits (500 KB), all program text escaped, no eval; CSP unchanged. Tested: HTML file and markup in ids rejected, markup in titles shown as text | Implemented |
| S2 | Approved mitigation | programs.js `sanitizeItem` (≤ 110 % 1RM, factor ≤ 1.5), deload gap check, `weightGoal` ≤ 1 kg/week, `pgWeightAdvice` (≤ 1 % body weight/week), `pgTarget` (kcal ≥ resting metabolism), `pgAfterSet` (≤ +5 % per entry), `kcalAdj` ± 600 | — | Tested with a crafted file: all three limits reported | Implemented |
| S9 | Approved mitigation | Programs and enrollment live in the main store (`db.programs`, `db.enroll`) | — | Included in backups and app-lock encryption automatically; backup round trip tested | Implemented |
| S10 | Exercise max labels from a program file were inserted into the start and 1RM forms without escaping | programs.js `pgSetup`, `pg-maxes` (`field()` labels) | High — a crafted program file could inject markup (gap in S1) | Escape the labels | Implemented (fix verified) |
| S11 | Program keys such as `constructor` or `toString` resolved to built-in JavaScript properties, letting a crafted file pass validation and crash the app | programs.js key and lookup checks | Medium — denial of service of the app on import | Reject keys that exist on `Object.prototype`; use own-property checks (`hasKey`) for every lookup | Implemented (fix verified) |
| S12 | Rounding of a max increase could exceed the +5 % cap (125 → 132.5 kg) | programs.js `pgAfterSet` | Low — larger jump than the safety limit | Round increases down to 2.5 kg | Implemented (fix verified) |
| S13 | The teammate's personal plan contains his personal targets; the repository is public | delivery | Medium — privacy | Personal and template files are kept **outside** the repository (`program-files/`) and are not published; template only after his consent | Implemented |

## Code review: Programs Phase 2a (2026-11-29)
| ID | Risk | Location | Severity | Proposed fix | Decision |
|---|---|---|---|---|---|
| S14 | Approved mitigation | templates.js `generate` → programs.js `sanitizeProgram`; `layout` (≤ 7 hard weeks in a row); day before a match never legs or tests | — | Automated check: 4,725 combinations (8 templates × 7 durations × days × 3 levels × 3 equipment × 3 team-day patterns, mixed problems/diets/exclusions): 0 validator failures, 0 errors, 0 day-before-match violations | Implemented |
| S15 | Approved mitigation | templates.js `buildNutrition` | — | Target ≥ resting metabolism and ≥ 75 % of daily need; surplus +400; portion factor 0.7–1.6 with a warning outside | Implemented |
| S16 | Approved mitigation | templates.js `ING` allergen tags, meal filter | — | Whole meals with an excluded group are dropped; "best effort, check labels" in the questionnaire and in the plan rules; tested (vegetarian + gluten-free plan contains no gluten or meat ingredient) | Implemented |
| S17 | Approved mitigation | programs.js `pgQuiz`, views | — | Template and questionnaire text rendered through `esc`; chip values are JSON in escaped attributes, parsed only from our own DOM | Implemented |
| S18 | Approved mitigation | programs.js `sanitizeAnswers`, `db.enroll.answers` | — | Whitelisted answers stored only in the enrollment (backups + app lock); removed with the program | Implemented |
| S19 | templates.js is loaded on demand | programs.js `loadTemplates` | Low | Same-origin script (CSP `script-src 'self'`), cached offline by the service worker; no change to the CSP needed | Implemented |

## Design review: Progression add-on 2c (2026-11-29)
Ids refer to [design/programs-phase2.md](design/programs-phase2.md) § 10.

| ID | Risk | Affects | Severity | Proposed mitigation | Decision |
|---|---|---|---|---|---|
| S20 | Automatic weight steps add load too fast (light dumbbells +2.5 kg = +25 %, steps every session, steps in deload weeks) | F2 suggestions | Medium — injury risk | One step per exercise per 4 days; step ≤ 10 % of the weight; none in deload, test or taper weeks; main lifts ≤ 5 % above the 1RM-based weight; 1RM rules (S2, S12) unchanged | Accepted – implement |
| S21 | Wrong pace targets from a bad entry (GPS error, treadmill typo, wrong unit) push a runner far too fast | F2 suggestions | Low–medium — overreaching | Plausibility ranges for times and paces; targets at most 3 % faster per new source; easy pace never faster than 5 km pace × 1.15; "by feel" kept | Accepted – implement |
| S22 | New data stored for progression | F6 | — | None: everything is derived from existing logs and test values, so backups and app lock are unchanged | Not applicable |

## Code review: Progression add-on 2c (2026-11-29)
| ID | Risk | Location | Severity | Proposed fix | Decision |
|---|---|---|---|---|---|
| S20 | Approved mitigation | programs.js `pgDouble`, `pgShownDouble`, `pg-startsess` | — | Tested: +2.5 kg after full sets, same weight after a missed set, 4-day gap, no steps in deload weeks or after a scheme change, 1RM limit for main lifts, 12 kg dumbbell +1 kg (10 % cap), 6 kg dumbbell +1 rep, bodyweight +1 rep then "harder variant" | Implemented |
| S21 | Approved mitigation | programs.js `pgPaceRef`, `pgPaceText`, `pgRunKind` | — | Tested: 5 km and 10 km tests, second test and faster run each capped at 3 %, implausible test and pace ignored, runs older than 60 days ignored, non-running items (bike, rower, sprints, court) get no pace | Implemented |
| S23 | A progression-only plan (exercise without a 1RM link) could feed the 1RM/adjustment logic after a set | programs.js `pgAfterSet`, app.js `normalize` | Low — wrong adjustment | Such plans carry `dp: true`; `pgAfterSet` ignores them; `normalize` keeps only `dp === true` | Implemented (tested) |
| — | All new text (reasons, paces, sources) | programs.js `pgItemHtml`, `pgSessionHtml` | — | Rendered through `esc`; values are numbers and dates only | Checked |

Regression: 450 generated programs (8 templates × 1/3/6 months × 2–5 days × 3 levels × 2 equipment levels) pass the
validator and render every session with the new suggestions; no console errors.

## Accepted risks
| ID | Reason accepted | Accepted by user on |
|---|---|---|
