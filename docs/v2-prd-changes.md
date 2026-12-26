# Factor Blaster v2 PRD Changes — Design Decisions

This document captures the settled product decisions for updating [`docs/PRD.md`](PRD.md) for the v2 iteration of Factor Blaster: replacing the `Full (2–12)` tier with a `Custom` tier supporting individual table-row toggles (`2×`–`12×`), adding inline player profile editing and safer deletion, surfacing saved Tricky Facts on the menu, and upgrading in-run learning feedback and arcade feel.

## Terms

- **Custom Tier**: The third difficulty tier replacing Full (`2–12`), letting players toggle individual multiplication rows (`2×` through `12×`) on or off. *Avoid:* Practice Mode, Full Tier.
- **Table Row**: One multiplication table from `2×` to `12×` (e.g., `7×` means products involving `7` paired with `2–12`). *Avoid:* factor filter, level.
- **Factor Pad**: The fixed 4×3 keypad of integers `2–12` plus Clear used to enter a Factor Pair. *Avoid:* number buttons, keyboard.

## Why

Align on v2 PRD changes: replacing `Full` with a `Custom` table-toggle tier, profile editing and safer delete, richer hit/miss learning feedback, and arcade polish.

## Locked Decisions

### Custom Tier Spawning and Factor Pad Keys (Q1)

**Decision:** Spawn products where at least one factor is a toggled Table Row (paired with any `2–12`), and keep all `2–12` Factor Pad keys active.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Spawn products where at least one factor is a toggled row (paired with any 2–12), and keep all 2–12 Factor Pad keys active** | **good** | **good** | **good** | **good** |
| Spawn products where both factors must be toggled rows, and disable untoggled keys on the Factor Pad | poor | mixed | mixed | good |
| Same spawning as A (at least one factor in toggled rows, paired with 2–12), and visually highlight the toggled row keys on the Factor Pad | mixed | good | good | good |

Best on every axis: if a kid turns on only `7×`, they expect to practice `7 × 2` through `7 × 12` (needing `2–12` on the pad to enter pairs like `7 × 8 = 56`), whereas requiring both factors in the toggled set would only spawn `49`. Keeping the pad clean without extra highlights avoids visual noise when many rows are toggled on.

- *Rejected — Both factors must be toggled rows:* Poor UX and mixed correctness/risk because toggling a single table like `7×` collapses the pool to a single square (`49`).
- *Rejected — Highlight toggled row keys on the Factor Pad:* Mixed UX because highlighting many keys adds visual clutter without helping once more than a few rows are selected.

### Custom Tier Defaults and High Scores (Q2)

**Decision:** Default all `2–12` rows ON; save toggled rows per player; only track a Full (`2–12`) high score when all 11 rows are ON (subsets are practice runs without overwriting the high score).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| Default all 2–12 rows ON; save each player's toggled rows; keep one shared Custom high score (migrating Full high score) | good | mixed | mixed | good |
| **Default all 2–12 rows ON; save toggled rows per player; only track a Full (2–12) high score when all 11 rows are ON (subsets are practice runs without overwriting the high score)** | **mixed** | **good** | **good** | **good** |
| Default all 2–12 rows ON and store a separate high score for every unique combination of toggled rows | mixed | good | mixed | good |

Preserves fair high-score comparison for Full (`2–12`) runs without letting an easy `2×`-only run permanently eclipse a kid's real `2–12` record, and avoids unbounded storage keys across 2,047 possible subsets. Its weakest axis is **user experience**: kids practicing a single table like `7×` won't see a "New High Score!" badge (though they still see their score and Best Streak).

- *Rejected — One shared Custom high score:* Mixed correctness and risk because an easy subset (e.g., `2×` only) can overwrite and permanently lock out a genuine `2–12` high score.
- *Rejected — Separate high score per subset:* Mixed UX and risk because most arbitrary subsets are played once and storing up to 2,047 subset scores bloats `localStorage`.

## Routine Choices

- **Safer Delete Player flow (Q3):** Move Delete inside the Edit Player form (hidden when only 1 player exists) with a confirmation step.
- **Custom Tier Table Row UI (Q4):** Reveal a compact grid of `2×`–`12×` toggle pills inline below the Tier picker whenever `Custom` is selected, with a "Select All" shortcut and a guard blocking unchecking the last active row.
- **Visible Tricky Facts on the menu (Q5):** Show a compact Tricky Facts strip on the menu listing the active player's top 3–5 saved missed facts (e.g., `56 = 7 × 8`), hidden when empty.
- **Learning feedback & arcade polish (Q6):** Include all four upgrades:
  - Shield-loss factor hint showing an example pair on impact (e.g., `56 = 7 × 8`) instead of only `Missed 56`.
  - Floating hit callouts at blasted asteroids showing the equation and points (e.g., `7 × 8 = 56  +30`).
  - Brief `3–2–1` resume countdown after unpausing before asteroids resume falling.
  - Combo visual escalation (laser color/glow shifting by `×2`/`×3`/`×4` multiplier + subtle starfield speed-up on higher waves) and highlighted first-tap key on the Factor Pad.

## Verified Facts

- Even a single toggled Table Row (e.g., `7×` paired with `2–12`) produces 11 distinct composite products (`14` through `84`), which is more than `Starter` (`2–5`, 10 distinct products), so existing duplicate avoidance and max-4 concurrent asteroid pacing work without modification.
- `src/storage.ts` already implements `upsertProfile` with optional `id` for updating an existing player's name and avatar without losing scores or `trickyFacts`.

## Risks

- **Menu height on short portrait phones:** Adding inline `2×`–`12×` toggle pills (when `Custom` is active) and a Tricky Facts strip makes the menu taller on 640px-tall screens; the menu should scroll cleanly while keeping touch targets ≥ 44px.
- **Subset practice motivation:** Because Custom subset runs do not overwrite the `2–12` high score, post-run summary messaging should still clearly celebrate score, Best Streak, and mastered tricky facts.

## Deferred

- Special power-up asteroids (Shield Repair, Slow-Mo, Shockwave) — awaiting playtesting feedback.
- Missing-factor / division mode (`56 ÷ 7 = ?` or `7 × ? = 56`) — awaiting playtesting feedback.

## Open Threads

None — all branches settled.
