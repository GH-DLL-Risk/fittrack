# FitTrack Programs — Design (training and nutrition plans)

Status: **Approved by user on 2026-11-29** (Phase 1 scope). **Phase 1 as built** on 2026-11-29; Phase 2 not started.

**As built (Phase 1) — differences from the plan above:**
- F2/F4/F5 live in one module, `programs.js` (loaded before `app.js`), instead of a `programs/` folder.
- Programs and the enrollment are stored in the main store (`db.programs`, `db.enroll`) instead of IndexedDB, so they
  are automatically in backups and the app-lock encryption (S9). Size: ~75 KB for the 21-week prop plan.
- Sessions are stored once and referenced from the weekly schedule (the prop plan has 68 distinct sessions).
- Programs can mark a lift as `main` (its max is adjusted by logged sets, as in the prop plan) even when loaded at a
  fraction of the max (e.g. FS* = 0.85 × front squat).
- The converted prop plan is delivered as two files outside the repository (`program-files/`).
Security review: see [../SECURITY.md](../SECURITY.md)

## 1. Summary

FitTrack today records what people did; it doesn't say what to do next. This feature adds **programs**: multi-week
training plans (sessions, sets × reps, loads, deloads, test days) with an optional **nutrition plan** (daily targets by
day type, meal rules, menus). A program can come from three places: a **built-in library** of recommended programs, an
**imported personal program** (e.g. a teammate's 21-week rugby prop plan, converted to FitTrack's program format), or
a **pre-defined template configured by a short questionnaire** and a chosen **duration (1, 3 or 6 months, or up to an
event date)**. There is no AI and no paid service: templates and rules ship with the app. Once a program is active, the Log tab shows **today's
session** with suggested weights computed from the user's own maxes, logging "actual" uses the existing set logging,
and Progress compares **plan vs. actual**. Everything keeps working offline and stays on the phone unless the user
chooses to share a program with the team.

### Reference: the teammate's "Prop-Plan Rückrunde"
A single HTML page (German) with: 21 weeks in 4 blocks (hypertrophy → strength/power → max → test/peak), start
2026-11-19, first match 2027-04-10; weekly schedule of session types (upper/legs/strength/conditioning/team/recovery/test);
rep schemes that change per week (e.g. `12-10-10-8` → `5-3-3-2`); block-2 loads as % of 1RM (92.5–105 %); 1RM
estimated with Epley (same formula FitTrack uses); deload weeks; test days (1RM, 10 m sprint, Bronco test); daily
mobility routine; safety rules (neck, scrum); nutrition: 107 → 115 kg at ~0.4 kg/week, daily targets by training
type, four rotating weekly menus (A–D), food swap groups, supplements, water, alcohol and shopping list; a logbook and
a plan-vs-actual dashboard. Its data lives in JavaScript functions, so it can't be imported automatically — it must be
**converted once** into the program format below (exercise names mapped to FitTrack's library).

## 2. Assumptions & decisions (proposed — please confirm or overrule)

| # | Assumption / decision | Why | Confirmed |
|---|---|---|---|
| A1 | Programs are **data, not code**: a JSON "program definition" validated against a strict schema. No HTML or scripts are ever imported. | Safety (no script injection), portability, one engine renders every program | no |
| A2 | The teammate's plan is **converted once by us** into the format (with his consent) instead of building an HTML importer | His file is generated code; parsing arbitrary HTML is brittle and unsafe | no |
| A3 | Plan items reference **library exercise ids** where possible (Bankdrücken → Barbell Bench Press); anything else becomes a free-text item or a custom exercise | So program sets feed the existing stats, PRs and team rankings | no |
| A4 | Loads are prescribed as **% of 1RM, RIR/RPE, fixed kg, time or distance**; suggested kg = % × the user's 1RM, which is taken from a test day or **estimated from their logs** (Epley, already in the app), rounded to 2.5 kg | Matches the prop plan and works for anyone | no |
| A5 | **One active program per person** at a time (training + nutrition together, nutrition optional) | Simple daily view; matches how plans are used | no |
| A6 | Programs are configured from **pre-defined templates + questionnaire rules only**. **No AI generation**, no paid service (dropped: F9, I8, I9) | Teammates shouldn't pay; free, offline, predictable | **yes** (2026-11-29) |
| A6b | Each template comes in **durations of 1, 3 and 6 months** (4, 13, 26 weeks) or "until event date"; the length changes the number and kind of phases, not just repeats weeks (see § 4b) | Different durations need different periodisation | **yes** (durations), scaling rules proposed |
| A6c | **No health screening step**; consent is given by installing the app; users are active players | User decision | **yes** (2026-11-29) |
| A7 | Missed sessions: the calendar **does not shift**; a missed session can be done later in the same week or skipped. Event-anchored programs (match day) never move | Keeps the peak on the event date | no |
| A8 | Programs and enrollments are stored on the phone (IndexedDB) and included in backups and the app lock encryption | Keeps the current privacy model | no |
| A9 | Sharing a program with the team shares the **template only** (sessions, schemes, %), never personal values (weight targets, maxes, answers) | Health data stays private | no |
| A10 | UI stays English; program **content keeps its own language** (the prop plan stays German) | Team is multilingual; see open question Q2 | no |
| A11 | Built-in programs are written by us from general training principles; no copying of commercial programs | Licensing | no |

## 3. Workflow

How a user gets from "no plan" to daily guidance, and how the plan adapts.

```mermaid
flowchart TD
    start([User opens Programs]) --> src{Where does the program come from?}
    src -- "Recommended" --> lib[Browse built-in library and filter by goal, sport, days per week]
    src -- "Questionnaire" --> quiz[Goal, position or sport, experience, days, equipment, maxes, team schedule, diet]
    quiz --> dur{"Duration: 1, 3, 6 months or event date"}
    dur --> gen[Generator picks template, scales phases, applies answers]
    src -- "Import file or team program" --> imp[Pick file or team program]
    imp --> valid{Passes schema and safety limits?}
    valid -- no --> rej[Show what is wrong, nothing imported]
    valid -- yes --> prev
    lib --> prev["Preview: calendar, sessions, targets, safety notes"]
    gen --> prev
    prev --> conf{Start program?}
    conf -- no --> start
    conf -- yes --> setup[Set start date or event date and confirm 1RM values]
    setup --> active[(Active enrollment)]
    active --> today["Log tab: today's session with suggested kg"]
    today --> logset[Log actual sets with existing set logging]
    logset --> adapt{Clearly easier or harder than planned?}
    adapt -- yes --> adj[Update estimated 1RM, re-compute next suggestions]
    adapt -- no --> today
    adj --> today
    active --> test["Test day: enter 1RM, sprint, Bronco"]
    test --> adj
    active --> finish{Last week done?}
    finish -- yes --> review[Summary: plan vs actual, suggest next program]
```

### Key interaction: today's session → logged sets

```mermaid
sequenceDiagram
    actor U as User
    participant F1 as F1 App UI
    participant F2 as F2 Program engine
    participant F6 as F6 Local store
    U->>F1: Open Log tab (I1)
    F1->>F2: Planned session for today? (I2)
    F2->>F6: Read enrollment, program, logs (I5)
    F6-->>F2: Program week 9, day Mon, 1RM estimates
    F2-->>F1: "Beine 3": Kniebeuge 5-3-3-2 at 90 % = 145 kg ...
    U->>F1: Tap "Start session"
    F1->>F6: Add exercises to today, prefilled with target kg and reps (I5)
    U->>F1: Log actual set 147.5 kg x 3
    F1->>F2: Actual vs target (I2)
    F2->>F6: Update estimated 1RM, mark item done (I5)
    F2-->>F1: Next set suggestion
```

## 4. Functional model

The program engine (F2) is the core: it expands a program definition into a calendar, turns prescriptions into
suggested loads from the user's maxes, and compares plan with logs. Everything that enters from outside (files, team)
passes through the validator (F5) before it is stored.

```mermaid
flowchart LR
    user(("User"))
    author(("Program author / teammate"))
    supa["External: Supabase team backend"]

    subgraph SYS["System boundary: FitTrack app on the phone"]
        direction LR
        F1["F1 App UI: Programs, Today card, Questionnaire, Plan vs actual"]
        F2["F2 Program engine: calendar, loads, progression"]
        F3["F3 Questionnaire generator rules"]
        F4["F4 Nutrition planner"]
        F5["F5 Program validator and importer"]
        F6[("F6 Local store: logs, programs, enrollments")]
        F7[("F7 Built-in program library")]
        F8["F8 Team program sharing client"]
    end

    user -- "I1: touch, answers, logged sets" --> F1
    F1 -- "I2: in-app calls" --> F2
    F1 -- "I3: answers" --> F3
    F3 -- "I3: program JSON" --> F2
    author -- "I4: program JSON file" --> F5
    F5 -- "I5: validated program" --> F6
    F2 -- "I5: read and write" --> F6
    F4 -- "I5: targets, read intake" --> F6
    F7 -- "I6: static JSON, same origin" --> F2
    F8 -- "I7: HTTPS RPC, template JSON" --> supa
    F8 -- "I4: received template" --> F5

    classDef external fill:#eee,stroke:#999,stroke-dasharray: 4 3
    class supa,user,author external
```

### Functions
| ID | Function | Responsibility | Technology |
|---|---|---|---|
| F1 | App UI | "Programs" segment in the Exercises tab (library, questionnaire, import, active program); "Today" card on Log; "Program" section in Progress | Existing app.js views, same look |
| F2 | Program engine | Expands phases/weeks/sessions into dated sessions; resolves load rules (% 1RM, RIR, kg, time, distance) into suggested kg; deloads; marks done/missed; plan-vs-actual series | Plain JS module |
| F3 | Questionnaire generator | Maps answers to a template and parameters (days/week, volume, exercise swaps for equipment and injuries); scales the template to 1, 3 or 6 months or to the event date (§ 4b); applies safety caps | Plain JS rules + templates |
| F4 | Nutrition planner | Daily kcal/protein/carb targets by day type (training, match, rest) from the existing BMR formula and goal rate; menus and rules from the program; compares with logged intake | Plain JS |
| F5 | Validator / importer | Strict schema check, size and range limits, safety limits (e.g. kcal floor, max weekly weight change), id mapping; rejects anything else | Plain JS, no eval, no HTML |
| F6 | Local store | Existing logs + new programs, enrollments, questionnaire answers | IndexedDB (programs) + existing storage; in backups and app lock |
| F7 | Built-in library | 6–8 recommended programs shipped with the app | Static JSON files in the repo |
| F8 | Team sharing | Publish a template to the team, list and import team programs | Supabase functions, same pattern as rankings |

(F9, the AI program service, was dropped on 2026-11-29: no AI, no paid service.)

### Interfaces
| ID | From → To | Data exchanged | Protocol / format | Crosses trust boundary |
|---|---|---|---|---|
| I1 | User → F1 | Answers, start date, maxes, logged sets | Touch UI | yes (user input) |
| I2 | F1 ↔ F2 | Planned session, suggestions, actual-vs-target | In-app function calls | no |
| I3 | F1 → F3 → F2 | Answers → program JSON | In-app | no |
| I4 | Author / F8 → F5 | Program definition JSON | File picker, share sheet, RPC | **yes** |
| I5 | F2/F4/F5 ↔ F6 | Programs, enrollments, logs | IndexedDB / storage API | no |
| I6 | F7 → F2 | Built-in program JSON | Same-origin HTTPS, cached offline | no (our own files) |
| I7 | F8 ↔ Supabase | Program templates (no personal values), author nickname | HTTPS RPC with user JWT, team-scoped | **yes** |

## 4b. Templates and durations

A template is not one fixed plan: it is a set of **phase types** (e.g. base/hypertrophy, strength, power, peak, test)
with per-week progressions, and a **duration table** that says which phases to use for each length. The generator
picks the row for the chosen duration and fills it with the template's sessions.

| Duration | Weeks | Phase layout (example: strength/power template) | Deloads | Tests |
|---|---|---|---|---|
| 1 month | 4 | 3 weeks build (one quality, e.g. strength) + 1 week lighter/test | week 4 | end |
| 3 months | 13 | 4 hypertrophy · 1 deload · 4 strength · 1 deload · 2 power · 1 test | weeks 5, 10 | start + end |
| 6 months | 26 | 6 hypertrophy · 1 · 6 strength · 1 · 5 max/power · 1 · 4 peak · 2 test | every 5–7 weeks | start, middle, end |
| Until event date | N | 6-month layout compressed or stretched; the peak always ends the week before the event, and if N < 4 weeks only a maintenance block is offered | as above | before event |

Questionnaire answers then adjust the selected plan:

| Answer | Effect |
|---|---|
| Goal / sport / position (e.g. rugby prop or back, padel, HYROX, general fitness, fat loss, muscle gain) | Picks the template |
| Duration (1, 3, 6 months, event date) | Picks the phase layout above |
| Gym days per week (2–5) and session length | Picks the weekly split (full body, upper/lower, …) and trims accessory work |
| Team training and match days | Puts heavy leg days away from them; match day = rest or activation |
| Experience (beginner, intermediate, advanced) | Volume, intensity range and how fast loads progress |
| Equipment (full gym, limited, home) | Swaps exercises (e.g. back squat → goblet squat) |
| Current maxes or recent logs | Starting loads (from logs if available) |
| Body goal (gain, keep, lose) and target weight | Nutrition targets and weekly weight change (capped) |
| Diet style and food exclusions | Which menu set and swap groups are shown (if nutrition is in scope) |
| Problem areas (e.g. shoulder, knee, back) | Swaps or drops specific exercises |

## 5. Data model

```mermaid
erDiagram
    PROGRAM ||--|{ PHASE : has
    PROGRAM ||--|{ SESSION_TEMPLATE : defines
    PROGRAM ||--|{ WEEK_SCHEDULE : schedules
    PROGRAM ||--o| NUTRITION_PLAN : includes
    SESSION_TEMPLATE ||--|{ BLOCK : contains
    BLOCK ||--|{ ITEM : lists
    PROGRAM ||--o{ ENROLLMENT : "is followed in"
    ENROLLMENT ||--o{ SESSION_RESULT : records
    ENROLLMENT ||--o| QUESTIONNAIRE : "configured by"
    PROGRAM {
        string id PK
        int version
        string name
        string lang
        string source "builtin, import, generated, team"
        string goal
        int weeks
        string author
    }
    PHASE {
        string name
        int fromWeek
        int toWeek
        string guidance
    }
    WEEK_SCHEDULE {
        int week
        string weekday
        string sessionCode
        bool deload
    }
    SESSION_TEMPLATE {
        string code PK
        string title
        string category
    }
    ITEM {
        string exerciseId "library id or null"
        string label
        string scheme "per-week list e.g. 12-10-10-8 ... 5-3-3-2"
        string load "pct1rm, rir, kg, time, distance"
        string notes
    }
    NUTRITION_PLAN {
        json dayTypeTargets
        json rules
        json menus
    }
    ENROLLMENT {
        string id PK
        string programId FK
        int programVersion
        date startDate
        date eventDate
        json maxes
        string status
    }
    SESSION_RESULT {
        string enrollmentId FK
        int week
        string sessionCode
        string liftEntryIds
        string status "done, partial, skipped"
    }
    QUESTIONNAIRE {
        json answers
        int durationWeeks
        date createdAt
    }
```

Storage: programs and enrollments in IndexedDB on the phone (a 21-week program is roughly 30–80 KB), included in
backups and encrypted by the app lock. Questionnaire answers and maxes are **health data** and never leave the phone.
Team-shared programs on Supabase hold templates only, readable by the same team (same access rules as rankings).

### Program definition (sketch, prop plan excerpt)
```json
{
  "id": "prop-rueckrunde", "version": 1, "lang": "de", "name": "Prop-Plan Rückrunde",
  "goal": "strength-power", "sport": "rugby-prop", "weeks": 21, "anchor": {"type": "event", "label": "1. Spiel"},
  "phases": [{"name": "Hypertrophie", "from": 1, "to": 6}, {"name": "Kraft → Power", "from": 7, "to": 13}],
  "schemes": {"MAIN": ["12-10-10-8", "10-8-8-6", "6-6-5-5", "5×5", "5-5-4-4-3", "5-3-3-2"]},
  "sessions": {
    "OK1": {"title": "Oberkörper 1", "category": "ub", "blocks": [
      {"h": "Kraft", "items": [
        {"ex": "s-barbell-bench-press", "label": "Bankdrücken", "scheme": "@MAIN", "load": {"type": "rir", "value": "1-2"}},
        {"ex": null, "label": "Nackengeschirr, 4 Richtungen", "scheme": "3×12"}]}]}
  },
  "schedule": [{"week": 1, "days": {"Mo": "OK1", "Di": "BE1", "Do": "team", "Sa": "match"}}],
  "tests": [{"week": 17, "items": ["1rm:s-back-squat", "sprint-10m", "bronco"]}],
  "nutrition": {"rateKgPerWeek": 0.4, "dayTypes": {"training": {"kcalDelta": 400, "proteinG": 230}}}
}
```

## 6. Structure & implementation steps

```
fittrack/
├── app.js                 (UI hooks: Programs segment, Today card, Progress section)
├── programs/
│   ├── engine.js          F2 calendar, loads, progression
│   ├── schema.js          F5 validator + safety limits
│   ├── generator.js       F3 questionnaire rules
│   ├── nutrition.js       F4
│   └── library/*.json     F7 built-in programs (+ converted prop plan if shared)
└── supabase/schema.sql    F8 team_programs table + functions
```

**Phase 1 – Follow a program** (core value, unblocks the teammate), scope agreed 2026-11-29:
- program format + validator (S1, S2), engine, Today card, logging integration, plan-vs-actual, import from file;
- test days incl. **10 m sprint and Bronco test** times (lower is better), charted in Progress;
- **daily mobility routine** checklist on the Today card;
- **full nutrition like the prop plan**: daily kcal/protein/carb targets by day type, new **protein** field, rotating
  weekly menus (A–D) with **meal checklist**, food swap groups, **shopping list**, **supplements + water** checklist,
  **alcohol** tracking;
- convert the prop plan twice: his **personal** plan (with his targets) and a generic **"Rugby prop" team template**
  without his weight, maxes or diet targets (only after he agrees);
- programs and answers in backups and app lock (S9).
**Phase 2 – Recommend and configure**: questionnaire + template generator with 1/3/6-month and event-date layouts
(§ 4b), 6–8 built-in templates (proposed: beginner full-body, hypertrophy upper/lower, strength, fat loss + strength,
HYROX, 5 km/10 km running, padel/squash conditioning add-on, rugby forwards and backs derived from the prop plan),
nutrition planner, team sharing of templates.
(The former Phase 3, AI tailoring, was dropped on 2026-11-29.)

## 7. Open questions

Decided 2026-11-29: no AI / no paid service (old Q4); no health screening, consent given by installing the app (old
Q10 partly); templates with 1, 3, 6 months and event date.

Decided 2026-11-29 (Phase 1): prop plan → his personal plan + generic team template; full nutrition in Phase 1;
extras: sprint/Bronco tests, mobility, alcohol, supplements + water; security mitigations S1, S2, S7+S8, S9 to implement.

Still open before Phase 1: the teammate's agreement to share the derived template (his personal plan doesn't need
it); confirmation of A7 (missed sessions don't shift the calendar) — assumed yes unless overruled.
Needed **before Phase 2**: template list and priorities, UI language, who may share team programs, coach role.
