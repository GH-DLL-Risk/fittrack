# FitTrack — Security review

## Design review: Programs feature (2026-11-29)
Function and interface ids refer to [design/programs.md](design/programs.md).

| ID | Risk | Affects | Severity | Proposed mitigation | Decision |
|---|---|---|---|---|---|
| S1 | A program file or team program carries markup or script (e.g. an HTML plan, or JSON with `<img onerror>` in a name) and runs code inside the app, where it could read all health data | F5, I4, I7 | High — full data exposure from one shared file | Import JSON only (never HTML); strict schema with allow-listed fields, id patterns, length and size limits (e.g. 500 KB); every text rendered through the existing escaping; no `eval`; existing CSP stays (scripts only from the app, connections only to Supabase) | Accepted – implement |
| S2 | An imported, shared or template-generated program gives harmful advice: extreme calorie deficit, too-fast weight change, unsafe load jumps, no deloads | F3, F4, F5 | High — physical harm to a teammate | Hard limits enforced by the validator for every source (kcal never below estimated resting metabolism, weight change ≤ 1 % body weight per week, weekly load progression capped, deload at least every 4–7 weeks, max sessions per day); problem-area answers swap or remove exercises; short "check with your coach" note on the preview. (Health screening dropped by user decision 2026-11-29: users are active players.) | Accepted – implement |
| S3–S6 | AI service risks (API key exposure, cost abuse, health data to a third party, prompt injection) | — | — | Not applicable: AI generation dropped on 2026-11-29 (no F9, I8, I9) | Not applicable |
| S7 | Sharing a personal program leaks personal values (target weight, maxes, answers) to the team | F8, I7 | Medium — privacy | Share strips personal fields (template only); preview of exactly what is shared; author can delete; team-scoped access like rankings | Accepted – implement (Phase 2) |
| S8 | A teammate publishes a misleading or dangerous team program | F8, F5 | Medium — others may follow it | Same validator and safety limits as S2; shows author nickname and "community program" label; team owner can remove it | Accepted – implement (Phase 2) |
| S9 | Programs, enrollments and answers lost or readable on a shared phone | F6 | Low — local only | Include in backups and in the app-lock encryption; delete answers with the enrollment | Accepted – implement |

Not security but worth noting: built-in programs must be our own content (no copying commercial programs), and the
converted prop plan needs the teammate's consent before it is shared as a template.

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

## Accepted risks
| ID | Reason accepted | Accepted by user on |
|---|---|---|
