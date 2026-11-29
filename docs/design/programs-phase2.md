# FitTrack Programs — Phase 2 design (templates, questionnaire, German interface)

Status: **Approved by user on 2026-11-29** (B5–B9 accepted with the design; mitigations S14–S18 accepted). **2a as built** on 2026-11-29; 2b (German interface) not started.

**As built (2a) — differences:** templates and the generator are one script, `templates.js`, loaded on demand (a JSON fetch would need the CSP's `connect-src` widened); meal macros are computed from per-ingredient values so scaled portions, descriptions and the shopping list stay consistent; the day before a match gets the lightest session and never tests; the questionnaire UI is English until 2b, generated plans are already en/de.
Builds on: [programs.md](programs.md) (Phase 1, as built) · Security: [../SECURITY.md](../SECURITY.md)

## 1. Summary

Phase 2 lets every player get a program without a file: they pick a **goal template**, answer a **short
questionnaire** and choose a **duration (1, 3 or 6 months, or until an event date)**. A rule-based **generator** turns
template + answers into a normal FitTrack program (same format and engine as Phase 1), including a **nutrition plan
scaled to the player**. The interface becomes available in **English and German**. No AI, no server, no team sharing
and no coach role in this phase.

## 2. Decisions (user, 2026-11-29) and assumptions

| # | Decision / assumption | Why | Confirmed |
|---|---|---|---|
| B1 | Templates: rugby forwards, rugby backs, strength + muscle gain (full-body and upper/lower), fat loss + fitness, HYROX, running 5/10 km, padel/squash conditioning add-on | User choice (all four groups) | **yes** |
| B2 | Interface in **English and German**, switch in Settings, default = phone language | User choice | **yes** |
| B3 | **No team sharing** of programs in Phase 2 (S7, S8 deferred); programs still travel as files | User choice | **yes** |
| B4 | **No coach role** | User choice | **yes** |
| B5 | The generator produces a regular program JSON that must pass the **same validator and safety limits** as imported files (S1, S2) | One engine, one safety net | no |
| B6 | Templates are static JSON files in the repo (`templates/`), bilingual (en/de), cached offline | Free, offline, reviewable | no |
| B7 | Nutrition for templates: four rotating menus per diet style (omnivore, "meat max. 1×/day", vegetarian), portions **scaled to the player's calorie target**; allergy/intolerance filter (lactose, gluten, nuts, fish, eggs) is best effort with a visible warning | Personal but rule-based | no |
| B8 | Exercise and activity names are translated too, not only buttons and labels | A German interface with English names feels half done | no |
| B9 | Build order: **2a** templates + questionnaire + generator + nutrition scaling, **2b** German interface. Each part is published separately | 2b touches every screen; splitting keeps risk small | no |

## 3. Workflow

```mermaid
flowchart TD
    start([Exercises - Programs]) --> pick["Choose a goal template"]
    pick --> q1["Questionnaire: position or sport, experience, days per week, team and match days"]
    q1 --> q2["Equipment, problem areas, current maxes or estimate from logs"]
    q2 --> q3["Body goal, target weight, diet style, food exclusions"]
    q3 --> dur{"Duration"}
    dur -- "1, 3 or 6 months" --> gen
    dur -- "Until event date" --> ev{"At least 4 weeks away?"}
    ev -- no --> maint["Offer a short maintenance block"] --> gen
    ev -- yes --> gen["Generator: phase layout, weekly split, exercise swaps, loads, nutrition scaling"]
    gen --> val{"Passes validator and safety limits?"}
    val -- no --> fix["Show what to change, e.g. fewer days"] --> q1
    val -- yes --> prev["Preview: calendar, sessions, daily targets"]
    prev --> conf{"Start?"}
    conf -- no --> q1
    conf -- yes --> active[("Active program, same as Phase 1")]
```

### Key interaction: generate a program
```mermaid
sequenceDiagram
    actor U as User
    participant F1 as F1 App UI
    participant F3 as F3 Generator
    participant F7 as F7 Template library
    participant F5 as F5 Validator
    participant F6 as F6 Local store
    U->>F1: Answers and duration (I1)
    F1->>F7: Load template JSON (I6)
    F7-->>F3: Template
    F1->>F3: Answers, profile, maxes (I3)
    F3->>F3: Layout phases, pick split, swap exercises, scale nutrition
    F3->>F5: Program JSON (I3)
    F5-->>F1: Valid program or problems
    U->>F1: Start
    F1->>F6: Program, answers, enrollment (I5)
```

## 4. Functional model (changes to Phase 1)

```mermaid
flowchart LR
    user(("User"))
    subgraph SYS["System boundary: FitTrack app on the phone"]
        direction LR
        F1["F1 App UI + questionnaire"]
        F3["F3 Template generator"]
        F2["F2 Program engine"]
        F5["F5 Validator and safety limits"]
        F6[("F6 Local store")]
        F7[("F7 Template library, en and de")]
        F11["F11 Translations en and de"]
    end
    user -- "I1: touch, answers" --> F1
    F1 -- "I3: answers" --> F3
    F7 -- "I6: static JSON, same origin" --> F3
    F3 -- "I3: program JSON" --> F5
    F5 -- "I5: validated program" --> F6
    F2 -- "I5: read and write" --> F6
    F11 -- "I10: strings by language" --> F1
    classDef external fill:#eee,stroke:#999,stroke-dasharray: 4 3
    class user external
```

| ID | Function | Responsibility | Technology |
|---|---|---|---|
| F3 | Template generator (new) | Phase layout by duration, weekly split by days/week and team days, progression, exercise swaps, starting loads, nutrition scaling | `generator.js`, plain JS |
| F7 | Template library (new content) | 8 bilingual templates | `templates/*.json` |
| F11 | Translations (new) | All interface strings and exercise/activity names in en/de; language setting | `i18n.js` (dictionary + `t()`) |
| F8 | Team sharing | Deferred (B3) | — |

| ID | From → To | Data | Protocol | Trust boundary |
|---|---|---|---|---|
| I6 | F7 → F3 | Template JSON | Same-origin HTTPS, cached offline | no (our files) |
| I10 | F11 → F1 | Translated strings | In-app | no |
| I7 | F8 ↔ Supabase | — | Deferred | — |

## 5. Templates and the generator

**Template file** (bilingual): goal, sport/position, supported days per week, phase types with per-week
progressions (rep schemes and % of 1RM), session definitions per weekly split, exercise alternatives per equipment
level and per problem area, which maxes it needs, nutrition defaults (goal delta, protein per kg).

**Duration layouts** (generator, see also programs.md § 4b):

| Duration | Weeks | Layout (strength/power example) | Deloads | Tests |
|---|---|---|---|---|
| 1 month | 4 | 3 build + 1 lighter/test | week 4 | end |
| 3 months | 13 | 4 hypertrophy · 1 deload · 4 strength · 1 deload · 2 power · 1 test | 5, 10 | start, end |
| 6 months | 26 | 6 hypertrophy · 1 · 6 strength · 1 · 5 max/power · 1 · 4 peak · 2 test | every 5–7 weeks | start, middle, end |
| Event date | N | 6-month layout scaled to N; peak ends the week before the event; < 4 weeks → maintenance | as above | before event |

**Weekly split:** chosen from days per week (2–5), placed on free days; heavy leg sessions not on the day before a
match or on team training days; match day = activation, the day after = recovery.
**Experience:** beginner (more reps, RIR 2–3, slower load increase), intermediate, advanced (heavier % ranges).
**Equipment:** full gym / limited (dumbbells, machines) / home (bodyweight, bands) → exercise swaps.
**Problem areas:** shoulder, knee, lower back, neck → swap or drop specific exercises and add a note.
**Starting loads:** from entered maxes, otherwise estimated from logs, otherwise RIR-based (no kg shown).

**Template catalogue (proposed content):**
1. Rugby forwards — strength, scrum and neck work, repeat-effort conditioning (derived from the prop plan's structure)
2. Rugby backs — speed, acceleration, power, upper-body strength, repeat sprints
3. Strength + muscle: full body (2–3 days) — beginner-friendly
4. Strength + muscle: upper/lower (4 days)
5. Fat loss + fitness — 2–3 strength sessions + 2 conditioning, calorie deficit
6. HYROX — running + station work, race simulation weeks, uses the HYROX timed stations
7. Running 5 km / 10 km — easy, tempo, intervals, long run, plus 2 short strength sessions
8. Padel/squash conditioning add-on — agility, intervals, injury prevention (2 short sessions), combinable with play days

## 6. Nutrition for templates

- **Daily target:** resting metabolism (existing Mifflin-St Jeor) × activity level, + goal delta (gain +300–500,
  keep 0, lose −300 to −500 kcal), never below resting metabolism and never a deficit > 25 % (S2).
- **Protein:** 1.8–2.2 g per kg body weight; day types (training, light, rest, match) shift carbohydrates.
- **Menus:** four rotating weeks per diet style (omnivore, meat max. 1×/day, vegetarian) in en/de, with ingredient lists
  for the shopping list. Each meal's portions and macros are **scaled** so the day matches the target (factor limited
  to 0.7–1.6; outside that a shake/snack is added or removed).
- **Exclusions:** meals containing excluded ingredient groups are swapped for an alternative of the same slot; if none
  exists the slot shows "choose your own" with the macro target. A visible note says the filter is best effort.

## 7. German interface

A dictionary-based `t('key')` for every visible string in app.js and programs.js (about 280 strings), German
translations reviewed for gym/rugby vocabulary, number and date formats via the locale (e.g. "1.234,5" and "Mo., 30.
Nov."), and German names for all ~194 exercises/activities. Language setting in Settings; default from the phone.
Templates carry both languages; imported programs keep their own language.

## 8. Implementation steps

**2a (templates):** template format + generator + questionnaire UI + nutrition scaling + 8 templates (en/de content),
tests per template × duration × days/week through the validator, publish.
**2b (German interface):** extract strings, translations, locale formats, exercise names, language switch, publish.

## 9. Open questions
None blocking. Assumptions B5–B9 are proposals — please confirm or change them.
